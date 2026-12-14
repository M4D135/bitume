(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Amortisseur de compétition, axe vertical y, en mètres, RVB linéaire.
  const TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const ident = p => p;
  const palette = {
    corps: [1.25,[.63,.66,.69]], tige: [1.25,[.71,.73,.75]],
    oeillets: [1.125,[.25,.27,.29]], coupelles: [1.125,[.38,.40,.42]],
    ressort: [16,[.48,.018,.012]], filet: [1.125,[.40,.43,.45]],
    joint: [7.25,[.025,.023,.022]], gaz: [17,[.027,.26,.055]]
  };
  function triangle(p,a,b,c,na,nb,nc) {
    p.tri.push([a,b,c,na,nb,nc]);
  }
  // Surface de révolution : profil [altitude, rayon] parcouru autour du métal.
  // Les normales du profil sont bisectées, mais les disques gardent leur pli.
  function tourner(p, profil, n, ferme, pos=ident, dir=ident) {
    const m=profil.length, anneaux=[], normales=[];
    for (let j=0;j<m;j++) {
      const [y,r]=profil[j];
      const nSeg=k=>{const a=profil[k],b=profil[(k+1)%m];return unit([b[0]-a[0],a[1]-b[1]]);};
      const avant=j>0||ferme?nSeg((j+m-1)%m):null;
      const apres=j<m-1||ferme?nSeg(j):null;
      const [nr,ny]=avant&&apres?unit([avant[0]+apres[0],avant[1]+apres[1]]):avant||apres;
      const pts=[],ns=[];
      for(let i=0;i<n;i++) {
        const a=i*TAU/n, c=Math.cos(a),s=Math.sin(a);
        pts.push(pos([r*c,y,r*s])); ns.push(dir([nr*c,ny,nr*s]));
      }
      anneaux.push(pts); normales.push(ns);
    }
    for(let j=0;j<(ferme?m:m-1);j++) {
      const k=(j+1)%m;
      for(let i=0;i<n;i++) {
        const h=(i+1)%n, a=anneaux[j],b=anneaux[k],u=normales[j],v=normales[k];
        const dy=profil[k][0]-profil[j][0],dr=profil[k][1]-profil[j][1];
        // Flancs usinés plans et cylindriques : ni creux ni bombé artificiel.
        const nFace=(l,n0)=>dy===0?dir([0,-Math.sign(dr),0]):dr===0?dir([Math.sign(dy)*Math.cos(l*TAU/n),0,Math.sign(dy)*Math.sin(l*TAU/n)]):n0;
        const ai=nFace(i,u[i]),ah=nFace(h,u[h]),bi=nFace(i,v[i]),bh=nFace(h,v[h]);
        triangle(p,a[i],b[i],a[h],ai,bi,ah);
        triangle(p,a[h],b[i],b[h],ah,bi,bh);
      }
    }
    if(!ferme) for(const j of [0,m-1]) {
      const a=anneaux[j], d=dir([0,j===0?-1:1,0]);
      for(let i=1;i<n-1;i++) {
        if(j===0)triangle(p,a[0],a[i],a[i+1],d,d,d);
        else triangle(p,a[0],a[i+1],a[i],d,d,d);
      }
    }
  }
  // Un vrai fil plein, balayé dans le repère tangent de l'hélice, bouché aux bouts.
  function helice(p,y0,y1,r,fil,tours,segments,n,phase,appui=false) {
    const pts=[],ns=[],tangentes=[];
    const pente=(y1-y0)/(TAU*tours);
    // Pas resserré aux extrémités, continu au raccord des spires actives.
    const bord=.12,k=.7,echelle=1-k*bord;
    const debut=f=>f*(1-k)+k*f*f/(2*bord);
    for(let j=0;j<=segments;j++) {
      const f=j/segments, a=phase+TAU*tours*f, c=Math.cos(a),s=Math.sin(a);
      const distance=Math.min(f,1-f),pas=appui?(1-k*Math.max(0,1-distance/bord))/echelle:1;
      const g=appui?(f<bord?debut(f):f>1-bord?echelle-debut(1-f):f-k*bord/2)/echelle:f;
      const u=[c,0,s],t=unit([-r*s,pente*pas,r*c]),v=cross(t,u);
      const centre=[r*c,y0+(y1-y0)*g,r*s],ring=[],norm=[];
      for(let i=0;i<n;i++) {
        const b=i*TAU/n+(appui?Math.PI/2:0),normal=u.map((x,k)=>x*Math.cos(b)+v[k]*Math.sin(b));
        ring.push(centre.map((x,k)=>x+fil*normal[k])); norm.push(normal);
      }
      pts.push(ring); ns.push(norm); tangentes.push(t);
    }
    for(let j=0;j<segments;j++) for(let i=0;i<n;i++) {
      const h=(i+1)%n,a=pts[j],b=pts[j+1],u=ns[j],v=ns[j+1];
      triangle(p,a[i],a[h],b[i],u[i],u[h],v[i]);
      triangle(p,a[h],b[h],b[i],u[h],v[h],v[i]);
    }
    for(const j of [0,segments]) {
      const a=pts[j], d=tangentes[j].map(x=>j===0?-x:x);
      for(let i=1;i<n-1;i++) {
        if(j===0)triangle(p,a[0],a[i+1],a[i],d,d,d);
        else triangle(p,a[0],a[i],a[i+1],d,d,d);
      }
    }
  }
  function graineEntiere(g) {
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['amortisseur-gaz']={
    placement:{recul:[.4,1.2],pas:1,souplesse:0,rayon:.05,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const pieces=[],phase=(graineEntiere(o.graine)%997)/997*TAU;
      const piece=nom=>{const [mat,couleur]=palette[nom],p={nom:'poste-amortisseur-gaz-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'amortisseur-gaz'};pieces.push(p);return p;};
      // Fût chromé 50 mm, épaulements roulés, tige qui sort du presse-étoupe.
      tourner(piece('corps'),loin?[[.030,.025],[.205,.025]]:[[.030,.013],[.033,.023],[.037,.025],[.192,.025],[.199,.023],[.205,.014]],loin?6:16,false);
      tourner(piece('tige'),[[.200,.0068],[.320,.0068]],loin?4:12,false);
      // Les deux axes de fixation passent réellement à travers les yeux.
      const yeux=piece('oeillets'), profil=loin?[[-.009,.018],[.009,.018],[0,.008]]:[[-.009,.008],[-.009,.015],[-.006,.018],[.006,.018],[.009,.015],[.009,.008]];
      const axeZ=([x,y,z])=>[x,-z,y];
      for(const h of [.018,.332])tourner(yeux,profil,loin?4:12,true,([x,y,z])=>[x,h-z,y],axeZ);
      const coupelles=piece('coupelles');
      if(loin) {
        const az=([x,y,z])=>[x*Math.cos(phase)-z*Math.sin(phase),y,x*Math.sin(phase)+z*Math.cos(phase)];
        tourner(coupelles,[[.055,.046],[.061,.046]],4,false,az,az);
        tourner(coupelles,[[.261,.046],[.267,.046]],4,false,az,az);
      } else {
        tourner(coupelles,[[.053,.028],[.056,.043],[.061,.043]],10,false);
        tourner(coupelles,[[.261,.043],[.266,.043],[.271,.012]],10,false);
        tourner(piece('joint'),[[.201,.014],[.207,.014]],8,false);
        helice(piece('filet'),.278,.310,.007,.0012,5,40,3,phase);
      }
      helice(piece('ressort'),.0655,.2565,loin?.0415:.036,.0045,loin?4:5,loin?17:70,loin?3:6,phase,true);
      // Bouchon de valve latéral vert, hors de la course du ressort.
      tourner(piece('gaz'),loin?[[.024,.006],[.035,.006]]:[[.024,.006],[.032,.006],[.035,.0048]],loin?3:8,false,([x,y,z])=>[y,.044-x,z],([x,y,z])=>[y,-x,z]);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
