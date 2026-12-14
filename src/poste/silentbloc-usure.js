(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'silentbloc-usure', TAU = 2 * Math.PI;
  const PALETTE = {
    gomme: [7.25, [.031, .028, .025]],
    dechirure: [7.25, [.012, .010, .009]],
    collier: [1.125, [.20, .17, .14]],
    oxydation: [7, [.145, .105, .077]],
    douille: [1.125, [.28, .26, .23]]
  };
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const unit = a => a.map(v => v/Math.hypot(...a));
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const angles = n => Array.from({length:n},(_,i) => i*TAU/n);
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 177;
  }
  function hash(s,i,j) {
    let h=Math.imul(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b),0x7feb352d);
    h=Math.imul(h^(h>>>16),0x846ca68b);
    return ((h^(h>>>15))>>>0)/4294967296;
  }
  // Axe de la vis suivant x. Couronnes dans le plan yz, base à y=0.
  const point = (x,r,a,dy=0,dz=0) => [x,.022+dy+r*Math.cos(a),dz+r*Math.sin(a)];
  // Profil fermé orienté : extérieur vers +x, face avant vers l'alésage,
  // puis paroi intérieure et retour arrière. Les normales sont lissées
  // autour de chaque couronne et entre pans doux, mais pas aux plis vifs.
  function profil(piece, rings, matiere) {
    const n=rings[0].length, m=rings.length, bandes=[];
    for (let k=0;k<m;k++) {
      const a=rings[k], b=rings[(k+1)%m];
      const faces=[], na=a.map(()=>[0,0,0]), nb=b.map(()=>[0,0,0]);
      for (let i=0;i<n;i++) {
        const j=(i+1)%n;
        const f=unit(cross(sub(a[j],a[i]),sub(b[j],a[i])));
        const g=unit(cross(sub(b[j],a[i]),sub(b[i],a[i])));
        faces.push([f,g]);
        na[i]=add(na[i],add(f,g)); na[j]=add(na[j],f);
        nb[i]=add(nb[i],g); nb[j]=add(nb[j],add(f,g));
      }
      bandes.push({faces,na:na.map(unit),nb:nb.map(unit)});
    }
    const lisse=(u,v,f)=>{
      const w=dot(u,v)>.60?unit(add(u,v)):u;
      return dot(w,f)>1e-5?w:dot(u,f)>1e-5?u:f;
    };
    const plat=(nom,a,b,c,na,nb,nc)=>{
      const f=unit(cross(sub(b,a),sub(c,a)));
      const n=v=>v&&dot(v,f)>1e-5?v:f;
      piece(nom).tri.push([a,b,c,n(na),n(nb),n(nc)]);
    };
    // Cratères triangulés dans la paroi métallique : six pans de
    // transition et un fond oxydé, sans décalque ni surface coplanaire.
    function piqure(v,f,normales) {
      const c=v[0].map((x,i)=>(x+v[1][i]+v[2][i])/3);
      const q=v.map(p=>p.map((x,i)=>c[i]+.28*(x-c[i])-.00028*f[i]));
      for(let i=0;i<3;i++) {
        const j=(i+1)%3;
        plat('collier',v[i],v[j],q[j],normales[i],normales[j]);
        plat('collier',v[i],q[j],q[i],normales[i]);
      }
      plat('oxydation',q[0],q[1],q[2]);
    }
    for(let k=0;k<m;k++) {
      const a=rings[k], b=rings[(k+1)%m], {faces,na,nb}=bandes[k];
      const prec=bandes[(k+m-1)%m].nb, suiv=bandes[(k+1)%m].na;
      for(let i=0;i<n;i++) {
        const j=(i+1)%n, [f,g]=faces[i], nom=matiere(k,i);
        if(nom==='oxydation') piqure([a[i],a[j],b[j]],f,[lisse(na[i],prec[i],f),lisse(na[j],prec[j],f),lisse(nb[j],suiv[j],f)]);
        else piece(nom).tri.push([a[i],a[j],b[j],lisse(na[i],prec[i],f),lisse(na[j],prec[j],f),lisse(nb[j],suiv[j],f)]);
        piece(nom==='oxydation'?'collier':nom).tri.push([a[i],b[j],b[i],lisse(na[i],prec[i],g),lisse(nb[j],suiv[j],g),lisse(nb[i],suiv[i],g)]);
      }
    }
  }
  B.poste[NOM] = {
    placement: { recul:[0,0], pas:.06, souplesse:0, rayon:.035, raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const pieces=[], cache=Object.create(null);
      const piece=nom=>{
        if(!cache[nom]) {
          const [mat,couleur]=PALETTE[nom];
          cache[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};
          pieces.push(cache[nom]);
        }
        return cache[nom];
      };
      const dy=.0015, dz=-.0008;
      if (loin) {
        // 96 triangles : assemblage de silhouette, cavité avant conservée,
        // face arrière et fond du jeu simplifiés en profil continu.
        const a=angles(6);
        const p=[ [.016,.022,0], [.013,.020,0], [.013,.012,1],
          [.002,.009,1], [.019,.009,1], [.019,.006,1],
          [-.019,.006,1], [-.016,.022,0] ];
        const rings=p.map(([x,r,e],k)=>a.map(t=>point(x+(k===1&&t===a[1+Math.floor(hash(s,0,9)*4)]?-.002:0),r,t,e*dy,e*dz)));
        profil(piece,rings,k=>['collier','gomme','dechirure','douille','douille','douille','gomme','collier'][k]);
        return pieces;
      }
      // Collier acier grêlé, épaisseur ~2 mm, bords arrondis et oxydés.
      const ac=angles(20);
      const pc=[[-.016,.0215],[-.013,.022],[-.001,.022],
        [.013,.022],[.016,.0215],[.016,.02015],[-.016,.02015]];
      const metal=pc.map(([x,r],k)=>ac.map((a,i)=>{
        const pit=k===2&&i!==10 ? .00065*Math.pow(hash(s,i,k),3):0;
        return point(x,r-pit,a);
      }));
      const decalage=Math.floor(hash(s,0,30)*20);
      profil(piece,metal,(k,i)=>[0,1,2,3].some(j=>k===1+j%2&&i===(decalage+5*j)%20)?'oxydation':'collier');
      // Lèvres de gomme comprimées, alésage excentré. Deux fissures
      // irrégulières réellement creusées en x, plutôt que traits peints.
      const phase=.55+.22*hash(s,0,8), phase2=3.65+.25*hash(s,1,8);
      const ag=angles(18).filter(a=>Math.abs(a-phase)>.17&&Math.abs(a-phase2)>.17);
      for(const p of [phase,phase2]) ag.push(p-.10,p,p+.12);
      // Conserver 24 secteurs au maximum, même si un angle de base coïncide.
      ag.sort((a,b)=>a-b);
      const pg=[[-.013,.020,0], [.010,.020,0], [.013,.0195,0],
        [.014,.0158,.5], [.013,.012,1], [-.013,.012,1], [-.014,.016,.5]];
      const gomme=pg.map(([x,r,e],k)=>ag.map((a,i)=>{
        const dist=Math.min(Math.abs(a-phase),Math.abs(a-phase2));
        const f=Math.max(0,1-dist/.115);
        const primaire=Math.abs(a-phase)<Math.abs(a-phase2);
        const profondeur=(k===2?.0035:k===3?.006:k===4?.0025:0)*(primaire?1:.64);
        const torsion=k===3?.025*Math.sin(3*a+phase)+f*(primaire?.065:-.05):0;
        const gonfle=k===3? .00065*Math.sin(2*a+phase):0;
        const plissement=k===3?.0007*Math.sin(a+phase):0;
        return point(x-profondeur*f+plissement,r+gonfle,a+torsion,e*dy,e*dz);
      }));
      profil(piece,gomme,(k,i)=>k>=1&&k<=3&&Math.min(Math.abs(ag[i]-phase),Math.abs(ag[(i+1)%ag.length]-phase),Math.abs(ag[i]-phase2),Math.abs(ag[(i+1)%ag.length]-phase2))<.035?'dechirure':'gomme');
      // Douille traversante : rayon 9 mm, alésage 6 mm, donc jeu radial
      // nominal de 3 mm par rapport à la gomme (rayon intérieur 12 mm).
      const ad=angles(16);
      const pd=[[-.019,.009],[.018,.009],[.019,.0085],[.019,.006],[-.019,.006]];
      profil(piece,pd.map(([x,r])=>ad.map(a=>point(x,r,a,dy,dz))),()=> 'douille');
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
