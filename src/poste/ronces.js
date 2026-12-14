// Massif autonome d'automne. x avant, y haut, z droite ; sol y = 0.
// Enveloppe : longueur x 3 m, profondeur z 1,5 m, hauteur y 1,2 m.
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const addition = (a, b) => a.map((v, k) => v + b[k]);
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const fois = (a, s) => a.map(v => v * s);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / Math.hypot(...a));

  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), s | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  function triangle(piece, a, b, c, na, nb, nc) {
    if (produit(croix(moins(b, a), moins(c, a)), addition(addition(na, nb), nc)) < 0) {
      piece.tri.push([a, c, b, na, nc, nb]);
    } else piece.tri.push([a, b, c, na, nb, nc]);
  }

  // Normales partagées sur chaque peau ; les revers restent indépendants.
  function peau(piece, points, faces, dehors) {
    const normales = points.map(() => [0, 0, 0]);
    const indices = faces.map(f => {
      const g = f.slice();
      let n = croix(moins(points[g[1]], points[g[0]]), moins(points[g[2]], points[g[0]]));
      if (produit(n, dehors) < 0) { [g[1], g[2]] = [g[2], g[1]]; n = fois(n, -1); }
      for (const k of g) normales[k] = addition(normales[k], n);
      return g;
    });
    const ns = normales.map(unite);
    for (const [a, b, c] of indices) triangle(piece, points[a], points[b], points[c], ns[a], ns[b], ns[c]);
  }

  function point(tige, t) {
    const arc = Math.sin(Math.PI * t);
    return [tige.x + tige.dx * t + tige.courbe * arc,
      0.012 + tige.h * Math.sin(Math.PI * 0.86 * t),
      tige.z + tige.dz * t + tige.crochet * arc];
  }

  function tangente(tige, t) {
    return unite([tige.dx + tige.courbe * Math.PI * Math.cos(Math.PI * t),
      tige.h * Math.PI * 0.86 * Math.cos(Math.PI * 0.86 * t),
      tige.dz + tige.crochet * Math.PI * Math.cos(Math.PI * t)]);
  }

  function tube(piece, tige, segments, cotes) {
    const anneaux = [], axes = [], tangentes = [];
    let precedent;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, p = point(tige, t);
      const avant = i ? unite(moins(p, point(tige, (i - 1) / segments))) : null;
      const apres = i < segments ? unite(moins(point(tige, (i + 1) / segments), p)) : null;
      const v = avant && apres ? unite(addition(avant, apres)) : (avant || apres);
      let u;
      if (precedent) {
        // Rotation minimale : la projection seule retourne les anneaux aux courbes serrées.
        const ancien = tangentes[i - 1], axe = croix(ancien, v), cos = produit(ancien, v);
        u = cos > -0.999999
          ? addition(addition(precedent, croix(axe, precedent)), fois(croix(axe, croix(axe, precedent)), 1 / (1 + cos)))
          : precedent;
        u = unite(moins(u, fois(v, produit(u, v))));
      } else {
        const aide = Math.abs(v[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        u = unite(moins(aide, fois(v, produit(aide, v))));
      }
      const w = croix(v, u);
      precedent = u;
      axes.push(p); tangentes.push(v);
      const rayon = tige.r * (1 - 0.86 * t), cercle = [];
      for (let j = 0; j < cotes; j++) {
        const a = TAU * j / cotes;
        const n = addition(fois(u, Math.cos(a)), fois(w, Math.sin(a)));
        cercle.push([addition(p, fois(n, rayon)), n]);
      }
      anneaux.push(cercle);
    }
    function flanc(a, b, c) {
      let face = unite(croix(moins(b[0], a[0]), moins(c[0], a[0])));
      if (produit(face, addition(addition(a[1], b[1]), c[1])) < 0) {
        [b, c] = [c, b]; face = fois(face, -1);
      }
      // Lissage radial ; les rares plis concaves sont traités après la mise aux cotes.
      triangle(piece, a[0], b[0], c[0], a[1], b[1], c[1]);
    }
    for (let i = 0; i < segments; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes;
      const a = anneaux[i][j], b = anneaux[i + 1][j], c = anneaux[i + 1][k], d = anneaux[i][k];
      flanc(a, b, c); flanc(a, c, d);
    }
    for (const i of [0, segments]) {
      const n = fois(tangentes[i], i ? 1 : -1);
      for (let j = 0; j < cotes; j++) triangle(piece, axes[i], anneaux[i][j][0], anneaux[i][(j + 1) % cotes][0], n, n, n);
    }
  }

  function epine(piece, tige, t, angle) {
    const p = point(tige, t), v = tangente(tige, t);
    const u = unite(croix(v, Math.abs(v[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const w = croix(v, u), n = addition(fois(u, Math.cos(angle)), fois(w, Math.sin(angle)));
    const base = addition(p, fois(n, tige.r * (1 - 0.86 * t) * 0.88));
    const lateral = unite(croix(v, n));
    const pts = [addition(base, fois(v, 0.007)), addition(base, fois(lateral, 0.004)),
      addition(base, fois(lateral, -0.004)), addition(addition(base, fois(n, 0.022)), fois(v, -0.012))];
    const centre = fois(pts.reduce(addition), 0.25);
    for (const f of [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]]) {
      const [a, b, c] = f.map(i => pts[i]);
      let nFace = unite(croix(moins(b, a), moins(c, a)));
      if (produit(nFace, moins(fois(addition(addition(a, b), c), 1 / 3), centre)) < 0) nFace = fois(nFace, -1);
      triangle(piece, a, b, c, nFace, nFace, nFace);
    }
  }

  function feuille(piece, revers, origine, direction, longueur, largeur, roulis, pli, simple) {
    const u = unite(direction), lateral = unite(croix([0, 1, 0], u)), haut = croix(u, lateral);
    const w = addition(fois(lateral, Math.cos(roulis)), fois(haut, Math.sin(roulis))), n = croix(u, w);
    const coord = (a, b, h) => addition(origine, addition(fois(u, a * longueur), addition(fois(w, b * largeur), fois(n, h * longueur))));
    if (simple) {
      const p = [coord(0, 0, 0), coord(0.43, -0.5, -pli), coord(1, 0, -0.11), coord(0.46, 0.5, -pli)];
      peau(piece, p, [[0, 1, 2], [0, 2, 3]], n);
      peau(revers, p, [[0, 2, 1], [0, 3, 2]], fois(n, -1));
      return;
    }
    // Deux demi-limbes pliés le long de la nervure, pointe fine et épaules inégales.
    const bord = [coord(0, 0, 0), coord(0.31, -0.46, -pli), coord(0.62, -0.39, -pli - 0.06),
      coord(1, 0, -0.11), coord(0.64, 0.42, -pli - 0.06), coord(0.33, 0.50, -pli)];
    const faces = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]];
    peau(piece, bord, faces, n);
    peau(revers, bord, faces, fois(n, -1));
  }

  // Transformation inverse des normales lors de la mise aux cotes.
  function calibrer(pieces) {
    const mini = [Infinity, Infinity, Infinity], maxi = [-Infinity, -Infinity, -Infinity];
    for (const p of pieces) for (const tri of p.tri) for (const v of tri.slice(0, 3)) for (let k = 0; k < 3; k++) {
      mini[k] = Math.min(mini[k], v[k]); maxi[k] = Math.max(maxi[k], v[k]);
    }
    const taille = [3, 1.2, 1.5], debut = [-1.5, 0, -0.75], echelle = taille.map((s, k) => s / (maxi[k] - mini[k]));
    for (const p of pieces) p.tri = p.tri.map(tri => {
      const t = tri.map((v, i) => i < 3
        ? v.map((s, k) => debut[k] + (s - mini[k]) * echelle[k])
        : unite(v.map((s, k) => s / echelle[k])));
      // L'échelle anisotrope change les angles : couper localement le lissage aux plis
      // concaves dans le repère final, sans effacer la composante tangentielle.
      const face = unite(croix(moins(t[1], t[0]), moins(t[2], t[0])));
      for (let i = 3; i < 6; i++) {
        const accord = produit(t[i], face);
        if (accord < 0.0001) t[i] = unite(addition(t[i], fois(face, 0.0001 - accord)));
      }
      return t;
    });
    return pieces;
  }

  function creer(options) {
    const o = options || {}, niveau = Number.isFinite(o.niveau) && o.niveau >= 1 ? 1 : 0;
    const graine = Number.isFinite(o.graine) ? o.graine >>> 0 : 14;
    const pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-ronces-' + nom, tri: [], mat, couleur, groupe: 'ronces' };
      pieces.push(p); return p;
    }
    // Couleurs linéaires ; aucun éclairage cuit dans le maillage.
    const bois = [piece('tiges-brunes', 18.125, [0.062, 0.032, 0.015]), piece('tiges-olive', 18.125, [0.052, 0.061, 0.024])];
    const epines = piece('epines', 18.125, [0.125, 0.074, 0.033]);
    const palette = [[0.033, 0.068, 0.019], [0.062, 0.086, 0.025], [0.15, 0.067, 0.019], [0.215, 0.097, 0.028], [0.083, 0.036, 0.013]];
    const noms = ['vert-sombre', 'olive', 'roux', 'cuivre', 'brun'];
    const dessus = palette.map((c, i) => piece('feuilles-' + noms[i], 27, c));
    const dessous = palette.map((c, i) => piece('revers-' + noms[i], 27, c.map((v, k) => v * 0.71 + [0.015, 0.019, 0.009][k])));
    for (let i = 0; i < 18; i++) {
      const r = hasard((graine ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0), pied = Math.floor(i / 3);
      const angle = r() * TAU, portee = 0.50 + r() * 0.44;
      const tige = { x: -1.05 + pied * 0.42 + (r() - 0.5) * 0.2, z: (r() - 0.5) * 0.46,
        dx: Math.cos(angle) * portee, dz: Math.sin(angle) * portee,
        courbe: (r() - 0.5) * 0.19, crochet: (r() - 0.5) * 0.16,
        h: [0.74, 0.48, 0.28][i % 3] + r() * [0.26, 0.27, 0.25][i % 3], r: 0.006 + r() * 0.004 };
      const principale = i % 3 === 0;
      if (!niveau || principale) tube(bois[i % 2], tige, niveau ? 4 : 5, niveau ? 3 : 4);
      if (!niveau) for (let e = 0; e < 2; e++) epine(epines, tige, 0.27 + e * 0.32, angle + e * 2.4);
      for (let j = 0; j < 6; j++) {
        const t = 0.09 + j * 0.165 + (r() - 0.5) * 0.028, ancrage = point(tige, t);
        const azimut = angle + j * 2.399 + (r() - 0.5) * 0.8;
        const dir = [Math.cos(azimut), -0.45 + r() * 1.15, Math.sin(azimut)];
        const u = unite(dir), w = unite(croix([0, 1, 0], u));
        const longueur = 0.21 + r() * 0.10, largeur = longueur * (0.55 + r() * 0.14);
        const roulis = (r() - 0.5) * 2.2, pli = 0.045 + r() * 0.04;
        const tirage = r(), teinte = tirage < 0.60 ? (tirage < 0.32 ? 0 : 1) : 2 + Math.floor((tirage - 0.60) * 7.5);
        // Vingt bouquets répartis aussi dans l'étage bas au loin, tirages communs.
        if (niveau && j !== 2 + i % 2 && !((i === 0 || i === 15) && j === 5)) continue;
        for (let f = 0; f < 3; f++) {
          const sens = f === 0 ? u : unite(addition(fois(u, f === 1 ? 0.52 : 0.65), fois(w, f === 1 ? 0.86 : -0.76)));
          const taille = [1, 0.78, 0.72][f] * (niveau ? 1.55 : 1);
          feuille(dessus[teinte], dessous[teinte], ancrage, sens, longueur * taille, largeur * taille, roulis + (f - 1) * 0.28, pli, niveau);
        }
      }
    }
    // 0 : 864 tiges + 144 épines + 2592 feuilles = 3600 triangles.
    // 1 : 180 tiges + 240 feuilles = 420 triangles, revers et bouchons compris.
    return calibrer(pieces.filter(p => p.tri.length));
  }

  B.poste['ronces'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
