(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'compte-tours-b', TAU = 2 * Math.PI, CY = .055;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 402;
  }
  function alea(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  const point = (x,r,a,cy=CY,cz=0) => [x,cy+r*Math.cos(a),cz+r*Math.sin(a)];
  function triangle(p,a,b,c,na,nb,nc) {
    p.tri.push([a,b,c,na,nb,nc]);
  }
  // Profil de révolution orienté : face vers le pilote (-x), extérieur en y/z.
  // Les pôles sont des éventails et non des quads dégénérés. Aux arêtes vives,
  // les normales sont séparées ; les autres raccords sont interpolés.
  function tour(p,prof,n,onde,cy=CY,cz=0) {
    const l=prof.length, ferme=prof[0][1]!==0;
    const k=ferme?l:l-1;
    const tang=Array.from({length:k},(_,i)=>unit(sub(prof[(i+1)%l],prof[i])));
    const rings=prof.map(([x,r])=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n;
      return r===0?[x,cy,cz]:point(x,r*onde(a),a,cy,cz);
    }));
    const normal=(i,j,seg)=>{
      if(prof[i][1]===0) return [i===0?-1:1,0,0];
      const prev=ferme?tang[(i+k-1)%k]:tang[i-1];
      const next=ferme?tang[i%k]:tang[i];
      const t=prev&&next&&dot(prev,next)>.25?unit(add(prev,next)):tang[seg];
      const a=j*TAU/n;
      // Correction de la normale radiale suivant la dérivée de l'ovalisation.
      const d=(onde(a+1e-4)-onde(a-1e-4))/(2e-4*onde(a));
      return unit([-t[1],t[0]*(Math.cos(a)+d*Math.sin(a)),t[0]*(Math.sin(a)-d*Math.cos(a))]);
    };
    for(let i=0;i<k;i++){
      const h=(i+1)%l;
      for(let j=0;j<n;j++){
        const q=(j+1)%n, a=rings[i][j], b=rings[i][q], c=rings[h][q], d=rings[h][j];
        const na=normal(i,j,i), nb=normal(i,q,i), nc=normal(h,q,i), nd=normal(h,j,i);
        if(prof[i][1]!==0) triangle(p,a,b,c,na,nb,nc);
        if(prof[h][1]!==0) triangle(p,a,c,d,na,nc,nd);
      }
    }
  }
  // Volumes indépendants et fermés pour les index, avec normales par face.
  // L'orientation est calculée par rapport au centre intérieur de la primitive.
  function volume(p,pts,faces) {
    const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length);
    for(const f of faces){
      let [a,b,c]=f.map(i=>pts[i]);
      let n=unit(cross(sub(b,a),sub(c,a)));
      if(dot(n,sub(a,centre))<0){[b,c]=[c,b];n=mul(n,-1);}
      triangle(p,a,b,c,n,n,n);
    }
  }
  const BOX=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]];
  const TET=[[0,1,2],[0,3,1],[1,3,2],[2,3,0]];
  function index(p,a,ext,long,largeur,relief,loin,cy,cz) {
    const r=ext-long, w=largeur/2;
    const pos=(x,rr,ww)=>add(point(x,rr,a,cy,cz),[0,-ww*Math.sin(a),ww*Math.cos(a)]);
    if(loin){
      volume(p,[pos(-.0010,r,-w),pos(-.0010,r,w),pos(-.0010,ext,0),pos(-.0010-relief,ext-long*.37,0)],TET);
      return;
    }
    const b=[pos(-.0009,r,-w),pos(-.0009,r,w),pos(-.0009,ext,w),pos(-.0009,ext,-w)];
    const t=[pos(-.0009-relief,r+.00012,-w*.76),pos(-.0009-relief,r+.00012,w*.76),pos(-.0009-relief,ext-.0001,w*.76),pos(-.0009-relief,ext-.0001,-w*.76)];
    volume(p,b.concat(t),BOX);
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.14,souplesse:0,rayon:.055,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const r=alea(seed(o.graine)), pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p);return p;
      };
      // Ovalisation de quelques centièmes de millimètre, non périodique à l'oeil.
      const phases=[r()*TAU,r()*TAU,r()*TAU];
      const onde=a=>1+Math.sin(a)**2*(.0017*Math.sin(3*a+phases[0])+.0009*Math.sin(7*a+phases[1])+.0005*Math.sin(11*a+phases[2]));
      const rond=()=>1;
      const boitier=piece('boitier',7.375,[.018,.017,.016]);
      tour(boitier,loin?[[.002,0],[.002,.051],[.024,.049],[.024,0]]:
        [[.001,0],[.001,.050],[.003,.052],[.018,.052],[.024,.049],[.024,0]],loin?12:48,onde);
      const lunette=piece('lunette-chromee',1.25,[.40,.38,.35]);
      tour(lunette,loin?[[-.005,.0521],[-.005,.054],[.000,.055],[.003,.052],[.000,.0512]]:
        [[-.0045,.0515],[-.006,.0522],[-.0062,.0530],[-.0053,.0540],[-.002,.055],[.0008,.0549],[.003,.0528],[.001,.0512]],loin?16:80,onde);
      const cadran=piece('fond-noir-mat',7,[.008,.0075,.007]);
      tour(cadran,[[-.001,0],[-.001,.0514],[.0005,.0514],[.0005,0]],loin?12:64,onde);
      // Verre simulé par sa tranche bombée en volume : FERRO ne fournit pas
      // de matière transparente dans le contrat. Le centre optiquement clair
      // reste donc vide, pour ne jamais masquer les index ni l'aiguille.
      const verre=piece('verre-bombe',1.25,[.10,.105,.10]);
      tour(verre,loin?[[-.0058,.0497],[-.0043,.0518],[-.0037,.0516]]:
        [[-.0067,.0498],[-.0061,.0506],[-.0048,.0518],[-.0039,.0518],[-.0054,.0504]],loin?12:64,onde);
      const traits=piece('graduations-courtes',18.125,[.34,.29,.22]);
      const majeurs=piece('graduations-longues',18.125,[.56,.47,.35]);
      // 50 index physiques, dont dix longs. Micro-variations de la sérigraphie
      // ancienne sans altérer la régularité fonctionnelle de l'instrument.
      const cy=CY+(r()-.5)*.00018, cz=(r()-.5)*.00023;
      for(let i=0;i<50;i++){
        const major=i%5===0, a=(-132+i*264/49+(r()-.5)*.40)*Math.PI/180;
        const ext=.0461+(r()-.5)*.00045;
        index(major?majeurs:traits,a,ext,(major?.0072:.0037)*( .91+.18*r()),(major?.00085:.00051)*(.84+.31*r()),.00032+.00013*r(),loin&&!major,cy,cz);
      }
      // Aiguille inspirée du cliché : pointant en haut à droite, fine et rouge
      // orangée, contrepoids bref en sens inverse, biseau au bout.
      const aiguille=piece('aiguille-orange',17,[.54,.065,.008]);
      const a=(52+(r()-.5)*3)*Math.PI/180;
      const pos=(x,t,w)=>add(point(x,t,a,cy,cz),[0,-w*Math.sin(a),w*Math.cos(a)]);
      const shape=[[-.012,-.0010],[-.012,.00099],[.004,.00085],[.036,.00030],[.039,0],[.036,-.00033],[.004,-.00089]];
      const pts=shape.map(([t,w])=>pos(-.0034,t,w)).concat(shape.map(([t,w])=>pos(-.0043,t,w)));
      const fs=[];for(let j=1;j<shape.length-1;j++)fs.push([0,j,j+1],[7,7+j+1,7+j]);
      for(let j=0;j<7;j++){const h=(j+1)%7;fs.push([j,h,h+7],[j,h+7,j+7]);}
      volume(aiguille,pts,fs);
      // Contrepoids métallique filiforme, légèrement désaxé, derrière l'aiguille.
      const contre=piece('contrepoids',1.125,[.25,.19,.12]);
      const t=[pos(-.0032,-.032,-.00015),pos(-.0032,-.011,.00045),pos(-.0032,-.011,-.00048),
        pos(-.0040,-.032,-.00015),pos(-.0040,-.011,.00045),pos(-.0040,-.011,-.00048)];
      volume(contre,t,[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]]);
      const moyeu=piece('moyeu',7,[.021,.019,.017]);
      tour(moyeu,loin?[[-.0056,0],[-.0047,.0038],[-.003,.0038],[-.003,0]]:
        [[-.006,0],[-.0058,.0015],[-.0052,.0033],[-.0044,.0038],[-.0029,.0038],[-.0029,0]],loin?8:24,rond,cy,cz);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
