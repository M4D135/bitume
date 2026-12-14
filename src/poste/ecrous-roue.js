(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Cinq écrous borgnes, en mètres, axe de montage +z (roue droite).
  // Entraxe choisi 5 x 114,3 mm ; longueur 30 mm, enveloppe hexagonale 30 mm.
  const TAU = 2 * Math.PI, R = .015, ENTRAXE = .05715, COUPE = .055;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 46;
  }
  function alea(graine) {
    let s = graine >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const bas = [0, 0, -1], haut = [0, 0, 1];
  function emettre(piece, a, b, c, na, nb, nc) {
    // Les normales de surface donnent le côté extérieur ; aucun recalage
    // autour du centre global des cinq écrous (qui sont indépendants).
    if (dot(cross(sub(b, a), sub(c, a)), na.map((v, i) => v + nb[i] + nc[i])) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    piece.tri.push([a, b, c, na.slice(), nb.slice(), nc.slice()]);
  }
  const radiale = (a, pente) => unit([a[0], a[1], pente]);
  const angleDe = (a, b) => unit([b[1] - a[1], a[0] - b[0], 0]);

  function detail(or, usure, cx, cy, phase, r) {
    // Douze sommets : deux par coin, afin que le petit méplat d'arête
    // capte une vraie ligne de reflet sans arrondir les six pans de clé.
    const hex = Array.from({ length: 6 }, (_, i) => [Math.cos(phase + i * TAU / 6), Math.sin(phase + i * TAU / 6)]);
    const coupe = COUPE, contour = [];
    for (let i = 0; i < 6; i++) {
      contour.push(mix(hex[i], hex[(i + 5) % 6], coupe), mix(hex[i], hex[(i + 1) % 6], coupe));
    }
    const norme = Math.hypot(...contour[0]);
    const directions = contour.map(p => unit(p));
    // Assise, chanfrein, pan de clé, épaule et calotte usinée.
    // Les deux dernières couronnes deviennent circulaires.
    const profil = [[0, .73, 0, -.9], [.0035, 1, 0, -.08], [.020, 1, 0, .06],
      [.025, .81, .80, .90], [.029, .41, 1, 2.45]];
    const anneaux = profil.map(([z, taille, arrondi]) => contour.map((p, i) => {
      const q = mix(p.map(v => v / norme), directions[i], arrondi);
      return [cx + q[0] * R * taille, cy + q[1] * R * taille, z];
    }));
    const sommet = [cx, cy, .030];
    for (let i = 1; i < 11; i++) emettre(or, anneaux[0][0], anneaux[0][i+1], anneaux[0][i], bas, bas, bas);
    const coin = 2 * Math.floor(r() * 6), coin2 = (coin + 2 * (1 + Math.floor(r() * 5))) % 12;
    const sens = r() < .5;
    for (let i = 0; i < 12; i++) {
      const j = (i + 1) % 12;
      const flanc = angleDe(contour[i], contour[j]);
      for (let k = 0; k < 4; k++) {
        const normale = (n, v) => radiale(n < 3 ? flanc : directions[v],
          k === 1 ? 0 : k === 2 && n === 2 ? .38 : profil[n][3]);
        const a = anneaux[k][i], b = anneaux[k][j], c = anneaux[k+1][j], d = anneaux[k+1][i];
        const na = normale(k,i), nb = normale(k,j), nc = normale(k+1,j), nd = normale(k+1,i);
        // L'abrasion de douille enlève localement l'anodisation sur le
        // chanfrein : changement de matière sur la surface, pas de décalque.
        const marque = k === 1 && i === coin, ecaillure = k === 2 && i === coin2;
        if (marque) {
          // Une petite zone polie irrégulière sur le méplat, sans relief
          // fictif : subdivision intérieure d'une face, coût +2 triangles.
          const fraction = .24 + .18 * r();
          const m = mix(mix(a, b, .34), c, fraction);
          const nm = unit(mix(mix(na, nb, .34), nc, fraction));
          emettre(usure,a,b,m,na,nb,nm);
          emettre(or,b,c,m,nb,nc,nm);
          emettre(or,c,a,m,nc,na,nm);
        } else emettre(ecaillure && sens ? usure : or, a,b,c,na,nb,nc);
        emettre(ecaillure && !sens ? usure : or, a,c,d,na,nc,nd);
      }
      emettre(or, anneaux[4][i], anneaux[4][j], sommet,
        radiale(directions[i],profil[4][3]), radiale(directions[j],profil[4][3]), haut);
    }
  }

  function distant(piece, cx, cy, phase) {
    // Dix sommets et seize triangles : hexagone de silhouette conservé,
    // trois points d'épaule alternés et sommet de calotte. Assise plate.
    const p = Array.from({length:6}, (_, i) => [cx + R*Math.cos(phase+i*TAU/6), cy + R*Math.sin(phase+i*TAU/6), 0]);
    const q = [0,2,4].map(i => [cx + .010*Math.cos(phase+i*TAU/6), cy + .010*Math.sin(phase+i*TAU/6), .023]);
    const sommet = [cx,cy,.030];
    const n = v => unit([v[0]-cx,v[1]-cy, v[2] === 0 ? 0 : .012]);
    for(let i=1;i<5;i++) emettre(piece,p[0],p[i+1],p[i],bas,bas,bas);
    for(let k=0;k<3;k++) {
      const a=2*k,b=(a+1)%6,c=(a+2)%6,j=(k+1)%3;
      emettre(piece,p[a],p[b],q[k],n(p[a]),n(p[b]),n(q[k]));
      emettre(piece,p[b],p[c],q[j],n(p[b]),n(p[c]),n(q[j]));
      emettre(piece,p[b],q[j],q[k],n(p[b]),n(q[j]),n(q[k]));
      emettre(piece,q[k],q[j],sommet,n(q[k]),n(q[j]),haut);
    }
  }

  B.poste['ecrous-roue'] = {
    placement: { recul: [0,0], pas: .16, souplesse: 0, rayon: .09, raccord: 0 },
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const graine = graineEntiere(o.graine), loin = o.niveau === 1;
      const pieces = [];
      const piece = (nom, mat, couleur) => ({nom:'poste-ecrous-roue-'+nom,tri:[],mat,couleur,groupe:'ecrous-roue'});
      const usure = piece('alu-nu',1.125,[.36,.34,.30]);
      for(let i=0;i<5;i++) {
        const r = alea(graine ^ Math.imul(i+1,0x9e3779b1));
        const a = -Math.PI/2 + i*TAU/5, cx = ENTRAXE*Math.cos(a), cy = ENTRAXE*Math.sin(a)+ENTRAXE+R;
        const rotation = r()*TAU/6, teinte = .88+.23*r();
        // Le coin inférieur touche exactement y=0 aux deux niveaux.
        const phase = i ? rotation : -Math.PI/2 + (loin ? 0 : Math.atan2(COUPE*Math.sqrt(3)/2,1-COUPE/2));
        const or = piece('ecrou-'+(i+1), r()<.45 ? 1.125 : 1.25, [.64*teinte,.315*teinte,.055*teinte]);
        pieces.push(or);
        if(loin) distant(or,cx,cy,phase); else detail(or,usure,cx,cy,phase,r);
      }
      if(usure.tri.length) pieces.push(usure);
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
