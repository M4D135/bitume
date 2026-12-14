(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Charnière ouverte à plat, axe X, longueur 60 mm. Toutes les cotes en m.
  const NOM = 'charniere-inox', TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v=>v/l); };
  function face(p,a,b,c,na,nb,nc) {
    const n = unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na||n,nb||n,nc||n]);
  }
  // Prisme convexe : polygone CCW dans le plan XZ, capots à normales dures.
  function plaque(p, contour, bas, haut) {
    const a=contour.map(([x,z])=>[x,bas,z]), b=contour.map(([x,z])=>[x,haut,z]);
    const n=a.length;
    for(let i=1;i<n-1;i++) { face(p,a[0],a[i],a[i+1]); face(p,b[0],b[i+1],b[i]); }
    for(let i=0;i<n;i++) { const j=(i+1)%n; face(p,a[i],b[i],b[j]); face(p,a[i],b[j],a[j]); }
  }
  function rectangle(p,x0,x1,z0,z1,h) {
    plaque(p,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],0,h);
  }
  // Tube représenté par son enveloppe fermée, l'axe est une pièce traversante.
  // Pas d'anneau coplanaire entre les trois charnons ; le jeu reste géométrique.
  function cylindre(p, axe, debut, fin, cy, cz, rayon, n, lisse, phase=0, conicite=1) {
    const a=[],b=[],norm=[];
    for(let i=0;i<n;i++) {
      const t=phase+i*TAU/n, u=Math.cos(t),v=Math.sin(t);
      if(axe==='x') { a.push([debut,cy+rayon*u,cz+rayon*v]); b.push([fin,cy+rayon*u,cz+rayon*v]); norm.push([0,u,v]); }
      else { a.push([cy+rayon*u,debut,cz-rayon*v]); b.push([cy+rayon*u*conicite,fin,cz-rayon*v*conicite]); norm.push([u,0,-v]); }
    }
    for(let i=1;i<n-1;i++) { face(p,a[0],a[i+1],a[i]); face(p,b[0],b[i],b[i+1]); }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      if(lisse) { face(p,a[i],a[j],b[j],norm[i],norm[j],norm[j]); face(p,a[i],b[j],b[i],norm[i],norm[j],norm[i]); }
      else { face(p,a[i],a[j],b[j]); face(p,a[i],b[j],b[i]); }
    }
  }
  function graissage(p,x,y,z,rx,ry,rz) {
    const a=[x-rx,y-ry,z-rz], b=[x+rx,y-ry,z-rz], c=[x,y-ry,z+rz], d=[x,y+ry,z];
    face(p,a,b,c); face(p,a,d,b); face(p,b,d,c); face(p,c,d,a);
  }
  function hash(g) {
    if(typeof g==='number' && Number.isFinite(g)) return g>>>0;
    if(typeof g!=='string') return 216;
    let h=2166136261; for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619); return h>>>0;
  }
  B.poste[NOM] = {
    placement:{recul:[0,0],pas:.12,souplesse:0,rayon:.04,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      let s=hash(o.graine);
      const tirage=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const acier=piece('palettes',1.125,[.44,.45,.46]);
      const fut=piece('charnons',1.125,[.48,.49,.50]);
      const R=.0049, Y=R, Z=.006, largeur=.024;
      if(loin){
        rectangle(acier,-.03,.03,-largeur,-.0023,.0023);
        rectangle(acier,-.03,.03,.0023,largeur,.0023);
        cylindre(fut,'x',-.03,.03,Y,0,R,5,true,Math.PI);
        return pieces;
      }
      for(const signe of [-1,1]){
        let contour=[[-.03,Z],[.03,Z],[.03,largeur-.002],[.028,largeur],[-.028,largeur],[-.03,largeur-.002]];
        if(signe<0)contour=contour.map(([x,z])=>[x,-z]).reverse();
        plaque(acier,contour,0,.0023);
      }
      const charnons=[[-.0297,-.01015,-1],[-.0099,.0099,1],[.01015,.0297,-1]];
      for(const [a,b,signe] of charnons){
        cylindre(fut,'x',a,b,Y,0,R,10,true);
        rectangle(acier,a,b,signe<0?-Z-.0002:.0025,signe<0?-.0025:Z+.0002,.00218);
      }
      const axe=piece('axe',1.25,[.58,.59,.60]);
      cylindre(axe,'x',-.03,.03,Y,0,.0020,8,true);
      const boulons=piece('boulons',1.25,[.43,.44,.45]);
      for(const x of [-.019,.019])for(const z of [-.016,.016])
        cylindre(boulons,'y',.00220,.00435,x,z,.00365,6,false,tirage()*TAU/6,.88);
      const graisse=piece('graisse-seche',18.125,[.84,.83,.76]);
      for(const x of [-.010025,.010025])
        graissage(graisse,x,Y+R-.00010,.00025*(tirage()-.5),.00045+.00015*tirage(),.00028,.00155);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
