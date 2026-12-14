(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='pare-brise-fume-e', PI=Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const haut=[0,1,0];
  const palette={
    coque:[16,[.032,.040,.050]],
    joint:[7.25,[.022,.024,.027]],
    rondelles:[1.125,[.105,.112,.119]],
    vis:[1.125,[.32,.34,.36]],
    fentes:[7,[.012,.013,.015]]
  };
  function piece(nom){const [mat,couleur]=palette[nom];return {nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};}
  // Normales par sommet ponderées par angle, coupure seulement aux plis
  // et aux bouchons. Chaque triangle conserve son orientation extérieure.
  function maillage(p,pts,faces,ajuster){
    const normales=pts.map(()=>[0,0,0]);
    const facesN=faces.map(f=>unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]]))));
    faces.forEach((f,i)=>f.forEach((j,k)=>{
      const a=sub(pts[f[(k+1)%3]],pts[j]),b=sub(pts[f[(k+2)%3]],pts[j]);
      normales[j]=add(normales[j],mul(facesN[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    const lisses=normales.map(unit);
    faces.forEach((f,i)=>{
      const n=facesN[i];
      p.tri.push([...f.map(j=>pts[j]),...f.map(j=>{const v=ajuster?ajuster(j,i,lisses[j],n):lisses[j];return dot(n,v)>.10?v:n;})]);
    });
  }
  // Section fermée, sens antihoraire vu depuis le dernier bout du balayage.
  // Les bouchons utilisent des sommets distincts pour ne pas casser le reflet.
  function balayage(p,sections,verre){
    const m=sections[0].length,n=sections.length-1,pts=sections.flat(),f=[];
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;
      f.push([a,b,c],[a,c,d]);
    }
    maillage(p,pts,f,verre?(j,i,lisse,face)=>{
      const bord=Math.floor(i/2)%m,k=j%m;
      if(bord===m-1||(m===4&&bord===1))return face;
      if(k!==0&&k!==1&&k!==m-2&&k!==m-1)return lisse;
      // Normale de la vraie nappe elliptique inclinée : le reflet ne suit
      // ni la diagonale du triangle ni la répartition des sommets du bourrelet.
      const r=repere(-PI/2+PI*Math.floor(j/m)/n),h=r.h;
      const pente=.245-((m===4?.0035:.004)-.0022)/(h-.007-(m===4?0:.005));
      return mul(unit([r.n[0],pente,r.n[2]]),k<2?1:-1);
    }:null);
    for(const fin of [false,true]){
      const q=sections[fin?n:0],c=mul(q.reduce(add,[0,0,0]),1/m);
      // Normale plate à la coupe de l'épaisseur réelle de la feuille.
      for(let j=0;j<m;j++){
        const a=q[j],b=q[(j+1)%m],v=fin?[c,a,b]:[c,b,a];
        const norm=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
        p.tri.push([...v,norm,norm,norm]);
      }
    }
  }
  // Plan elliptique en U : l'avant est au centre, les retours reculent
  // de 17 cm. La normale horizontale suit la vraie ellipse, pas un cercle.
  function repere(t){
    const s=Math.sin(t),c=Math.cos(t);
    return {base:[.17*c-.035,0,.269*s],n:unit([.269*c,0,.17*s]),h:.043+.097*Math.pow(Math.max(0,c),1.25)};
  }
  function point(r,d,y,penche){
    const recul=penche? .245*Math.max(0,y-.007):0;
    return add(add(r.base,mul(r.n,d-recul)),[0,y,0]);
  }
  function profilVerre(r,loin){
    const h=r.h;
    if(loin)return [[.0022,.007],[.0035,h],[-.0035,h],[-.0022,.007]].map(([d,y])=>point(r,d,y,true));
    return [[.0022,.007],[.004,h-.005],
      [.0032,h-.0015],[0,h],[-.0032,h-.0015],[-.004,h-.005],[-.0022,.007]]
      .map(([d,y])=>point(r,d,y,true));
  }
  function profilJoint(r,loin){
    return (loin?[[-.006,0],[.006,0],[.006,.010],[-.006,.010]]:
      [[-.004,0],[.004,0],[.006,.003],[.005,.010],[-.005,.010],[-.006,.003]])
      .map(([d,y])=>point(r,d,y,false));
  }
  function sections(nb,fn){return Array.from({length:nb+1},(_,i)=>fn(repere(-PI/2+PI*i/nb)));}
  // Fixation axiale. Le cercle est parcouru de la verticale vers la droite
  // du saute-vent : haut x tangent = normale extérieure.
  function fixation(p,origine,axe,cercles,n,phase){
    const u=haut,v=cross(axe,u),pts=[],f=[];
    for(const [d,r] of cercles)for(let i=0;i<n;i++){
      const a=phase+2*PI*i/n;
      pts.push(add(add(origine,mul(axe,d)),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
    }
    const m=cercles.length;
    for(let k=0;k<m-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    for(const fin of [false,true]){
      const k=fin?(m-1)*n:0;
      for(let i=1;i<n-1;i++)f.push(fin?[k,k+i,k+i+1]:[k,k+i+1,k+i]);
    }
    maillage(p,pts,f);
  }
  // Six triangles, silhouette de tête conservée pour chaque vis lointaine.
  function visLoin(p,o,n){
    const v=cross(n,haut),r=.0041,pts=[add(o,mul(haut,r)),add(o,mul(v,r)),
      add(o,mul(haut,-r)),add(o,mul(v,-r)),add(o,mul(n,.0031))];
    maillage(p,pts,[[0,2,1],[0,3,2],[0,1,4],[1,2,4],[2,3,4],[3,0,4]]);
  }
  function fente(p,o,n,angle){
    const v=cross(n,haut),u=add(mul(haut,Math.cos(angle)),mul(v,Math.sin(angle))),w=cross(n,u);
    const s=Array.from({length:2},(_,i)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
      add(add(add(o,mul(n,i*.00012)),mul(u,a*.0022)),mul(w,b*.00037))));
    // La petite boîte représente le fond noir de l'empreinte, presque affleurant.
    const pts=s.flat(),f=[[0,2,1],[0,3,2],[4,5,6],[4,6,7]];
    for(let i=0;i<4;i++){const j=(i+1)%4;f.push([i,j,j+4],[i,j+4,i+4]);}
    maillage(p,pts,f);
  }
  // Ancrage sur le triangle réel du panneau, même entre deux stations du LOD.
  function ancrage(t,y,loin){
    const nb=loin?8:20,u=(t+PI/2)*nb/PI,i=Math.min(nb-1,Math.floor(u)),f=u-i;
    const a=profilVerre(repere(-PI/2+i*PI/nb),loin),b=profilVerre(repere(-PI/2+(i+1)*PI/nb),loin);
    const diag=(1-f)*a[0][1]+f*b[1][1];
    if(y<=diag){const w=(y-a[0][1])/(b[1][1]-b[0][1]);return add(add(mul(a[0],1-f),mul(b[0],f-w)),mul(b[1],w));}
    const w=(y-diag)/(a[1][1]-a[0][1]);return add(add(mul(a[0],1-f-w),mul(a[1],w)),mul(b[1],f));
  }
  function graine(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.29,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      let seed=graine(o.graine);
      function alea(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
      const coque=piece('coque'),joint=piece('joint'),vis=piece('vis');
      balayage(coque,sections(loin?8:20,r=>profilVerre(r,loin)),true);
      balayage(joint,sections(loin?6:20,r=>profilJoint(r,loin)));
      const rondelles=loin?null:piece('rondelles'),fentes=loin?null:piece('fentes');
      for(let i=0;i<7;i++){
        const t=(i-3)*PI/8,r=repere(t),y=.0175+.0012*(alea()-.5);
        const n=r.n,origine=add(ancrage(t,y,loin),mul(n,-.00035)),phase=alea()*PI;
        if(loin){visLoin(vis,origine,n);continue;}
        fixation(rondelles,origine,n,[[0,.0048],[.0011,.0045]],6,0);
        fixation(vis,origine,n,[[.0008,.0037],[.0023,.0036],[.0031,.0029]],8,0);
        fente(fentes,add(origine,mul(n,.00308)),n,phase);
      }
      return loin?[coque,joint,vis]:[coque,joint,rondelles,vis,fentes];
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
