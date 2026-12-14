(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='rocher-mousse-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
  const pow=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
  const dist=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 377;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, communes aux changements de matière.
  // Une crevasse très vive conserve un pli local sans normale retournée.
  function mesh(p,f,emettre){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]], w=unit(cross(sub(b,a),sub(c,a)));fn.push(w);
      for(let j=0;j<3;j++){
        const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(w,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=n.map(unit);
    f.forEach((t,i)=>{
      const w=fn[i], l=t.map(k=>{const v=ns[k],d=dot(v,w);return d>.18?v:unit(add(v,mul(w,.30-d)));});
      emettre(t,i,[p[t[0]],p[t[1]],p[t[2]],...l],w);
    });
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, g=seed(o.graine), r=rng(g);
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const phase=Array.from({length:9},()=>r()*TAU);
    const fractures=[.40+.40*r(),2.13+.55*r(),4.62+.58*r()].map((a,i)=>({a,bas:-.80+.20*r(),haut:.48+.37*r(),profondeur:.033+.025*r(),i}));
    const N=loin?16:48, R=loin?8:15;
    const angles=[];
    for(let i=0;i<N-9;i++){
      const a=(i+.18+.40*r())*TAU/(N-9);
      if(fractures.every(f=>dist(a,f.a)>.105))angles.push({a,k:-1,c:0});
    }
    for(const f of fractures){
      const w=loin?.075:.030+.014*r();
      angles.push({a:f.a-w,k:f.i,c:-1},{a:f.a,k:f.i,c:0},{a:f.a+w*1.23,k:f.i,c:1});
    }
    angles.sort((a,b)=>a.a-b.a);
    const m=angles.length, p=[], faces=[], info=[];
    const profil=(a,t)=>{
      const s=Math.sin(t), ct=Math.cos(t), w=a+.24*s+.12*Math.sin(a+phase[0])*s;
      const f=1+.13*Math.sin(3*w+phase[1])+.077*Math.cos(5*w+phase[2])+.055*Math.sin(2*w+2*s+phase[3])+.020*Math.sin(11*w+5*s+phase[6]);
      const strate=s-.18*Math.sin(w+phase[2])-.12*Math.cos(2*w+phase[5]);
      const erosion=1-.042*Math.exp(-Math.pow((strate-.33)/.085,2))*(.55+.45*Math.sin(w+phase[4]));
      const rad=Math.pow(Math.max(0,ct),.70)*f*erosion;
      const x=.70*rad*pow(Math.cos(w),.76)+.155*s+.055*s*s;
      const z=.51*rad*pow(Math.sin(w),.83)-.105*s+.030*s*s;
      const y=.50*pow(s,.86)+.15*x-.115*z+.045*ct*Math.sin(3*w+phase[4])+.025*ct*Math.cos(6*w+phase[5])+.009*ct*Math.sin(15*w+11*s+phase[8]);
      return [x,y,z];
    };
    p.push(profil(0,-Math.PI/2));
    for(let j=0;j<R;j++){
      const t=-Math.PI/2+Math.PI*Math.pow((j+1)/(R+1),.76);
      for(const a of angles){
        const tj=t+.031*Math.sin(3*a.a+phase[6])*Math.cos(t)+.018*Math.cos(7*a.a+phase[7])*Math.cos(t);
        const v=profil(a.a,tj);
        if(a.k>=0&&a.c===0){
          const f=fractures[a.k], s=Math.sin(tj), q=clamp(Math.min((s-f.bas)/.20,(f.haut-s)/.20),0,1);
          const d=f.profondeur*q*(.72+.28*Math.sin(8*tj+phase[f.i]));
          const h=unit([Math.cos(a.a),.28*s,Math.sin(a.a)]);
          p.push(sub(v,mul(h,d)));
        }else p.push(v);
      }
    }
    const top=p.length;p.push(profil(0,Math.PI/2));
    // Calibrage de l'encombrement à 1,40 m, et corps ancré sous y=0.
    const xmin=Math.min(...p.map(v=>v[0])),xmax=Math.max(...p.map(v=>v[0]));
    const ymin=Math.min(...p.map(v=>v[1])),ymax=Math.max(...p.map(v=>v[1]));
    for(const v of p){v[0]=(v[0]-(xmin+xmax)/2)*1.4/(xmax-xmin);v[1]=-.46+(v[1]-ymin)*1.04/(ymax-ymin);}
    const put=(a,b,c,k,j)=>{faces.push([a,b,c]);info.push([k,j]);};
    for(let i=0;i<m;i++){
      const k=(i+1)%m;
      put(0,1+i,1+k,i,-1);
      for(let j=0;j<R-1;j++){
        const a=1+j*m+i,b=1+j*m+k,c=a+m,d=b+m;
        if((i+j)%2){put(a,c,b,i,j);put(b,c,d,i,j);}else{put(a,c,d,i,j);put(a,d,b,i,j);}
      }
      put(top,1+(R-1)*m+k,1+(R-1)*m+i,i,R-1);
    }
    const pierre=[['gris',23,[.119,.107,.090]],['clair',23,[.131,.118,.100]],['sombre',23,[.105,.094,.080]],['fissure',23,[.052,.046,.039]]];
    const couleurs={printemps:[[.049,.079,.019],[.077,.106,.026],[.105,.129,.034]],ete:[[.038,.052,.014],[.062,.081,.020],[.105,.109,.032]],automne:[[.034,.047,.015],[.043,.058,.019],[.055,.069,.023]],hiver:[[.032,.039,.018],[.045,.056,.025],[.066,.072,.036]]}[saison];
    const palette=[...pierre,...couleurs.map((c,i)=>['croute-'+i,27,c]),...couleurs.map((c,i)=>['brins-'+i,27,mul(c,[.84,1.15,1.26][i])])];
    const pieces=[], par=new Map();
    const piece=i=>{if(!par.has(i)){const [nom,mat,couleur]=palette[i];const v={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};par.set(i,v);pieces.push(v);}return par.get(i);};
    // Des langues de mousse descendent dans les creux, sans frontière circulaire.
    const champ=v=>v[1]-.34+.12*v[0]-.13*v[2]+.115*Math.sin(7*v[0]+phase[0])+.080*Math.sin(9*v[2]+phase[1])+.062*Math.sin(15*v[0]+9*v[2]+phase[2])+.038*Math.cos(28*v[0]-22*v[2]+phase[8]);
    const candidats=[], valeurs=p.map(v=>Math.min(v[1]-.075,champ(v)));
    mesh(p,faces,(t,i,tri,w)=>{
      const [k,j]=info[i], a=angles[k],b=angles[(k+1)%m];
      const crack=a.k>=0&&a.k===b.k&&j>=0&&j<R-1&&Math.sin(-Math.PI/2+Math.PI*Math.pow((j+1.5)/(R+1),.76))>fractures[a.k].bas&&Math.sin(-Math.PI/2+Math.PI*Math.pow((j+1.5)/(R+1),.76))<fractures[a.k].haut;
      function ranger(tri,mousse){
        const v=mul(add(add(tri[0],tri[1]),tri[2]),1/3);
        const nuance=Math.sin(9*v[0]+3*v[1]+phase[3])+.55*Math.cos(12*v[2]-8*v[1]+phase[4])+.30*Math.sin(25*v[0]+13*v[2]+phase[5]);
        const ix=mousse?4+(nuance<-.35?0:nuance>.72?2:1):crack?3:nuance<-.7?2:nuance>.80?1:0;
        piece(ix).tri.push(tri);
        if(mousse&&w[1]>.12)candidats.push({tri,w,ix});
      }
      if(loin){ranger(tri,valeurs[t[0]]+valeurs[t[1]]+valeurs[t[2]]>0);return;}
      // Intersection canonique des arêtes : aucun T-joint entre pierre et mousse.
      const pts=[0,1,2].map(j=>({p:tri[j],n:tri[j+3],v:valeurs[t[j]],id:t[j]}));
      if(pts.every(q=>q.v>=0)){ranger(tri,true);return;}
      if(pts.every(q=>q.v<0)){ranger(tri,false);return;}
      for(const signe of [1,-1]){
        const poly=[];
        for(let j=0;j<3;j++){
          const q=pts[j],r=pts[(j+1)%3];
          if(q.v*signe>=0)poly.push(q);
          if((q.v>=0)!==(r.v>=0)){
            const [u,v]=q.id<r.id?[q,r]:[r,q], f=u.v/(u.v-v.v);
            poly.push({p:mix(u.p,v.p,f),n:unit(mix(u.n,v.n,f))});
          }
        }
        for(let j=1;j+1<poly.length;j++){
          const a=poly[0],b=poly[j],c=poly[j+1];
          if(Math.hypot(...cross(sub(b.p,a.p),sub(c.p,a.p)))>1e-14)ranger([a.p,b.p,c.p,a.n,b.n,c.n],signe===1);
        }
      }
    });
    // Coussinets bas à quatre ou cinq côtés, irréguliers et enracinés dans les faces moussues.
    const rt=rng(g^0xa3bc4127), sides=loin?5:4;
    const budget=loin?400:2600, cout=pieces.reduce((s,p)=>s+p.tri.length,0);
    const nb=Math.min(loin?11:112,Math.floor((budget-cout)/(sides*2)));
    for(let i=0;i<nb&&candidats.length;i++){
      const {tri,w,ix}=candidats[Math.floor(rt()*candidats.length)];
      let a=.10+.74*rt(),b=.10+.74*rt();if(a+b>.92){a=.92-a;b=.92-b;}
      const c=add(add(mul(tri[0],1-a-b),mul(tri[1],a)),mul(tri[2],b));
      const u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);
      const rayon=loin?.034+.028*rt():.014+.021*rt(), h=loin?.007+.007*rt():.003+.005*rt(), az=rt()*TAU, aspect=.42+.55*rt();
      const pts=[add(c,mul(w,-.006)),add(add(c,mul(w,h)),mul(u,rayon*(rt()-.5)*.6))],fs=[];
      for(let j=0;j<sides;j++){
        const t=az+j*TAU/sides+.22*(rt()-.5),d=rayon*(.72+.34*rt());
        pts.push(add(c,add(add(mul(u,d*Math.cos(t)),mul(v,d*aspect*Math.sin(t))),mul(w,.001+.002*rt()))));
      }
      for(let j=0;j<sides;j++){const a=2+j,b=2+(j+1)%sides;fs.push([0,b,a],[1,a,b]);}
      const teinte=7+((ix-4+(rt()<.34?1:0))%3);
      mesh(pts,fs,(_,__,t)=>piece(teinte).tri.push(t));
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[.65,4.5],pas:3.2,souplesse:0,rayon:.85,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
