(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'appuie-tete-e', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(v=>v/Math.hypot(...a));
  const sp = (v,p) => Math.sign(v)*Math.pow(Math.abs(v),p);
  // Normales par angle, indépendantes de la diagonale de triangulation.
  function mesh(p, pts, faces) {
    const n = pts.map(()=>[0,0,0]);
    for (const f of faces) {
      const a=pts[f[0]], b=pts[f[1]], c=pts[f[2]], d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++) {
        const k=f[j], u=sub(pts[f[(j+1)%3]],pts[k]), v=sub(pts[f[(j+2)%3]],pts[k]);
        const t=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for(let l=0;l<3;l++) n[k][l]+=d[l]*t;
      }
    }
    const ns=n.map(unit);
    for(const f of faces) p.tri.push([...f.map(i=>pts[i]),...f.map(i=>ns[i])]);
  }
  // Anneaux dans le plan yz, d'arrière en avant. Fermeture par deux éventails.
  function loft(p, rings, n, centre) {
    const pts=rings.flatMap(r=>Array.from({length:n},(_,i)=>r(i*TAU/n))), f=[];
    for(let k=0;k<rings.length-1;k++) for(let i=0;i<n;i++) {
      const a=k*n+i,b=k*n+(i+1)%n;
      f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const a=pts.length, b=a+1, last=(rings.length-1)*n;
    if(n===4) f.push([0,2,1],[0,3,2],[last,last+1,last+2],[last,last+2,last+3]);
    else {
      pts.push(centre(0),centre(1));
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push([a,j,i],[b,last+i,last+j]);}
    }
    mesh(p,pts,f);
  }
  // Profil trapézoïdal : haut plus étroit, assise plus large, inclinaison arrière.
  function contour(t,s,x,cy=.153,hy=.127,hz=.146) {
    const u=sp(Math.cos(t),.63), v=sp(Math.sin(t),.63);
    const y=cy+hy*s*u;
    return [x-.16*(y-cy),y,hz*s*v*(1-.16*u)];
  }
  function corps(p,sections,n,cy,hy,hz) {
    loft(p,sections.map(([x,s])=>t=>contour(t,s,x,cy,hy,hz)),n,
      end=>[sections[end?sections.length-1:0][0],cy,0]);
  }
  // Passepoil fermé. Section elliptique de moins de 3 mm, pas de texture.
  function couture(p,n,m,x,s,rx,rr) {
    const pts=[], f=[];
    for(let i=0;i<n;i++) {
      const t=i*TAU/n;
      for(let j=0;j<m;j++) {
        const q=j*TAU/m, b=contour(t,s+rr/.135*Math.sin(q),x+rx*Math.cos(q));
        pts.push([b[0],b[1],b[2]]);
      }
    }
    for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,c,b],[a,d,c]);
    }
    mesh(p,pts,f);
  }
  // Petit point de fil en volume (octaèdre), suivant le bord du panneau.
  function point(p,i,n,phase) {
    const x=.043+(.93-.84)/(.93-.75)*(.056-.043);
    const a=contour(i*TAU/n,.84,x), b=contour((i+1)%n*TAU/n,.84,x);
    const d=sub(b,a), len=Math.hypot(...d), h=Math.min(.22,.0030/len);
    const at=k=>a.map((v,j)=>v+d[j]*k+(j===0?.0012:0));
    const c=at(phase), r=unit([0,c[1]-.153,c[2]]);
    const pts=[at(phase-h),at(phase+h),[c[0]+.0015,c[1],c[2]],c.map((v,j)=>v+.00085*r[j]),[c[0]-.0015,c[1],c[2]],c.map((v,j)=>v-.00085*r[j])];
    const f=[];
    for(let j=2;j<6;j++){const k=j===5?2:j+1;for(const e of [0,1]){
      const face=[e,j,k], n=cross(sub(pts[j],pts[e]),sub(pts[k],pts[e]));
      if(dot(n,sub(pts[e],c))<0) [face[1],face[2]]=[face[2],face[1]];
      f.push(face);
    }}
    mesh(p,pts,f);
  }
  function fixation(p,vis,z,loin) {
    const n=loin?4:8, h=.027, y=.027;
    const ring=(x,s)=>t=>[x,y+h*s*sp(Math.cos(t),.50),z+.020*s*sp(Math.sin(t),.50)];
    loft(p,loin?[ring(-.065,.85),ring(-.027,1)]:[ring(-.065,.85),ring(-.048,1),ring(-.027,.85)],n,e=>[e?-.027:-.065,y,z]);
    const cyl=(x,r)=>t=>[x,.017+r*Math.cos(t),z+r*Math.sin(t)];
    loft(vis,[cyl(-.074,.008),cyl(-.064,.008)],loin?4:8,e=>[e?-.064:-.074,.017,z]);
  }
  function seed(v) {
    if(typeof v==='number' && Number.isFinite(v)) return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:1,souplesse:0,rayon:.19,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, g=seed(o.graine);
      const pieces=[], p=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      const coque=p('coque',7.375,[.018,.019,.021]);
      const cuir=p('coussin',28,[.028,.026,.025]);
      corps(coque,loin?[[-.062,.76],[-.045,1],[-.018,.94]]:[[-.065,.72],[-.062,.91],[-.047,1],[-.018,.94]],loin?8:24,.15,.13,.146);
      corps(cuir,loin?[[-.028,.91],[.012,1],[.056,.75],[.063,.28]]:[[-.028,.91],[-.012,.99],[.021,1],[.043,.93],[.056,.75],[.063,.28]],loin?8:28,.153,.127,.146);
      if(!loin){
        couture(p('passepoil',28,[.021,.020,.019 ]),28,4,.034,.965,.0014,.0016);
        const fil=p('fil',29.125,[.073,.067,.060]);
        const phase=.43+(g%997)/997*.14;
        for(let i=0;i<28;i++)point(fil,i,28,phase);
      }
      const supports=p('platines',17,[.025,.027,.029]), vis=p('fixations',1.125,[.22,.21,.19]);
      fixation(supports,vis,-.096,loin);fixation(supports,vis,.096,loin);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
