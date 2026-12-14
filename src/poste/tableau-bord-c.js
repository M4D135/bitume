(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tableau-bord-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Sommets soudés par leurs coordonnées : une seule coque, trois vrais trous.
  // Normales par angle, avec rupture locale seulement aux plis trop aigus.
  function mesh(piece){
    const p=[],f=[],m=new Map();
    function id(a){const k=a.map(v=>Math.round(v*1e10)).join(',');if(!m.has(k)){m.set(k,p.length);p.push(a);}return m.get(k);}
    function tri(a,b,c){f.push([id(a),id(b),id(c)]);}
    function quad(a,b,c,d){tri(a,b,c);tri(a,c,d);}
    function fin(){
      const nn=p.map(()=>[0,0,0]);
      const fs=f.map(t=>{const [a,b,c]=t.map(i=>p[i]);const n=unit(cross(sub(b,a),sub(c,a)));
        for(let j=0;j<3;j++){const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);nn[i]=add(nn[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return n;});
      const ns=nn.map(unit);
      f.forEach((t,i)=>{const n=fs[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],n)>0.04?ns[j]:n)]);});
    }
    return {tri,quad,fin};
  }
  // Face visible depuis le pilote (-x), galbe transversal et inclinaison légère.
  const face=(z,y)=>-.011+.020*(z/.275)**2+.017*y/.205;
  function bord(z,t){
    const a=Math.abs(z)/.275, bas=.008*Math.max(0,(Math.abs(z)-.085)/.190)**2, haut=.205-.112*a**1.65;
    const zz=z*(1-.027*(2*t-1)**6);
    return [zz,bas+(haut-bas)*t];
  }
  function cote(q,ep=0){return [face(q[0],q[1])+ep,q[1],q[0]];}
  function rentre(q){return [q[0]*.985,.100+(q[1]-.100)*.967];}
  // Retriangulation de Delaunay contrainte : les frontières et les trous
  // restent fixes, les longues diagonales radiales deviennent des îlots irréguliers.
  function faience(points,faces){
    const aire=(a,b,c)=>(b[2]-a[2])*(c[1]-a[1])-(b[1]-a[1])*(c[2]-a[2]);
    const angle=(a,b,c)=>{const u=sub(a,b),v=sub(c,b);return Math.atan2(Math.abs(aire(b,a,c)),u[1]*v[1]+u[2]*v[2]);};
    for(let tour=0;tour<6;tour++){
      const edges=new Map(),changes=new Set();let nb=0;
      faces.forEach((f,i)=>{for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],c=f[(j+2)%3],cle=Math.min(a,b)+','+Math.max(a,b);
        if(!edges.has(cle))edges.set(cle,[]);edges.get(cle).push([i,a,b,c]);}});
      for(const e of edges.values()){
        if(e.length!==2)continue;
        const [[i,a,b,c],[j,,,d]]=e;
        if(changes.has(i)||changes.has(j)||c===d)continue;
        const [A,B,C,D]=[a,b,c,d].map(k=>points[k]);
        if(aire(C,D,B)<=1e-10||aire(D,C,A)<=1e-10)continue;
        if(angle(A,C,B)+angle(B,D,A)<=Math.PI+.001)continue;
        faces[i]=[c,d,b];faces[j]=[d,c,a];changes.add(i);changes.add(j);nb++;
      }
      if(!nb)break;
    }
    return faces.map(t=>t.map(i=>points[i]));
  }
  // Les trois cellules partagent les mêmes bords intermédiaires, même au LOD.
  function coque(piece,loin,r){
    const k=loin?4:7,n=4*k,M=mesh(piece);
    const limites=[-.275,-.073,.073,.275];
    const trous=[[-.112,.105,.0275],[0,.105,.055],[.112,.105,.0275]];
    for(let c=0;c<3;c++){
      const [zc,yc,ray]=trous[c],a=limites[c],b=limites[c+1];
      const ex=[],ext=[],epaule=[],ar=[],int=[],br=[],or=[],mil=[];
      let depart,precedent;
      for(let j=0;j<n;j++){
        const s=Math.floor(j/k),i=j%k,t=i/k;
        let z,y;
        if(s===0){z=a+(b-a)*t;y=0;}else if(s===1){z=b;y=t;}else if(s===2){z=a+(b-a)*(k-i)/k;y=1;}else{z=a;y=(k-i)/k;}
        const q=bord(z,y),qf=rentre(q);
        let angle=Math.atan2(qf[1]-yc,qf[0]-zc);
        if(j===0)depart=angle;else while(angle<precedent)angle+=TAU;
        precedent=angle;
        const theta=.25*angle+.75*(depart+TAU*j/n);
        const anneau=(rr,ep)=>cote([zc+rr*Math.cos(theta),yc+rr*Math.sin(theta)],ep);
        ex.push(cote(qf));epaule.push(cote(mix(qf,q,.72),.0011));ext.push(cote(q,.004));ar.push(cote(qf,.008));
        int.push(anneau(ray,loin?0:.0015));br.push(anneau(ray,.008));
        or.push(anneau(ray+.0019,0));
        const m=mix(ex[j],or[j],.30+.39*r());m[0]=face(m[2],m[1]);mil.push(m);
      }
      // Faïençage de peinture : chaque îlot est bombé au milieu et rentre dans
      // une micro-gorge commune. Aucune superposition, ni carte de texture.
      function peau(a,b,c){
        if(loin){M.tri(a,b,c);return;}
        const g=mul(add(add(a,b),c),1/3),t=.018+.028*r(),relief=.000035+.00009*r();
        const p=[a,b,c].map(q=>{const v=mix(q,g,t);v[0]-=relief*(.75+.5*r());return v;});
        M.quad(a,b,p[1],p[0]);M.quad(b,c,p[2],p[1]);M.quad(c,a,p[0],p[2]);M.tri(...p);
      }
      const motifs=[];
      for(let j=0;j<n;j++){
        const l=(j+1)%n,side=Math.floor(j/k);
        if(loin){peau(ex[j],ex[l],int[l]);peau(ex[j],int[l],int[j]);}
        else{
          motifs.push([j,l,n+l],[j,n+l,n+j],[n+j,n+l,2*n+l],[n+j,2*n+l,2*n+j]);
          M.quad(or[j],or[l],int[l],int[j]);
        }
        M.quad(ar[j],br[j],br[l],ar[l]);
        M.quad(int[j],int[l],br[l],br[j]);
        if(side===0||side===2||(side===1&&c===2)||(side===3&&c===0)){
          if(loin)M.quad(ex[l],ex[j],ext[j],ext[l]);
          else{M.quad(ex[l],ex[j],epaule[j],epaule[l]);M.quad(epaule[l],epaule[j],ext[j],ext[l]);}
          M.quad(ext[l],ext[j],ar[j],ar[l]);
        }
      }
      if(!loin)for(const t of faience([...ex,...mil,...or],motifs))peau(...t);
    }
    M.fin();
  }
  // Révolution orientée suivant -x (les profils sont de l'arrière vers l'avant).
  function axe(piece,O,dir,profil,n,phase=0,slot=false){
    const M=mesh(piece),d=unit(dir),u=unit(cross(d,[0,1,0])),v=cross(d,u);
    const rings=profil.map(([h,r],k)=>Array.from({length:n},(_,i)=>{
      const t=TAU*i/n,co=Math.cos(t),si=Math.sin(t);
      // Derniers deux anneaux : rectangle mince, véritable fente de tournevis.
      const rr=slot&&k>=profil.length-2?Math.min(r/Math.max(1e-8,Math.abs(co)),r*.18/Math.max(1e-8,Math.abs(si))):r;
      return add(add(O,mul(d,h)),add(mul(u,rr*Math.cos(t+phase)),mul(v,rr*Math.sin(t+phase))));
    }));
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n;M.quad(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]);
    }
    const a=add(O,mul(d,profil[0][0])),b=add(O,mul(d,profil.at(-1)[0]));
    for(let i=0;i<n;i++){const j=(i+1)%n;M.tri(a,rings[0][j],rings[0][i]);M.tri(b,rings.at(-1)[i],rings.at(-1)[j]);}
    M.fin();
  }
  // Pose des fixations sur la surface tessellée réelle, pas sur le galbe idéal.
  function ancrage(piece,z,y){
    let x=Infinity;
    for(const [a,b,c] of piece.tri){
      const det=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
      if(Math.abs(det)<1e-12)continue;
      const u=((y-a[1])*(c[2]-a[2])-(z-a[2])*(c[1]-a[1]))/det;
      const v=((b[1]-a[1])*(z-a[2])-(b[2]-a[2])*(y-a[1]))/det;
      if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)x=Math.min(x,a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]));
    }
    return [Number.isFinite(x)?x+.00035:face(z,y),y,z];
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.28,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),p=[];
      function piece(n,mat,couleur){const x={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur,groupe:NOM};p.push(x);return x;}
      const tole=piece('tole-craquelee',7,[.024,.022,.020]);coque(tole,loin,r);
      const vis=piece('vis-fendues',1.125,[.068,.060,.051]);
      const emplacements=[[-.236,.052],[-.175,.124],[-.067,.169],[-.070,.033],[.070,.033],[.067,.169],[.175,.124],[.236,.052]];
      for(const [z,y] of emplacements){
        const O=ancrage(tole,z,y),phase=r()*TAU;
        axe(vis,O,[-1,0,0],loin?[[0,.0036],[.0023,.0036]]:[[0,.0038],[.0016,.004],[.0027,.00345],[.0027,.0025],[.00185,.0025]],loin?4:12,phase,!loin);
      }
      const ecrous=piece('ecrous-interrupteurs',1.125,[.115,.102,.084]);
      const leviers=piece('leviers',1.25,[.23,.20,.16]);
      const embouts=piece('embouts',7.375,[.018,.016,.014]);
      for(const s of [-1,1]){
        const z=s*.174,y=.045,O=ancrage(tole,z,y),d=unit([-1,.65*s,.10*s]);
        axe(ecrous,O,[-1,0,0],loin?[[0,.0068],[.0035,.0068]]:[[0,.008],[.0014,.008],[.0042,.0064]],loin?6:10,Math.PI/6);
        axe(leviers,add(O,[-.0027,0,0]),d,loin?[[0,.0027],[.016,.0024]]:[[0,.003],[.003,.0032],[.016,.0023]],loin?4:8);
        axe(embouts,add(add(O,[-.0027,0,0]),mul(d,.013)),d,loin?[[0,.0034],[.006,.0034]]:[[0,.0037],[.002,.0042],[.006,.0033]],loin?4:8);
      }
      return p;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
