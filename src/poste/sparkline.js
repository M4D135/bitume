(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const face = (a,b,c) => unit(cross(sub(b,a),sub(c,a)));
  function tri(p,a,b,c,na,nb,nc) {
    const n = na || face(a,b,c);
    p.tri.push([a,b,c,n,nb || n,nc || n]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd) {
    tri(p,a,b,c,na,nb,nc); tri(p,a,c,d,na,nc,nd);
  }
  // Profil horaire en (z,y), extrusion suivant x. Les plis restent nets.
  function volume(p,profils,xs) {
    const rings = profils.map((r,j) => r.map(([z,y]) => [xs[j],y,z]));
    const n = rings[0].length, back = rings[0], front = rings[rings.length-1];
    for (let i=1;i<n-1;i++) {
      tri(p,back[0],back[i+1],back[i],[-1,0,0]);
      tri(p,front[0],front[i],front[i+1],[1,0,0]);
    }
    for (let k=0;k<rings.length-1;k++) for (let i=0;i<n;i++) {
      const j=(i+1)%n, a=rings[k], b=rings[k+1];
      quad(p,a[i],a[j],b[j],b[i]);
    }
  }
  function rectangle(z0,z1,y0,y1,c) {
    return c ? [[z0,y0+c],[z0,y1-c],[z0+c,y1],[z1-c,y1],[z1,y1-c],[z1,y0+c],[z1-c,y0],[z0+c,y0]] : [[z0,y0],[z0,y1],[z1,y1],[z1,y0]];
  }
  function boite(p,z0,z1,y0,y1,x0,x1) {
    const r=rectangle(z0,z1,y0,y1,0); volume(p,[r,r],[x0,x1]);
  }
  // Bande continue à onglets : aucune fente aux changements de pente.
  function ruban(p,pts,r,x0,x1) {
    const tangent = pts.slice(1).map((b,i)=>unit([b[0]-pts[i][0],b[1]-pts[i][1]]));
    const bas=[],haut=[];
    for(let i=0;i<pts.length;i++) {
      const a=tangent[Math.max(0,i-1)], b=tangent[Math.min(tangent.length-1,i)];
      const n=unit([-a[1]-b[1],a[0]+b[0]]), m=r/(n[0]*(-b[1])+n[1]*b[0]);
      const [z,y]=pts[i]; bas.push([z-n[0]*m,y-n[1]*m]); haut.push([z+n[0]*m,y+n[1]*m]);
    }
    const at=(p,x)=>[x,p[1],p[0]], f=[1,0,0], ar=[-1,0,0];
    const bf=bas.map(p=>at(p,x1)),hf=haut.map(p=>at(p,x1)),br=bas.map(p=>at(p,x0)),hr=haut.map(p=>at(p,x0));
    function normales(row,s) {
      const ns=row.slice(1).map((b,i)=>unit([0,-s*(b[0]-row[i][0]),s*(b[1]-row[i][1])]));
      return row.map((_,i)=>unit(ns[Math.max(0,i-1)].map((v,j)=>v+ns[Math.min(ns.length-1,i)][j])));
    }
    const nb=normales(bas,1), nh=normales(haut,-1);
    for(let i=0;i<pts.length-1;i++) {
      const j=i+1;
      quad(p,bf[i],hf[i],hf[j],bf[j],f,f,f,f);
      quad(p,br[i],br[j],hr[j],hr[i],ar,ar,ar,ar);
      quad(p,bf[i],bf[j],br[j],br[i],nb[i],nb[j],nb[j],nb[i]);
      quad(p,hf[j],hf[i],hr[i],hr[j],nh[j],nh[i],nh[i],nh[j]);
    }
    const j=pts.length-1;
    quad(p,hf[0],bf[0],br[0],hr[0]);
    quad(p,bf[j],hf[j],hr[j],br[j]);
  }
  // Cabochon fermé, lissé, avec apex avant/arrière. Profil circulaire.
  function point(p,z,y,r,x0,x1,n) {
    const a=[x1,y,z], b=[x0,y,z], xm=(x0+x1)/2;
    const ns=Array.from({length:n},(_,i)=>[0,Math.sin(i*TAU/n),Math.cos(i*TAU/n)]);
    const ring=ns.map(v=>[xm,y+r*v[1],z+r*v[2]]);
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      tri(p,a,ring[j],ring[i],[1,0,0],ns[j],ns[i]);
      tri(p,b,ring[i],ring[j],[-1,0,0],ns[i],ns[j]);
    }
  }
  function seed(v) {
    if(typeof v==='number' && Number.isFinite(v)) return v>>>0;
    if(typeof v==='string') { let h=2166136261; for(let i=0;i<v.length;i++) h=Math.imul(h^v.charCodeAt(i),16777619); return h>>>0; }
    return 46;
  }
  const hash = n => { n=Math.imul(n^(n>>>16),0x7feb352d); n=Math.imul(n^(n>>>15),0x846ca68b); return ((n^(n>>>16))>>>0)/4294967296; };
  B.poste.sparkline = {
    placement: { recul:[0,0],pas:.08,souplesse:0,rayon:.043,raccord:0 },
    // temps en secondes, fourni par l'appelant. Aucun état/horloge interne.
    // Le même signal périodique (12 s) est échantillonné aux deux LOD.
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1, g=seed(o.graine), t=Number.isFinite(o.temps)?((o.temps%12)+12)%12:0;
      const phase=TAU*t/12, pieces=[];
      const piece=(nom,mat,couleur)=>{ const p={nom:'poste-sparkline-'+nom,tri:[],mat,couleur,groupe:'sparkline'};pieces.push(p);return p; };
      const fond=piece('fond',7.375,[.006,.009,.012]);
      if(loin) boite(fond,-.04,.04,0,.03,-.0015,.0015);
      else {
        const bord=rectangle(-.04,.04,0,.03,.0012), avant=rectangle(-.0395,.0395,.0005,.0295,.0009);
        volume(fond,[bord,bord,avant],[-.0015,.0009,.0015]);
        const grille=piece('grille',7,[.015,.020,.024]);
        for(const y of [.007,.015,.023]) boite(grille,-.035,.035,y-.00012,y+.00012,.00151,.00160);
      }
      const n=loin?7:25, pts=[];
      for(let i=0;i<n;i++) {
        const u=i/(n-1), q=phase+u*TAU*.82;
        const valeur=.5+.20*Math.sin(2*q+TAU*hash(g+1))+.12*Math.sin(3*q+TAU*hash(g+2))+.075*Math.sin(5*q+TAU*hash(g+3))+.025*Math.sin(7*q+TAU*hash(g+4));
        pts.push([-.034+.068*u,.005+.020*valeur]);
      }
      if(!loin) ruban(piece('lueur',17,[.14,.046,.006]),pts,.00096,.00165,.00183);
      ruban(piece('trace',18.125,[.90,.32,.022]),pts,loin?.00075:.00061,.00188,.00235);
      const [z,y]=pts[n-1], pulse=.5+.5*Math.sin(phase*8), rayon=.00185+.00105*pulse;
      point(piece('halo',17,[.19+.13*pulse,.061+.06*pulse,.008]),z,y,rayon,.00240,.00272,loin?4:20);
      point(piece('dernier',18.125,[1,.65+.21*pulse,.16+.15*pulse]),z,y,.00110+.00030*pulse,.00275,.00318,loin?4:16);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
