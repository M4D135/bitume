(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, L = .5;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const normale = (a,b,c) => unit(cross(sub(b,a),sub(c,a)));
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 255;
  }
  function alea(g) {
    return () => {
      g=(g+0x6d2b79f5)>>>0;
      let t=Math.imul(g^(g>>>15),1|g);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  const face = (p,a,b,c,na,nb,nc) => p.tri.push([a,b,c,na,nb,nc]);
  const plate = (p,a,b,c) => {const n=normale(a,b,c);face(p,a,b,c,n,n,n);};
  const repere = w => {const u=unit(cross(w,cross(w,[0,1,0])));return [u,cross(w,u)];};
  const radial = (u,v,a) => add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));

  // Parametre curviligne en metres : longueur de gaine 500 mm, hors raccords.
  // Courbe en S peu tendue, sans torsion du repere ni coude casse.
  function trajet(r) {
    const amplitude=.46+.16*r(), phase=.12*(r()-.5);
    function tangente(t) {
      const a=amplitude*Math.sin(TAU*t)+phase;
      const dy=-.0037*Math.PI/L*Math.sin(TAU*t), h=Math.sqrt(1-dy*dy);
      return [h*Math.cos(a),dy,h*Math.sin(a)];
    }
    function centre(t) {
      let x=0,z=0;
      for(let i=0;i<96;i++) {
        const w=tangente((i+.5)*t/96);x+=w[0];z+=w[2];
      }
      return [x*t*L/96,.010-.0037*Math.sin(Math.PI*t)**2,z*t*L/96];
    }
    const milieu=mul(add(centre(0),centre(1)),.5);
    return t => {
      const w=tangente(t), [u,v]=repere(w), p=centre(t);
      return {p:[p[0]-milieu[0],p[1],p[2]-milieu[2]],w,u,v};
    };
  }
  function gaine(piece,chemin,loin) {
    const n=loin?12:148, m=loin?8:12;
    const points=[], normales=[], faces=[];
    for(let i=0;i<=n;i++) {
      const {p,u,v}=chemin(i/n);
      for(let j=0;j<m;j++) {
        const a=TAU*(j+(loin?0:(i%2)*.34))/m;
        // Le quinconce croise les deux directions de la tresse nylon.
        const r=loin?.006:.00572+(((i+j)%2)? .00028:-.00028);
        points.push(add(p,mul(radial(u,v,a),r)));normales.push([0,0,0]);
      }
    }
    const idx=(i,j)=>i*m+(j%m);
    for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
      const a=idx(i,j),b=idx(i,j+1),c=idx(i+1,j),d=idx(i+1,j+1);
      if(!loin && i%2===0) faces.push([a,b,c],[b,d,c]);
      else faces.push([a,b,d],[a,d,c]);
    }
    for(const f of faces) {
      const a=points[f[0]],b=points[f[1]],c=points[f[2]],nn=cross(sub(b,a),sub(c,a));
      for(const i of f) normales[i]=add(normales[i],nn);
    }
    const ns=normales.map(unit);
    for(const [a,b,c] of faces) {
      const n=normale(points[a],points[b],points[c]);
      const lisse=i=>loin?ns[i]:unit(add(mul(ns[i],.62),mul(n,.38)));
      face(piece,points[a],points[b],points[c],lisse(a),lisse(b),lisse(c));
    }
    for(let j=0;j<m;j++) {
      const a=chemin(0),b=chemin(1);
      face(piece,a.p,points[idx(0,j+1)],points[idx(0,j)],mul(a.w,-1),mul(a.w,-1),mul(a.w,-1));
      face(piece,b.p,points[idx(n,j)],points[idx(n,j+1)],b.w,b.w,b.w);
    }
  }
  // Profil ferme autour du percage : sertissage, gorge, ecrou a six pans,
  // chanfreins et embout. Pans plats, normales radiales sur les couronnes.
  const profil0=[[-.009,.0065,0],[-.008,.0081,0],[-.006,.0081,0],[-.0054,.0076,0],[-.0048,.0081,0],[.002,.0081,0],[.004,.0072,0],[.005,.0072,0],[.007,.010,1],[.016,.010,1],[.018,.0075,1],[.019,.0058,0],[.023,.0058,0],[.024,.0043,0],[.024,.0034,0],[-.009,.0034,0]];
  const profil1=[[-.009,.007,0],[.003,.0081,0],[.007,.010,1],[.016,.010,1],[.019,.0058,0],[.024,.0058,0],[.024,.0034,0],[-.009,.0034,0]];
  function raccord(piece,base,sens,loin) {
    const w=mul(base.w,sens),[u,v]=repere(w), m=loin?6:12, profil=loin?profil1:profil0;
    const dirs=Array.from({length:m},(_,j)=>radial(u,v,TAU*j/m));
    const pts=profil.map(([s,r,h])=>dirs.map((d,j)=>{
      const rr=r*(h && !loin && j%2 ? Math.cos(Math.PI/6):1);
      return add(add(base.p,mul(w,s)),mul(d,rr));
    }));
    for(let i=0;i<profil.length;i++) {
      const k=(i+1)%profil.length,[s,r,h]=profil[i],[ss,rr,hh]=profil[k];
      for(let j=0;j<m;j++) {
        const l=(j+1)%m,a=pts[i][j],b=pts[i][l],c=pts[k][j],d=pts[k][l];
        if(h||hh) {plate(piece,a,b,d);plate(piece,a,d,c);}
        else {
          const na=unit(add(mul(dirs[j],ss-s),mul(w,r-rr)));
          const nb=unit(add(mul(dirs[l],ss-s),mul(w,r-rr)));
          face(piece,a,b,d,na,nb,nb);face(piece,a,d,c,na,nb,na);
        }
      }
    }
  }
  // Vernis d'huile sechee en petits volumes lenticulaires, non en decals.
  function tache(piece,chemin,r,i,loin) {
    const t=.22+.28*i+.055*(r()-.5), b=chemin(t), a=Math.PI+(r()-.5)*1.25;
    const w=radial(b.u,b.v,a),u=b.w,v=cross(w,u);
    const p=add(b.p,mul(w,.00586)),rx=.0025+.0018*r(),rz=.0009+.0006*r(),h=.00040,phase=r()*TAU;
    const m=loin?4:8, rings=loin?1:2, pts=[],ns=[];
    for(let k=1;k<=rings;k++) {
      const phi=-Math.PI/2+k*Math.PI/(rings+1), zz=Math.sin(phi),rr=Math.cos(phi);
      const ps=[],nn=[];
      for(let j=0;j<m;j++) {
        const a=TAU*j/m,bord=1+.13*Math.sin(3*a+phase)+.06*Math.cos(5*a+phase),xx=rr*Math.cos(a)*bord,yy=rr*Math.sin(a)*bord;
        ps.push(add(p,add(add(mul(u,rx*xx),mul(v,rz*yy)),mul(w,h*zz))));
        nn.push(unit(add(add(mul(u,xx/rx),mul(v,yy/rz)),mul(w,zz/h))));
      }
      pts.push(ps);ns.push(nn);
    }
    const bas=add(p,mul(w,-h)),haut=add(p,mul(w,h)),fin=rings-1;
    for(let j=0;j<m;j++) {
      const l=(j+1)%m;
      face(piece,bas,pts[0][l],pts[0][j],mul(w,-1),ns[0][l],ns[0][j]);
      for(let k=0;k<fin;k++) {
        face(piece,pts[k][j],pts[k][l],pts[k+1][l],ns[k][j],ns[k][l],ns[k+1][l]);
        face(piece,pts[k][j],pts[k+1][l],pts[k+1][j],ns[k][j],ns[k+1][l],ns[k+1][j]);
      }
      face(piece,haut,pts[fin][j],pts[fin][l],w,ns[fin][j],ns[fin][l]);
    }
  }
  B.poste['tuyau-hydraulique']={
    placement:{recul:[.05,.20],pas:.65,souplesse:0,rayon:.28,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=alea(graineEntiere(o.graine));
      const chemin=trajet(r),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-tuyau-hydraulique-'+nom,tri:[],mat,couleur,groupe:'tuyau-hydraulique'};pieces.push(p);return p;};
      gaine(piece('tresse-nylon',29.125,[.019,.021,.024]),chemin,loin);
      const metal=piece('raccords-hexagonaux',1.125,[.25,.25,.24]);
      raccord(metal,chemin(0),-1,loin);raccord(metal,chemin(1),1,loin);
      const huile=piece('huile-sechee',17,[.031,.020,.011]);
      for(let i=0;i<3;i++) tache(huile,chemin,r,i,loin);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
