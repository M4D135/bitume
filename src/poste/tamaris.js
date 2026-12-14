(function(B){'use strict';
  B.poste=B.poste||{};
  // Tamaris littoral : quatre axes tortueux, cime rabattue sous le vent +x.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 49;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w,angle=0){const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    return [add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),add(mul(u,-Math.sin(angle)),mul(v,Math.cos(angle)))];}
  function tri(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  // Volumes convexes (aiguilles, racèmes, pointes) : orientation extérieure et
  // normales pondérées par angle, indépendamment de la teinte voisine.
  function volume(p,pts,faces){const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length), normals=pts.map(()=>[0,0,0]);
    const fs=faces.map(f=>{let [a,b,c]=f,n=cross(sub(pts[b],pts[a]),sub(pts[c],pts[a]));
      if(dot(n,sub(pts[a],centre))<0){[b,c]=[c,b];n=mul(n,-1);}const t=[a,b,c],d=unit(n);
      for(let j=0;j<3;j++){const i=t[j],u=sub(pts[t[(j+1)%3]],pts[i]),v=sub(pts[t[(j+2)%3]],pts[i]);normals[i]=add(normals[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return t;});
    const ns=normals.map(unit);for(const [a,b,c] of fs){const n=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));for(const i of [a,b,c])if(dot(n,ns[i])<=1e-7)ns[i]=unit(sub(pts[i],centre));}
    for(const [a,b,c] of fs)tri(p,pts[a],pts[b],pts[c],ns[a],ns[b],ns[c]);}
  function fuseau(p,a,b,r,e,ang,t=.4){const [u,v]=frame(unit(sub(b,a)),ang),m=mix(a,b,t),pts=[a,b],f=[];
    for(let i=0;i<3;i++){const q=i*TAU/3;pts.push(add(m,add(mul(u,r*Math.cos(q)),mul(v,e*Math.sin(q)))));}
    for(let i=0;i<3;i++){const j=2+i,k=2+(i+1)%3;f.push([0,k,j],[1,j,k]);}volume(p,pts,f);}
  function pointe(p,a,b,r,e,ang){const [u,v]=frame(unit(sub(b,a)),ang),m=mix(a,b,.19),pts=[b];
    for(let i=0;i<3;i++){const q=i*TAU/3;pts.push(add(m,add(mul(u,r*Math.cos(q)),mul(v,e*Math.sin(q)))));}
    volume(p,pts,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
  // Tube polygonal le long d'un axe courbe. Repère transporté, raccords
  // lissés, bouchons à normales propres et ancrage horizontal des pieds.
  function tube(p,pts,rs,n,ang,sol=false){const rings=[],norms=[],axes=[];let u;
    for(let k=0;k<pts.length;k++){const w=sol&&k===0?[0,1,0]:unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)]));axes.push(w);
      u=k===0?frame(w,ang)[0]:unit(sub(u,mul(w,dot(u,w))));const v=cross(w,u),ring=[],ns=[];
      for(let i=0;i<n;i++){const q=i*TAU/n,d=add(mul(u,Math.cos(q)),mul(v,Math.sin(q)));ring.push(add(pts[k],mul(d,rs[k])));ns.push(d);}rings.push(ring);norms.push(ns);}
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=rings[k],b=rings[k+1],na=norms[k],nb=norms[k+1];
      tri(p,a[i],a[j],b[j],na[i],na[j],nb[j]);tri(p,a[i],b[j],b[i],na[i],nb[j],nb[i]);}
    const end=rings.length-1;for(let i=0;i<n;i++){const j=(i+1)%n,na=mul(axes[0],-1),nb=axes[end];
      tri(p,pts[0],rings[0][j],rings[0][i],na,na,na);tri(p,pts[end],rings[end][i],rings[end][j],nb,nb,nb);}}
  const couleurs={
    printemps:[[.135,.24,.075],[.235,.34,.11],[.31,.40,.15]],
    ete:[[.10,.195,.065],[.18,.285,.085],[.25,.33,.13]],
    automne:[[.24,.19,.055],[.35,.265,.075],[.42,.34,.13]],
    hiver:[[.105,.064,.043],[.145,.090,.061],[.18,.115,.077]]
  };
  B.poste.tamaris={placement:{recul:[2.5,8],pas:4.7,souplesse:.86,rayon:3.9,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(couleurs,o.saison)?o.saison:'automne';
    const hiver=saison==='hiver',floraison=saison==='printemps'||saison==='ete';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(0,Math.min(1,o.vent)):.65;
    const incl=.70+.57*vent, pieces=[],map=Object.create(null);
    function piece(n,mat,couleur){if(!map[n]){map[n]={nom:'poste-tamaris-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'tamaris'};pieces.push(map[n]);}return map[n];}
    const bois=piece('tronc',26,[.10,.061,.041]),br=piece('branches',26,[.155,.092,.057]);
    const rameau=piece('rameaux',hiver?26:27,hiver?[.16,.10,.065]:[.16,.20,.067]);
    const feuilles=couleurs[saison].map((c,i)=>piece((hiver?'brindilles':'plumeaux')+'-'+i,hiver?26:27,c));
    const roses=floraison?[[.38,.13,.20],[.56,.225,.32],[.72,.36,.46]].map((c,i)=>piece('racemes-'+i,27,c)):[];
    const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const axes=[[-.12,.03,2.77,-.32], [.10,-.15,2.43,-.86], [-.10,.18,2.34,.92], [.05,.04,2.97,.23]];
    for(let i=0;i<4;i++){const r=tirage(1,i),[x,z,h,lat]=axes[i],height=h*(.94+.10*r()),az=r()*TAU;
      const chemin=[];for(let k=0;k<5;k++){const t=k/4;chemin.push([x+incl*(.87*t*t+.36*t)+.07*Math.sin(t*5+az)*t,height*t,z+lat*t*t+.08*Math.sin(t*6+az)*t]);}
      const radii=[.054,.040,.026,.014,.0055].map(v=>v*(.85+.28*r()));
      if(loin)tube(bois,[chemin[0],chemin[2],chemin[4]],[radii[0],radii[2],radii[4]],3,az,true);
      else tube(bois,chemin,radii,6,az,true);
      for(let j=0;j<4;j++){const id=i*4+j,q=tirage(2,id),k=j+1,base=mix(chemin[k-1],chemin[k],.80),a=az+j*2.39996323+.35*(q()-.5);
        const lateral=Math.sin(a),avant=Math.cos(a),l=(1.38-.12*j)*(.79+.42*q());
        const tip=add(base,[.31*incl+l*.88*avant,.43+.28*q()-.067*j,l*1.03*lateral]);
        const mid=add(mix(base,tip,.52),[.04*Math.sin(a),.075+.03*q(),-.04*Math.cos(a)]);
        if(loin)pointe(br,base,tip,.023-.003*j,.018-.002*j,a);
        else tube(br,[base,mid,tip],[.024-.003*j,.013-.0015*j,.0045],4,a);
        for(let s=0;s<(loin?3:6);s++){const u=tirage(3,id*6+(loin?s*2:s)),t=.24+(loin?s*2:s)*.14,an=a+(s%2?1:-1)*(.73+.8*u())+.32*(u()-.5);
          const debut=t<.5?mix(base,mid,t*2):mix(mid,tip,(t-.5)*2);
          const len=.36+.27*u(),fin=add(debut,[.19*incl+len*.68*Math.cos(an),.10+.22*u()-.021*s,len*.80*Math.sin(an)]);
          const couleur=feuilles[(id+s)%3];
          if(loin){pointe(couleur,debut,fin,hiver?.014:.135,hiver?.009:.082,an);
            if(floraison&&(id+s)%2===0){const f=mix(debut,fin,.55);pointe(roses[(id+s)%3],f,add(fin,[.085,.045,.02]),.066,.042,an+.7);}continue;}
          pointe(rameau,debut,fin,.0045,.0035,an);
          // Petits bouquets de rameaux écailleux, en plume ouverte.
          for(let m=0;m<4;m++){const v=.19+.21*m,b=mix(debut,fin,v),phase=an+m*2.39996323;
            const length=(.25-.09*v)*(.72+.56*u()),d=unit(sub(fin,debut)),e=add(b,add(mul(d,length*.65),[length*.58*Math.cos(phase),.015+.10*u(),length*.63*Math.sin(phase)]));
            fuseau(feuilles[(id+s+m)%3],b,e,hiver?.0035:.031*(1-.28*v),hiver?.0025:.018,phase,.35);}
          if(floraison)for(let m=0;m<1+(s%2);m++){const v=.62+m*.20,b=mix(debut,fin,v),phase=an+m*2.42;
            const length=(.19-.028*m)*(.85+.3*u()),e=add(b,[.08*incl+length*.47*Math.cos(phase),length*.64,length*.58*Math.sin(phase)]);
            fuseau(roses[(id+s+m)%3],b,e,.032-.003*m,.024-.002*m,phase,.44);}
        }
      }
    }
    // La cote de 3,50 m est exacte, même après simplification. Les normales
    // subissent l'inverse transposée de la mise à l'échelle verticale.
    let haut=0;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)haut=Math.max(haut,t[i][1]);
    const sy=3.5/haut,pts=new Map(),ns=new Map();
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<6;i++){const v=t[i],m=i<3?pts:ns;if(!m.has(v))m.set(v,i<3?[v[0],v[1]*sy,v[2]]:unit([v[0],v[1]/sy,v[2]]));}
    for(const p of pieces)for(const t of p.tri){const [a,b,c]=t.slice(0,3).map(v=>pts.get(v)),n=unit(cross(sub(b,a),sub(c,a)));for(const v of t.slice(3))if(dot(n,ns.get(v))<=1e-8)ns.set(v,unit([v[0],v[1]*sy,v[2]]));}
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<6;i++)t[i]=(i<3?pts:ns).get(t[i]);
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
