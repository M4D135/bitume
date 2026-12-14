// Route des Cimes : parapet de pierre sèche, longueur x = 4 m, hauteur y = 0,8 m.
// Repère : x avant, y haut, z droite. Toutes les teintes ci-dessous sont linéaires.
// N0 : 55 pierres chanfreinées, 8 calages, 24 lichens ; N1 : 18 pierres, 4 lichens.
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const palettes = [
    [.250, .250, .230], [.215, .230, .220], [.275, .260, .230], [.205, .210, .195]
  ];
  const lichens = [[.215, .245, .173], [.325, .342, .281], [.265, .250, .186]];
  const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unite = a => { const d = Math.hypot(a[0], a[1], a[2]); return a.map(v => v / d); };

  function hasard(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function couleur(r, hausse) {
    const base = palettes[Math.floor(r() * palettes.length)];
    const f = .87 + r() * .24 + (hausse || 0);
    return base.map(v => v * f);
  }

  // Maillage fermé : sens sortant et normales partagées. L'aire conserve les pans.
  // Un mélange angulaire minimal corrige les sommets des chanfreins très minces.
  function maillage(nom, points, faces, teinte, angulaire) {
    const centre = [0, 0, 0];
    for (const p of points) for (let k = 0; k < 3; k++) centre[k] += p[k] / points.length;
    const ns = points.map(() => [0, 0, 0]), na = points.map(() => [0, 0, 0]);
    const voisines = points.map(() => []);
    for (const f of faces) {
      let n = croix(sous(points[f[1]], points[f[0]]), sous(points[f[2]], points[f[0]]));
      const milieu = [0, 1, 2].map(k => (points[f[0]][k] + points[f[1]][k] + points[f[2]][k]) / 3 - centre[k]);
      if (scal(n, milieu) < 0) { const i = f[1]; f[1] = f[2]; f[2] = i; n = n.map(v => -v); }
      const nf = unite(n);
      for (let j = 0; j < 3; j++) {
        const i = f[j];
        const a = unite(sous(points[f[(j + 1) % 3]], points[i]));
        const b = unite(sous(points[f[(j + 2) % 3]], points[i]));
        const angle = Math.acos(Math.max(-1, Math.min(1, scal(a, b))));
        for (let k = 0; k < 3; k++) {
          ns[i][k] += n[k]; na[i][k] += nf[k] * angle;
        }
        voisines[i].push(nf);
      }
    }
    const normales = ns.map((n, i) => {
      const a = unite(n), b = unite(na[i]);
      if (angulaire) return b;
      let melange = 0;
      for (const f of voisines[i]) {
        const da = scal(a, f), db = scal(b, f);
        if (da < .08) melange = Math.max(melange, Math.min(1, (.08 - da) / (db - da)));
      }
      return unite(a.map((v, k) => v * (1 - melange) + b[k] * melange));
    });
    return {
      nom: 'poste-muret-' + nom,
      tri: faces.map(f => [points[f[0]], points[f[1]], points[f[2]], normales[f[0]], normales[f[1]], normales[f[2]]]),
      mat: 23, couleur: teinte, groupe: 'muret'
    };
  }

  function position(o, u, v, w, a, b, c) {
    return [0, 1, 2].map(k => o[k] + u[k] * a + v[k] * b + w[k] * c);
  }

  // Trois contours octogonaux et deux centres : 48 triangles par pierre.
  // Les parements sont larges, les arêtes ébréchées et le dos enfoui dans le blocage.
  function roche(nom, o, u, v, w, largeur, hauteur, profondeur, r, teinte) {
    // Quadrilatère dissymétrique, puis huit cassures convexes : aucune brique répétée.
    const angles = [
      [-1 + r() * .11, -1 + r() * .11], [1 - r() * .12, -.87 - r() * .13],
      [.81 + r() * .19, .80 + r() * .20], [-.81 - r() * .19, .80 + r() * .20]
    ];
    const contour = [];
    for (let i = 0; i < 4; i++) {
      const a = angles[i], b = angles[(i + 1) % 4];
      for (const f of [.06 + r() * .19, .73 + r() * .21]) contour.push([
        a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
      ]);
    }
    const points = [], faces = [];
    const bu = .94 + .035 * r(), bv = .89 + .075 * r();
    for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) {
      const a = contour[i][0] * largeur / 2 * (j === 0 ? bu : j === 1 ? 1 : .91);
      const b = contour[i][1] * hauteur / 2 * (j === 0 ? bv : j === 1 ? 1 : .93);
      const c = j === 0 ? (r() - .5) * .012 : j === 1 ? -.010 - r() * .009 : -profondeur;
      points.push(position(o, u, v, w, a, b, c));
    }
    points.push(position(o, u, v, w, (r() - .5) * largeur * .18, (r() - .5) * hauteur * .18, .004 + r() * .011));
    points.push(position(o, u, v, w, 0, 0, -profondeur));
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8;
      faces.push([24, i, k]);
      for (let j = 0; j < 2; j++) {
        const a = j * 8 + i, b = j * 8 + k, c = (j + 1) * 8 + i, d = (j + 1) * 8 + k;
        faces.push([a, c, b], [b, c, d]);
      }
      faces.push([25, 16 + k, 16 + i]);
    }
    return maillage(nom, points, faces, teinte);
  }

  // Prismes irréguliers pour le blocage, les calages et le niveau éloigné (12 triangles).
  function prisme(nom, x0, x1, y0, y1, demiLargeur, r, teinte, fixe) {
    const points = [];
    for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
      const bruit = fixe ? 0 : r() - .5;
      points.push([
        (i ? x1 : x0) + bruit * (x1 - x0) * .040,
        (j ? y1 : y0) + bruit * (y1 - y0) * .045,
        (k ? 1 : -1) * demiLargeur * (1 - j * .06 + bruit * .04)
      ]);
    }
    const faces = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5],
      [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]];
    return maillage(nom, points, faces, teinte, true);
  }

  function divisions(n, r) {
    const poids = Array.from({ length: n }, () => .60 + r() * .80);
    const somme = poids.reduce((a, b) => a + b, 0), bornes = [-2];
    for (let i = 0; i < n; i++) bornes.push(bornes[i] + 4 * poids[i] / somme);
    bornes[n] = 2;
    return bornes;
  }

  // Croûtes minces, exactement portées par un triangle de pierre : pas de carte ni de texture.
  function lichen(nom, pierre, indice, r, segments) {
    segments = segments || 8;
    const t = pierre.tri[indice], n = unite(croix(sous(t[1], t[0]), sous(t[2], t[0])));
    const rad = (segments === 16 ? .29 : .20) + r() * .15;
    const b0 = .23 + r() * .20, c0 = .19 + r() * .21, a0 = 1 - b0 - c0;
    const rotation = r() * Math.PI * 2;
    function point(b, c) {
      const a = 1 - b - c;
      return {
        p: [0, 1, 2].map(k => a * t[0][k] + b * t[1][k] + c * t[2][k] + n[k] * .0007),
        n: unite([0, 1, 2].map(k => a * t[3][k] + b * t[4][k] + c * t[5][k]))
      };
    }
    const centre = point(b0, c0), bord = [];
    for (let i = 0; i < segments; i++) {
      const a = rotation + (i + (r() - .5) * .22) * Math.PI * 2 / segments;
      const db = Math.cos(a), dc = Math.sin(a) * .87, da = -db - dc;
      let d = rad * (.50 + r() * .50) * (i % 2 ? .77 : 1);
      // Garder chaque lobe dans son triangle support, même avec une grande plaque.
      if (da < 0) d = Math.min(d, (a0 - .018) / -da);
      if (db < 0) d = Math.min(d, (b0 - .018) / -db);
      if (dc < 0) d = Math.min(d, (c0 - .018) / -dc);
      bord.push(point(b0 + db * d, c0 + dc * d));
    }
    const tri = [];
    for (let i = 0; i < segments; i++) {
      const a = bord[i], b = bord[(i + 1) % segments];
      tri.push([centre.p, a.p, b.p, centre.n, a.n, b.n]);
    }
    const f = .92 + r() * .16;
    return { nom: 'poste-muret-' + nom, tri, mat: 23,
      couleur: lichens[Math.floor(r() * lichens.length)].map(v => v * f), groupe: 'muret' };
  }

  // L'enveloppe (lichens compris) garde les cotes d'assemblage malgré les éclats aléatoires.
  function calibrer(pieces) {
    const bas = [Infinity, Infinity], haut = [-Infinity, -Infinity];
    for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) {
      bas[k] = Math.min(bas[k], t[i][k]); haut[k] = Math.max(haut[k], t[i][k]);
    }
    const sx = 4 / (haut[0] - bas[0]), sy = .8 / (haut[1] - bas[1]);
    for (const p of pieces) p.tri = p.tri.map(t => [
      ...t.slice(0, 3).map(v => [(v[0] - bas[0]) * sx - 2, (v[1] - bas[1]) * sy, v[2]]),
      ...t.slice(3).map(v => unite([v[0] / sx, v[1] / sy, v[2]]))
    ]);
    return pieces;
  }

  function creer(options) {
    options = options || {};
    const graine = Number.isFinite(options.graine) ? options.graine >>> 0 : 42;
    const loin = options.niveau === 1, r = hasard(graine), pieces = [], pierres = [];
    const ajouter = p => { pieces.push(p); pierres.push(p); return p; };
    pieces.push(prisme('blocage-joints', -1.82, 1.82, .015, .720, .175, r, [.071, .076, .064], true));

    if (loin) {
      // 18 volumes conservant les deux faces et la couverture ; les joints restent en creux.
      const hauteurs = [0, .28, .565, .8];
      for (let rang = 0; rang < 3; rang++) {
        const b = divisions(6, r);
        for (let i = 0; i < 6; i++) ajouter(prisme('pierre-loin-' + rang + '-' + i,
          b[i] + .006, b[i + 1] - .006, hauteurs[rang] + .005, hauteurs[rang + 1] - .004,
          .284 - rang * .011, r, couleur(r, rang === 2 ? .035 : 0), false));
      }
      for (let i = 0; i < 4; i++) pieces.push(lichen('lichen-loin-' + i, pierres[4 * i + 1], 6 + (i % 2), r));
    } else {
      const phase = r() * Math.PI * 2, joints = [];
      const hauteur = (rang, x) => rang === 0 ? 0 : [0, .225, .447, .677][rang] + .025 * Math.sin(x * 2.5 + phase + rang * .9);
      for (const sens of [-1, 1]) for (let rang = 0; rang < 3; rang++) {
        const b = divisions([8, 9, 7][rang], r);
        for (let i = 0; i < b.length - 1; i++) {
          const x = (b[i] + b[i + 1]) / 2, y0 = hauteur(rang, x) - .014, y1 = hauteur(rang + 1, x) + .028;
          const y = (y0 + y1) / 2, z = .286 - y * .043 + (r() - .5) * .018;
          const pente = .040 * Math.cos(x * 2.5 + phase + rang * .9) + (r() - .5) * .065;
          ajouter(roche('parement-' + (sens < 0 ? 'gauche-' : 'droite-') + rang + '-' + i,
            [x, y, sens * z], [1, pente, 0], [0, 1, 0], [0, 0, sens],
            b[i + 1] - b[i] + .019, y1 - y0, z + .009, r, couleur(r, 0)));
          if (i > 0) joints.push({ x: b[i], y: y0 + .018, z, sens });
        }
      }
      const b = divisions(7, r);
      for (let i = 0; i < 7; i++) {
        const x = (b[i] + b[i + 1]) / 2;
        ajouter(roche('couvertine-' + i, [x, .778 + r() * .026, 0],
          [1, (r() - .5) * .050, 0], [0, (r() - .5) * .045, 1], [0, 1, 0],
          b[i + 1] - b[i] - .004, .537 + r() * .032, .122 + r() * .015, r, couleur(r, .035)));
      }
      for (let i = 0; i < 8; i++) {
        const j = joints[(i * 5 + 2) % joints.length];
        const p = prisme('calage-' + i, j.x - .058, j.x + .051, j.y - .011, j.y + .013,
          .037, r, couleur(r, -.08), false);
        for (const t of p.tri) for (let k = 0; k < 3; k++) t[k] = [t[k][0], t[k][1], t[k][2] + j.sens * (j.z - .039)];
        pieces.push(p);
      }
      for (let i = 0; i < 24; i++) {
        const p = pierres[i < 4 ? 48 + (i * 3 + graine % 7) % 7 : ((i - 4) * 17 + 5) % 48];
        // Une face de parement sur six dans l'ordre d'émission de roche().
        pieces.push(lichen('lichen-' + i, p, Math.floor(r() * 8) * 6, r, 16));
      }
    }
    return calibrer(pieces);
  }

  B.poste['muret'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
