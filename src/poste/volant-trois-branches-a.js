(function(B){'use strict';B.poste=B.poste||{};
  // Vue pilote : cercle dans YZ, face et bombé du moyeu vers -X.
  // Réf. 05 : rayon extérieur 150 mm, cuir 26 mm, moyeu env. 64 mm,
  // deux branches relevées de 12°, troisième vers le bas (hors champ).
  const NOM='volant-trois-branches-a', T=2*Math.PI;
  const V=(u,v,d)=>[-d,.15+v,u];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(x=>x/h);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Faces orientées par construction : le centre d'un tore ou d'un trou
  // ne permet PAS de décider de l'orientation. Normales pondérées par angle.
  function mesh(p,pts,faces,flat){
    const ns=pts.map(()=>[0,0,0]);const fn=[];
    for(const f of faces){const n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));fn.push(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(pts[f[(j+1)%3]],pts[i]),b=sub(pts[f[(j+2)%3]],pts[i]);
        const w=Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));for(let k=0;k<3;k++)ns[i][k]+=w*n[k];}}
    const smooth=ns.map(unit);
    faces.forEach((f,i)=>p.tri.push([...f.map(j=>pts[j]),...f.map(j=>(!flat||!flat(i))&&dot(smooth[j],fn[i])>1e-5?smooth[j]:fn[i])]));
  }
  function closedGrid(p,loops,planes){const m=loops.length,n=loops[0].length,pts=loops.flat(),f=[];
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=((j+1)%m)*n+(i+1)%n,d=((j+1)%m)*n+i;f.push([a,b,c],[a,c,d]);}mesh(p,pts,f,planes?i=>planes.includes(Math.floor(i/(2*n))):null);}
  // Profil de révolution du dos au devant ; les pôles ne sont pas dupliqués.
  function lathe(p,u,v,n,profile){const pts=[],rings=[],f=[];
    for(const [r,d] of profile){const ids=[];for(let i=0;i<(r?n:1);i++){const a=T*i/n;ids.push(pts.length);pts.push(V(u+r*Math.cos(a),v+r*Math.sin(a),d));}rings.push(ids);}
    for(let k=0;k<rings.length-1;k++){const a=rings[k],b=rings[k+1];for(let i=0;i<n;i++){const j=(i+1)%n;if(a.length===1)f.push([a[0],b[j],b[i]]);else if(b.length===1)f.push([a[i],a[j],b[0]]);else f.push([a[i],a[j],b[j]],[a[i],b[j],b[i]]);}}mesh(p,pts,f);}
  // Une petite capsule fuselée pour chaque point de fil (volume fermé).
  function stitch(p,a,b,rad){const d=unit(sub(b,a)),q=unit(cross(d,[1,0,0])),w=cross(d,q),mid=a.map((x,i)=>(x+b[i])/2),pts=[a,b];
    for(let i=0;i<4;i++){const t=i*T/4;pts.push(mid.map((x,j)=>x+rad*(q[j]*Math.cos(t)+w[j]*Math.sin(t))));}
    const f=[];for(let i=0;i<4;i++)f.push([0,2+(i+1)%4,2+i],[1,2+i,2+(i+1)%4]);mesh(p,pts,f);}
  function ray(poly,r0,a){const dx=Math.cos(a),dy=Math.sin(a);let best=Infinity;
    for(let j=0;j<poly.length;j++){const [x,y]=poly[j], [xx,yy]=poly[(j+1)%poly.length],ex=xx-x,ey=yy-y,den=dx*ey-dy*ex;if(Math.abs(den)<1e-12)continue;
      const s=((x-r0)*ey-y*ex)/den,t=((x-r0)*dy-y*dx)/den;if(s>0&&t>=-1e-9&&t<=1+1e-9)best=Math.min(best,s);}return best;}
  function spoke(p,a,lo){const r0=.050,hole=.0068;
    // La palette s'élargit au moyeu, s'affine avant de pénétrer dans le cuir.
    const poly=[[.024,-.017],[.130,-.010],[.139,-.008],[.139,.008],[.130,.010],[.024,.017]];
    const angles=Array.from({length:lo?6:14},(_,i)=>T*i/(lo?6:14));
    for(const [r,t] of poly)angles.push((Math.atan2(t,r-r0)+T)%T);angles.sort((a,b)=>a-b);
    const az=angles.filter((a,i)=>!i||a-angles[i-1]>1e-7),c=Math.cos(a),s=Math.sin(a);
    const to=(r,t,d)=>V(r*c-t*s,r*s+t*c,.017-.105*r+d);
    const loop=(inner,inset,d)=>az.map(phi=>{const rr=inner?hole+inset:ray(poly,r0,phi)-inset;const r=r0+rr*Math.cos(phi),t=rr*Math.sin(phi);return to(r,t,d);});
    // Même sens des angles sur les huit anneaux, y compris à l'intérieur du trou.
    const loops=lo?[loop(true,0,-.002),loop(false,0,-.002),loop(false,0,.002),loop(true,0,.002)]:[
      loop(true,.00045,-.002),loop(false,.00065,-.002),loop(false,0,-.00145),loop(false,0,.00145),
      loop(false,.00065,.002),loop(true,.00045,.002),loop(true,0,.00145),loop(true,0,-.00145)];
    closedGrid(p,loops,lo?[0,2]:[0,4]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.30,souplesse:0,rayon:.15,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},lo=o.niveau===1,g=seed(o.graine),phase=g/4294967296*T;
    const pieces=[];const part=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const cuir=part('cuir',28,[.019,.016,.014]),alu=part('branches-percees',1.125,[.25,.236,.214]);
    const embase=part('embase',1.125,[.185,.173,.155]),capot=part('moyeu-bombe',1.125,[.265,.249,.221]);
    const vis=part('six-vis',1.25,[.22,.205,.183]);
    const nr=lo?28:88;
    const profil=lo?[0,T/6,T/3,Math.PI,4*T/6,5*T/6]:[0,.40,.80,1.20,1.57,1.96,2.28,2.42,2.50,2.60,2.80,Math.PI,3.54,3.93,4.32,4.71,5.10,5.50,5.89];
    // Gorge intérieure très discrète : la couture suit la couronne, non la face externe.
    function ring(a,b,extra=0){const seam=lo?0:.00048*Math.exp(-Math.pow((b-2.50)/.063,2));
      const fine=lo?0:.00007*Math.sin(a*19+phase)*Math.sin(2*a)*Math.sin(2*b);
      const r=.137+(.013-seam+extra+fine)*Math.cos(b),d=(.013-seam+extra)*Math.sin(b);return V(r*Math.cos(a),r*Math.sin(a),d);}
    closedGrid(cuir,profil.map(b=>Array.from({length:nr},(_,i)=>ring(i*T/nr,b))));
    for(const a of [12*T/360,Math.PI-12*T/360,1.5*Math.PI])spoke(alu,a,lo);
    if(lo){lathe(embase,0,0,12,[[0,.003],[.034,.003],[.034,.016],[.031,.020],[0,.020]]);
      lathe(capot,0,0,12,[[0,.019],[.025,.019],[.024,.024],[.017,.027],[0,.028]]);
    }else{lathe(embase,0,0,32,[[0,.003],[.030,.003],[.033,.006],[.034,.014],[.033,.018],[.031,.020],[0,.020]]);
      lathe(capot,0,0,32,[[0,.019],[.023,.019],[.025,.021],[.025,.023],[.0238,.0245],[.018,.0265],[.010,.0275],[0,.028]]);}
    for(let i=0;i<6;i++){const a=Math.PI/2+i*T/6,u=.0288*Math.cos(a),v=.0288*Math.sin(a);
      lathe(vis,u,v,lo?4:8,lo?[[0,.0197],[.0023,.0197],[.0023,.022],[0,.022]]:[[0,.0197],[.0024,.0197],[.0024,.021],[.0019,.022],[0,.022]]);}
    if(!lo){const fil=part('couture-interieure',29.125,[.035,.030,.026]);
      for(let i=0;i<76;i++){const a=(i+.3)*T/76;stitch(fil,ring(a-.011,2.39,.00065),ring(a+.011,2.63,.00065),.00043);}
      const fente=part('empreintes-vis',7,[.027,.023,.020]);for(let i=0;i<6;i++){const a=Math.PI/2+i*T/6,u=.0288*Math.cos(a),v=.0288*Math.sin(a),b=a+.35+phase*.06;
        stitch(fente,V(u-.00145*Math.cos(b),v-.00145*Math.sin(b),.02206),V(u+.00145*Math.cos(b),v+.00145*Math.sin(b),.02206),.00024);}}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
