(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Panneau vertical : +x vers le spectateur, +y en haut, +z à droite.
  const R = .003, PAS = .015, DUREE = 150;
  const GRAPHITE = [.028, .027, .025], AMBRE = [1, .41, .042];
  const SOMMET = [.55, .19, .028];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pageValide = (v, repli) => Number.isInteger(v) && v >= 1 && v <= 5 ? v : repli;
  const couleur = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const centre = i => (i - 3) * PAS;
  const unitaire = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const propre = v => Math.abs(v) < 1e-14 ? 0 : v;

  // Contour dans le plan yz ; le diamètre reste de 6 mm à toutes les étapes.
  // Les deux demi-cercles sont séparés par un segment horizontal réel.
  function contour(r, demi, loin, fin) {
    const c = [];
    function p(a, d) { c.push([propre(Math.sin(a)), propre(Math.cos(a)), d]); }
    if (!demi) {
      const n = loin ? 4 : fin ? 12 : 16;
      for (let j = 0; j < n; j++) p(j * 2 * Math.PI / n, 0);
    } else {
      const n = loin ? 2 : 6;
      // LOD hexagonal : extrémités, puis les deux tangentes haut/bas.
      if (loin) {
        c.push([0, 1, demi], [1, 0, demi], [1, 0, -demi],
          [0, -1, -demi], [-1, 0, -demi], [-1, 0, demi]);
      } else {
        for (let j = 0; j <= n; j++) p(-Math.PI / 2 + j * Math.PI / n, demi);
        for (let j = 0; j <= n; j++) p(Math.PI / 2 + j * Math.PI / n, -demi);
      }
    }
    return c.map(([y, z, d]) => [r * y, d + r * z, y, z]);
  }

  // Prisme fermé, chanfrein et normales analytiques lissées au LOD 0.
  function volume(piece, i, demi, loin, dessus) {
    const r = dessus ? .00224 : R;
    const c = contour(r, demi, loin, dessus), n = c.length;
    const profils = dessus ? [[.00148, 1], [.00165, 1], [.00183, .90]] : loin ? [[0, 1], [.0016, 1]] :
      [[0, 1], [.00095, 1], [.0016, .84]];
    const anneaux = profils.map(([x, e]) => c.map(([y, z, ny, nz]) =>
      [x, R + y * e, centre(i) + z + r * nz * (e - 1)]));
    const normales = profils.map((_, k) => c.map(([, , ny, nz]) =>
      unitaire([!loin ? (k === 1 ? .35 : k === 2 ? .86 : 0) : 0, ny, nz])));
    const tri = piece.tri;
    function face(a, b, d, na, nb, nd) { tri.push([a, b, d, na, nb, nd]); }
    const avant = [1, 0, 0], arriere = [-1, 0, 0], fin = anneaux.length - 1;
    for (let j = 1; j < n - 1; j++) {
      face(anneaux[0][0], anneaux[0][j], anneaux[0][j + 1], arriere, arriere, arriere);
      face(anneaux[fin][0], anneaux[fin][j + 1], anneaux[fin][j], avant, avant, avant);
    }
    for (let k = 0; k < fin; k++) for (let j = 0; j < n; j++) {
      const l = (j + 1) % n, a = anneaux[k], b = anneaux[k + 1], na = normales[k], nb = normales[k + 1];
      face(a[j], b[j], b[l], na[j], nb[j], nb[l]);
      face(a[j], b[l], a[l], na[j], nb[l], na[l]);
    }
  }

  function creer(options) {
    const o = options && typeof options === 'object' ? options : {};
    const page = pageValide(o.page, 1), precedente = pageValide(o.precedente, page);
    const loin = o.niveau === 1;
    const t = Number.isFinite(o.tempsMs) ? clamp(o.tempsMs / DUREE, 0, 1) : 1;
    const s = t * t * (3 - 2 * t), pieces = [];
    for (let i = 1; i <= 5; i++) {
      let a = page === precedente ? +(i === page) : i === page ? s : i === precedente ? 1 - s : 0;
      // Évite deux tangentes quasi confondues aux extrémités de l'animation.
      if (a < .0001) a = 0;
      if (a > .9999) a = 1;
      const demi = .005 * a;
      const piece = { nom: 'poste-pagination-point-' + i, tri: [], mat: 17,
        couleur: couleur(GRAPHITE, AMBRE, a), groupe: 'pagination' };
      volume(piece, i, demi, loin, false);
      pieces.push(piece);
      if (!loin && a > 0) {
        const cap = { nom: 'poste-pagination-insert-' + i, tri: [], mat: 16,
          couleur: couleur(GRAPHITE, SOMMET, a), groupe: 'pagination' };
        volume(cap, i, demi, false, true);
        pieces.push(cap);
      }
    }
    return pieces;
  }

  // Coordonnées locales du pointage, après projection sur le panneau.
  // Zones fixes de 15 x 12 mm (bords extrêmes étendus à 9 mm du centre).
  function pageAuClic(point) {
    if (!point || !Number.isFinite(point.y) || !Number.isFinite(point.z) ||
        Math.abs(point.y - R) > .006 || Math.abs(point.z) > .039) return null;
    return clamp(Math.floor(point.z / PAS + 3.5), 1, 5);
  }

  B.poste['pagination'] = {
    placement: { recul: [0, 0], pas: .082, souplesse: 0, rayon: .039, raccord: 0 },
    creer, pageAuClic, dureeMs: DUREE
  };
})(globalThis.BITUME = globalThis.BITUME || {});
