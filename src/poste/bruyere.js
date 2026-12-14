(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Lande du Nord-Atlantique, en mètres : x avant, y haut, z droite.
  // Couleurs déjà linéaires. Tout volume est fermé ; les normales sont
  // moyennées sur ses sommets, jamais entre deux rameaux indépendants.
  const TAU = Math.PI * 2;
  const PALETTE = {
    tourbe: [7, [.052, .037, .024]],
    bois: [7, [.047, .029, .016]],
    feuille0: [27, [.035, .056, .020]],
    feuille1: [27, [.050, .071, .027]],
    feuille2: [27, [.068, .081, .033]],
    mousse0: [27, [.026, .035, .018]],
    mousse1: [27, [.036, .043, .021]],
    mousse2: [27, [.045, .046, .025]],
    fleur0: [27, [.236, .084, .154]],
    fleur1: [27, [.178, .063, .113]],
    fleur2: [27, [.294, .135, .211]],
    ajonc: [27, [.062, .083, .024]],
    or: [27, [.420, .267, .025]],
    roux: [27, [.185, .092, .039]],
    brun: [27, [.116, .055, .024]],
    suie: [7, [.026, .021, .016]],
    pierre0: [23, [.115, .127, .120]],
    pierre1: [23, [.158, .150, .128]],
    pierre2: [23, [.081, .096, .095]]
  };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const mix = (a, b, t) => add(a, mul(sub(b, a), t));

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let n = 2166136261;
      for (let i = 0; i < graine.length; i++) n = Math.imul(n ^ graine.charCodeAt(i), 16777619);
      return n >>> 0;
    }
    return 46;
  }

  function alea(graine) {
    let s = graine >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function repere(a, b, angle) {
    const w = unit(sub(b, a));
    const u = unit(cross(w, Math.abs(w[1]) < .92 ? [0, 1, 0] : [1, 0, 0]));
    const v = cross(w, u);
    return [add(mul(u, Math.cos(angle)), mul(v, Math.sin(angle))),
      add(mul(v, Math.cos(angle)), mul(u, -Math.sin(angle)))];
  }

  // Les primitives ci-dessous sont étoilées autour de leur point intérieur.
  // L'orientation est vérifiée avant le calcul des normales pondérées par angle.
  // Ainsi, la diagonale d'un flanc ne favorise pas l'un de ses deux triangles.
  function maillage(piece, points, faces) {
    const centre = mul(points.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / points.length);
    const normales = points.map(() => [0, 0, 0]);
    const indices = faces.map(f => {
      const t = f.slice();
      let n = cross(sub(points[t[1]], points[t[0]]), sub(points[t[2]], points[t[0]]));
      if (dot(n, sub(points[t[0]], centre)) < 0) {
        [t[1], t[2]] = [t[2], t[1]];
        n = mul(n, -1);
      }
      const direction = unit(n);
      for (let j = 0; j < 3; j++) {
        const i = t[j], u = sub(points[t[(j + 1) % 3]], points[i]);
        const v = sub(points[t[(j + 2) % 3]], points[i]);
        const angle = Math.atan2(Math.hypot(...cross(u, v)), dot(u, v));
        normales[i] = add(normales[i], mul(direction, angle));
      }
      return t;
    });
    const lisses = normales.map(unit);
    for (const t of indices) piece.tri.push([
      points[t[0]], points[t[1]], points[t[2]], lisses[t[0]], lisses[t[1]], lisses[t[2]]
    ]);
  }

  function fuseau(piece, a, b, largeur, epaisseur, cotes, angle, ventre) {
    const [u, v] = repere(a, b, angle || 0);
    const milieu = mix(a, b, ventre === undefined ? .46 : ventre);
    const p = [a, b], f = [];
    for (let i = 0; i < cotes; i++) {
      const t = i * TAU / cotes;
      p.push(add(milieu, add(mul(u, Math.cos(t) * largeur), mul(v, Math.sin(t) * epaisseur))));
    }
    for (let i = 0; i < cotes; i++) {
      const j = 2 + i, k = 2 + (i + 1) % cotes;
      f.push([0, k, j], [1, j, k]);
    }
    maillage(piece, p, f);
  }

  function pointe(piece, a, b, largeur, epaisseur, angle, auSol) {
    // Les éventails du LOD ont une base horizontale, même lorsqu'ils penchent.
    const az = angle || 0;
    const [u, v] = auSol ? [[Math.cos(az), 0, Math.sin(az)], [-Math.sin(az), 0, Math.cos(az)]] : repere(a, b, az);
    const p = [b];
    for (let i = 0; i < 3; i++) {
      const t = i * TAU / 3;
      p.push(add(a, add(mul(u, Math.cos(t) * largeur), mul(v, Math.sin(t) * epaisseur))));
    }
    maillage(piece, p, [[1, 2, 3], [0, 2, 1], [0, 3, 2], [0, 1, 3]]);
  }

  function tige(piece, a, b, rayon, angle) {
    const [u, v] = repere(a, b, angle || 0), p = [], f = [[0, 2, 1], [3, 4, 5]];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
      const t = i * TAU / 3, r = rayon * (k ? .48 : 1);
      p.push(add(k ? b : a, add(mul(u, r * Math.cos(t)), mul(v, r * Math.sin(t)))));
    }
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      f.push([i, j, j + 3], [i, j + 3, i + 3]);
    }
    maillage(piece, p, f);
  }

  function souche(piece, racine, r, phase) {
    const h = .026 + .019 * r(), rx = .20 + .03 * r(), rz = .15 + .03 * r();
    const p = [add(racine, [0, -.01, 0]), add(racine, [.026, h, -.018])], f = [];
    for (let j = 0; j < 6; j++) {
      const a = phase + j * TAU / 6, v = .83 + .17 * r();
      p.push(add(racine, [rx * Math.cos(a) * v, h * (.21 + .12 * r()), rz * Math.sin(a) * v]));
    }
    for (let j = 0; j < 6; j++) f.push([0, 2 + j, 2 + (j + 1) % 6], [1, 2 + (j + 1) % 6, 2 + j]);
    maillage(piece, p, f);
  }

  B.poste['bruyere'] = {
    // Niveau 1 conserve les ancrages et les quatre familles de la lande.
    // Budgets fixes, quelle que soit la graine : 3 600 / 396 triangles.
    // Les autres valeurs de niveau utilisent le niveau détaillé (0).
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      const graine = graineEntiere(o.graine), loin = o.niveau === 1;
      const pieces = [], parTeinte = Object.create(null);
      const piece = nom => {
        if (!parTeinte[nom]) {
          const [mat, couleur] = PALETTE[nom];
          parTeinte[nom] = { nom: 'poste-bruyere-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'bruyere' };
          pieces.push(parTeinte[nom]);
        }
        return parTeinte[nom];
      };
      const tirage = (famille, i) => alea(graine ^ Math.imul(famille, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b));

      // Bord effilé au sol, sans socle vertical ; quatre points tiennent 3 × 2 m.
      const n = loin ? 8 : 32, sol = [[0, .046, 0], [0, 0, 0]], facesSol = [];
      const rSol = tirage(1, 0);
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n, bord = i % (n / 4) === 0 ? 1 : .91 + .09 * rSol();
        sol.push([1.5 * Math.cos(a) * bord, 0, Math.sin(a) * bord]);
        sol.push([.85 * Math.cos(a), .033 + .008 * rSol(), .57 * Math.sin(a)]);
      }
      // Pli au bord : le dessous plat ne doit pas rabattre les normales du sol.
      const dessous = sol.length;
      for (let i = 0; i < n; i++) sol.push(sol[2 + 2 * i].slice());
      for (let i = 0; i < n; i++) {
        const a = 2 + 2 * i, b = 2 + 2 * ((i + 1) % n);
        facesSol.push([0, a + 1, b + 1], [a + 1, a, b], [a + 1, b, b + 1],
          [1, dessous + (i + 1) % n, dessous + i]);
      }
      maillage(piece('tourbe'), sol, facesSol);

      // Vingt-deux souches, décalées et inclinées ; chaque souche a son tirage.
      for (let i = 0; i < 22; i++) {
        const r = tirage(2, i), angle = i * 2.39996323 + .85 * (r() - .5);
        const rayon = Math.sqrt((i + .45) / 22);
        const racine = [1.18 * rayon * Math.cos(angle) + .08 * (r() - .5), .023,
          .70 * rayon * Math.sin(angle) + .07 * (r() - .5)];
        const hauteur = .13 + .16 * r(), phase = r() * TAU;
        const feuille = piece('feuille' + i % 3), fleur = piece('fleur' + i % 3);
        if (loin) {
          for (let j = 0; j < 2; j++) {
            const a = phase + j * 2.15;
            const sommet = add(racine, [.13 * Math.cos(a) + .025, hauteur * (j ? .78 : .95), .13 * Math.sin(a)]);
            pointe(feuille, racine, sommet, .047, .029, a, true);
            if (!j) pointe(fleur, mix(racine, sommet, .70), add(sommet, [.004, .035, 0]), .022, .017, a);
          }
          continue;
        }
        // Litière moussue basse sous les rameaux, sans bourrelet de feuillage.
        souche(piece('mousse' + i % 3), racine, tirage(6, i), phase);
        for (let j = 0; j < 3; j++) {
          const a = phase + j * 2.15 + .35 * r(), h = hauteur * (.73 + .27 * r());
          const pied = add(racine, [.025 * Math.cos(a), 0, .025 * Math.sin(a)]);
          const bout = add(racine, [.13 * Math.cos(a) + .025, h, .13 * Math.sin(a)]);
          pointe(piece('bois'), pied, bout, .0028, .0028, a);
          for (let k = 0; k < 3; k++) {
            const t = .19 + .18 * k, az = a + k * 2.65;
            const base = mix(pied, bout, t);
            const fin = add(base, [.11 * Math.cos(az), .055 + .018 * r(), .11 * Math.sin(az)]);
            fuseau(feuille, base, fin, .014, .004, 3, az);
          }
          if (j < 2) for (let k = 0; k < 3; k++) {
            const base = mix(pied, bout, .70 + k * .13), az = a + k * 2.4;
            const fin = add(base, [.010 * Math.cos(az), .033, .010 * Math.sin(az)]);
            fuseau(fleur, base, fin, .014 - k * .002, .010 - k * .001, 3, az, .36);
          }
          if (j === 2 && i % 4 === 0) {
            fuseau(fleur, mix(pied, bout, .87), add(bout, [0, .023, 0]), .011, .009, 3, a);
          }
        }
      }

      // Ajoncs nains : rameaux verts piquants et rares fleurs jaune sourd.
      const ajoncs = [[-.80, -.22], [.54, .38], [.76, -.43], [-.33, .50]];
      ajoncs.forEach(([x, z], i) => {
        const r = tirage(3, i), racine = [x + .06 * (r() - .5), .025, z + .06 * (r() - .5)];
        const h = .25 + .09 * r(), phase = r() * TAU;
        if (loin) {
          const fin = add(racine, [.025, h, -.025]);
          pointe(piece('ajonc'), racine, fin, .068, .048, phase, true);
          pointe(piece('or'), mix(racine, fin, .87), add(fin, [0, .027, 0]), .023, .017, phase);
          return;
        }
        for (let j = 0; j < 3; j++) {
          const a = phase + j * 2.1, fin = add(racine, [.1 * Math.cos(a), h * (.76 + .24 * r()), .1 * Math.sin(a)]);
          tige(piece('ajonc'), racine, fin, .004, a);
          for (let k = 0; k < 4; k++) {
            const base = mix(racine, fin, .26 + k * .17), az = a + k * 2.4;
            pointe(piece('ajonc'), base, add(base, [.072 * Math.cos(az), .035, .072 * Math.sin(az)]), .005, .003, az);
          }
          fuseau(piece('or'), mix(racine, fin, .91), add(fin, [0, .016, 0]), .012, .009, 4, a);
        }
      });

      // Frondes roussies arquées, rachis noirs et pennes alternées en volume.
      const fougeres = [[-.96, .24, -.3], [.24, -.50, .6], [.42, .16, 2.3], [-.30, -.38, 3.2], [.70, .52, 4.2]];
      fougeres.forEach(([x, z, az], i) => {
        const r = tirage(4, i), s = .82 + .28 * r(), a = az + .3 * r();
        const d = [Math.cos(a), 0, Math.sin(a)], cote = [-d[2], 0, d[0]];
        const p = [x, .024, z], q = add(p, add(mul(d, .18 * s), [0, .18 * s, 0]));
        const bout = add(p, add(mul(d, .39 * s), [0, .095 * s, 0]));
        const mat = piece(i % 2 ? 'brun' : 'roux');
        if (loin) { pointe(mat, p, bout, .052 * s, .004, 0); return; }
        tige(piece('suie'), p, q, .0025, a);
        tige(piece('suie'), q, bout, .0018, a);
        for (let k = 0; k < 6; k++) for (const signe of [-1, 1]) {
          const t = .18 + k * .125 + (signe > 0 ? .027 : 0);
          const base = t < .5 ? mix(p, q, t * 2) : mix(q, bout, t * 2 - 1);
          const fin = add(base, add(mul(cote, signe * (.14 * (1 - t) + .015) * s), add(mul(d, .035 * s), [0, -.017, 0])));
          pointe(mat, base, fin, .016 * s * (1 - .5 * t), .0018, k % 2 ? .22 : -.13);
        }
      });

      // Cailloux affleurants, émoussés mais asymétriques ; bas de chaque pierre à y=0.
      const pierres = [[-.85, .36], [.78, -.30], [1.13, .22], [-.35, -.65], [.35, .59], [-1.12, -.18], [.54, -.53], [-.12, .17]];
      pierres.forEach(([x, z], i) => {
        const r = tirage(5, i), rx = .075 + .09 * r(), rz = rx * (.62 + .25 * r()), h = .055 + .07 * r();
        const cx = x + .04 * (r() - .5), cz = z + .04 * (r() - .5), p = [[cx, 0, cz], [cx + .015, h, cz - .012]], f = [];
        const n = loin ? 3 : 7;
        if (loin) {
          for (let j = 0; j < n; j++) p.push([cx + rx * Math.cos(j * TAU / n), h * .38, cz + rz * Math.sin(j * TAU / n)]);
          for (let j = 0; j < n; j++) f.push([0, 2 + j, 2 + (j + 1) % n], [1, 2 + (j + 1) % n, 2 + j]);
        } else {
          for (let j = 0; j < n; j++) {
            const a = j * TAU / n, v = .85 + .15 * r();
            p.push([cx + rx * Math.cos(a) * v, h * .22, cz + rz * Math.sin(a) * v]);
            p.push([cx + rx * Math.cos(a) * .70, h * (.63 + .12 * r()), cz + rz * Math.sin(a) * .70]);
          }
          for (let j = 0; j < n; j++) {
            const a = 2 + j * 2, b = 2 + ((j + 1) % n) * 2;
            f.push([0, b, a], [a, b, b + 1], [a, b + 1, a + 1], [1, a + 1, b + 1]);
          }
        }
        maillage(piece('pierre' + i % 3), p, f);
      });
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
