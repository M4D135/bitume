/* Trains extérieurs originaux, au repos. Mètres : x avant, y haut, z droite.
 * creer({essieu:'av'|'ar', niveau:0|1}) produit les DEUX côtés de l'essieu.
 * Défaut : avant, niveau 0. Niveau 1 conserve les ancrages et les silhouettes ;
 * les ailettes de ventilation, boulons et épaulements fins y sont fusionnés.
 * Roues de référence : AV (1.35,.345,+/-.85), largeur .34 ;
 * AR (-1.35,.41,+/-.8075), largeur .52 ; rayon de jante .205.
 * Ni roue, ni caisse, ni animation ne sont incluses. Couleurs linéaires.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = Math.PI * 2;
  const BRAS = [0.035, 0.034, 0.033];
  const ACIER = [0.36, 0.35, 0.34];
  const DISQUE = [0.22, 0.21, 0.20];
  const FORGE = [0.095, 0.092, 0.088];
  const GOMME = [0.019, 0.018, 0.017];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));

  // Sens direct contrôlé contre les normales analytiques, avant tout miroir.
  function face(t, a, b, c, na, nb, nc) {
    const f = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...f) < 1e-14) return;
    if (dot(f, add(add(na, nb), nc)) < 0) t.push([a, c, b, na, nc, nb]);
    else t.push([a, b, c, na, nb, nc]);
  }
  function quad(t, a, b, c, d, na, nb, nc, nd) {
    face(t, a, b, c, na, nb, nc);
    face(t, a, c, d, na, nc, nd);
  }

  // Tube elliptique : 26 x 11 mm pour les bras, grand axe dans le plan xz.
  // Normales de la surface paramétrique, y compris les courts raccords coniques.
  function tube(a, b, rx, ry, n, detail) {
    const t = [], axe = unit(sub(b, a)), longueur = Math.hypot(...sub(b, a));
    const u = unit(cross(Math.abs(axe[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], axe));
    const v = cross(axe, u);
    const bord = Math.min(0.018, longueur * 0.12);
    const profil = detail ? [[0, 0.79], [bord, 1], [longueur - bord, 1], [longueur, 0.79]]
      : [[0, 1], [longueur, 1]];
    const anneaux = profil.map(([s, k], j) => {
      const j0 = Math.max(0, j - 1), j1 = Math.min(profil.length - 1, j + 1);
      const pente = (profil[j1][1] - profil[j0][1]) / (profil[j1][0] - profil[j0][0]);
      return Array.from({ length: n }, (_, i) => {
        const q = TAU * i / n, co = Math.cos(q), si = Math.sin(q);
        const p = add(add(a, mul(axe, s)), add(mul(u, rx * k * co), mul(v, ry * k * si)));
        const dt = add(mul(u, -rx * k * si), mul(v, ry * k * co));
        const ds = add(axe, add(mul(u, rx * pente * co), mul(v, ry * pente * si)));
        return [p, unit(cross(dt, ds))];
      });
    });
    for (let j = 0; j < anneaux.length - 1; j++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, A = anneaux[j][i], C = anneaux[j + 1][k];
      const D = anneaux[j + 1][i], E = anneaux[j][k];
      quad(t, A[0], E[0], C[0], D[0], A[1], E[1], C[1], D[1]);
    }
    for (const [j, p, normale] of [[0, a, mul(axe, -1)], [anneaux.length - 1, b, axe]]) {
      for (let i = 0; i < n; i++) face(t, p, anneaux[j][i][0], anneaux[j][(i + 1) % n][0],
        normale, normale, normale);
    }
    return t;
  }

  function boule(c, r, detail) {
    const t = [], n = detail ? 8 : 4, etages = detail ? 4 : 2;
    const anneaux = [];
    for (let j = 1; j < etages; j++) {
      const phi = Math.PI * j / etages;
      anneaux.push(Array.from({ length: n }, (_, i) => {
        const q = TAU * i / n;
        const normal = [Math.sin(phi) * Math.cos(q), Math.cos(phi), Math.sin(phi) * Math.sin(q)];
        return [add(c, mul(normal, r)), normal];
      }));
    }
    for (let j = 0; j < anneaux.length - 1; j++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, a = anneaux[j][i], b = anneaux[j][k];
      const d = anneaux[j + 1][i], e = anneaux[j + 1][k];
      quad(t, a[0], b[0], e[0], d[0], a[1], b[1], e[1], d[1]);
    }
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, haut = anneaux[0], bas = anneaux[anneaux.length - 1];
      face(t, add(c, [0, r, 0]), haut[i][0], haut[k][0], [0, 1, 0], haut[i][1], haut[k][1]);
      face(t, add(c, [0, -r, 0]), bas[i][0], bas[k][0], [0, -1, 0], bas[i][1], bas[k][1]);
    }
    return t;
  }

  // Profil fermé (rayon, z) dans le sens direct ; chaque arête conserve
  // son raccord dur, les normales sont lissées autour de l'axe de roue.
  function tour(x, y, profil, n) {
    const t = [];
    for (let j = 0; j < profil.length; j++) {
      const [ra, za] = profil[j], [rb, zb] = profil[(j + 1) % profil.length];
      const normale = unit([zb - za, 0, ra - rb]);
      const point = (r, z, q) => [x + r * Math.cos(q), y + r * Math.sin(q), z];
      const norm = q => [normale[0] * Math.cos(q), normale[0] * Math.sin(q), normale[2]];
      for (let i = 0; i < n; i++) {
        const a = TAU * i / n, b = TAU * (i + 1) / n;
        quad(t, point(ra, za, a), point(ra, za, b), point(rb, zb, b), point(rb, zb, a),
          norm(a), norm(b), norm(b), norm(a));
      }
    }
    return t;
  }

  // Prisme convexe, caps plats, raccords longitudinaux nets (chapes, étrier).
  function prisme(poly, z0, z1) {
    const t = [], n = poly.length;
    const p = (i, z) => [poly[i][0], poly[i][1], z];
    for (let i = 1; i < n - 1; i++) {
      face(t, p(0, z0), p(i, z0), p(i + 1, z0), [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      face(t, p(0, z1), p(i, z1), p(i + 1, z1), [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    }
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, normale = unit([poly[k][1] - poly[i][1], poly[i][0] - poly[k][0], 0]);
      quad(t, p(i, z0), p(k, z0), p(k, z1), p(i, z1), normale, normale, normale, normale);
    }
    return t;
  }

  // Porte-moyeu forgé : ventre du roulement, col supérieur et pied inférieur.
  function montant(x, y, z, detail) {
    const t = [], n = detail ? 10 : 6;
    const lignes = detail ? [[-0.115, 0.020, 0.018, -0.010], [-0.072, 0.026, 0.026, -0.004],
      [0, 0.051, 0.038, 0.012], [0.063, 0.031, 0.025, -0.003], [0.110, 0.020, 0.017, -0.015]]
      : [[-0.115, 0.022, 0.020, -0.010], [0, 0.051, 0.038, 0.012], [0.110, 0.022, 0.019, -0.015]];
    const rings = lignes.map(([h, rx, rz, dz], j) => {
      const a = lignes[Math.max(0, j - 1)], b = lignes[Math.min(lignes.length - 1, j + 1)];
      const dh = b[0] - a[0], sx = (b[1] - a[1]) / dh, sz = (b[2] - a[2]) / dh;
      const sc = (b[3] - a[3]) / dh;
      return Array.from({ length: n }, (_, i) => {
        const q = TAU * i / n, co = Math.cos(q), si = Math.sin(q);
        return [[x + rx * co, y + h, z + dz + rz * si],
          unit([co / rx, -sx * co * co / rx - (sc + sz * si) * si / rz, si / rz])];
      });
    });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, a = rings[j][i], b = rings[j][k], c = rings[j + 1][k], d = rings[j + 1][i];
      quad(t, a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1]);
    }
    for (const j of [0, lignes.length - 1]) {
      const normale = [0, j === 0 ? -1 : 1, 0], c = [x, y + lignes[j][0], z + lignes[j][3]];
      for (let i = 0; i < n; i++) face(t, c, rings[j][i][0], rings[j][(i + 1) % n][0], normale, normale, normale);
    }
    return t;
  }

  function chape(c, detail) {
    const t = [], x = c[0], z = c[2];
    const poly = detail ? [[x - .018, z - .020], [x + .018, z - .020], [x + .018, z + .009],
      [x + .010, z + .019], [x - .010, z + .019], [x - .018, z + .009]]
      : [[x - .018, z - .020], [x + .018, z - .020], [x, z + .020]];
    for (const h of [-.012, .012]) {
      // Échange y/z = réflexion : échange aussi l'ordre des sommets.
      for (const f of prisme(poly, c[1] + h - .003, c[1] + h + .003)) {
        const q = f.map(v => [v[0], v[2], v[1]]);
        t.push([q[0], q[2], q[1], q[3], q[5], q[4]]);
      }
    }
    return t;
  }

  function frein(x, y, z, detail) {
    const r = .157, ri = .065, n = detail ? 32 : 10;
    const profil = detail ? [[ri, z], [r - .001, z], [r, z + .001], [r, z + .005],
      [.077, z + .005], [.077, z + .017], [r, z + .017], [r, z + .021],
      [r - .001, z + .022], [ri, z + .022]]
      : [[ri, z], [r, z], [r, z + .022], [ri, z + .022]];
    const t = tour(x, y, profil, n);
    if (detail) {
      // Deux pistes, véritable espace d'air de 12 mm et douze ailettes radiales.
      for (let i = 0; i < 12; i++) {
        const q = TAU * i / 12, dq = .022;
        const p = (r0, a) => [x + r0 * Math.cos(a), y + r0 * Math.sin(a)];
        t.push(...prisme([p(.076, q - dq), p(.155, q - dq), p(.155, q + dq), p(.076, q + dq)],
          z + .005, z + .017));
      }
    }
    return t;
  }

  function etrier(x, y, z, detail) {
    const poly = [[x - .151, y - .075], [x - .123, y - .053], [x - .121, y + .053],
      [x - .148, y + .078], [x - .174, y + .056], [x - .175, y - .051]];
    // Deux mâchoires séparées de 25 mm pour le disque de 22 mm. Le pont
    // passe au-delà de son rayon .157, tout en restant dans l'alésage de jante.
    const t = [...prisme(poly, z - .013, z - .0015),
      ...prisme(poly, z + .0235, z + .0355),
      ...prisme([[x - .176, y - .045], [x - .162, y - .045],
        [x - .162, y + .045], [x - .176, y + .045]], z - .013, z + .0355)];
    if (detail) {
      for (const dy of [-.032, .034]) {
        for (const [a, b] of [[-.016, -.0015], [.0235, .038]]) {
          t.push(...tube([x - .149, y + dy, z + a], [x - .149, y + dy, z + b],
            .018, .018, 8, false));
        }
      }
    }
    return t;
  }

  function soufflet(x, y, a, b, detail) {
    const profil = [[.016, a]];
    const pas = detail ? 10 : 2;
    for (let i = 0; i <= pas; i++) {
      const s = i / pas, r = (i % 2 ? .020 : .032) * (0.88 + 0.12 * Math.sin(Math.PI * s));
      profil.push([r, a + .005 + (b - a - .010) * s]);
    }
    profil.push([.016, b], [.014, b], [.014, a]);
    return tour(x, y, profil, detail ? 10 : 4);
  }

  function creer(options) {
    options = options || {};
    const essieu = options.essieu === undefined ? 'av' : options.essieu;
    const niveau = options.niveau === undefined ? 0 : options.niveau;
    if (essieu !== 'av' && essieu !== 'ar') throw new RangeError("essieu : 'av' ou 'ar'");
    if (niveau !== 0 && niveau !== 1) throw new RangeError('niveau : 0 ou 1');
    const detail = niveau === 0, av = essieu === 'av', pieces = [];
    function piece(nom, tri, mat, couleur) {
      for (const s of [1, -1]) {
        const copie = tri.map(f => {
          const q = f.map(p => [p[0], p[1], p[2] * s]);
          return s > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]];
        });
        pieces.push({ nom: 'poste-train-' + essieu + '-' + (s > 0 ? 'd-' : 'g-') + nom,
          tri: copie, mat, couleur: couleur.slice(), groupe: 'train' });
      }
    }

    const x = av ? 1.35 : -1.35, y = av ? .345 : .41;
    const zFrein = av ? .702 : .573, zMontant = av ? .650 : .518;
    const ancrages = av ? [[1.08, .40, .20], [1.59, .38, .20], [1.05, .17, .20], [1.60, .18, .20]]
      : [[-1.68, .46, .22], [-1.05, .44, .22], [-1.75, .20, .22], [-1.00, .22, .22]];
    const extremites = av ? [[x, .455, .635], [x, .455, .635], [x, .23, .640], [x, .23, .640]]
      : [[-1.40, .505, .500], [-1.30, .505, .500], [-1.40, .30, .510], [-1.30, .30, .510]];
    const noms = ['superieur-arriere', 'superieur-avant', 'inferieur-arriere', 'inferieur-avant'];
    const rotules = [], chapes = [], boulons = [];
    ancrages.forEach((c, i) => {
      piece('bras-' + noms[i], tube(c, extremites[i], .016, .0095, detail ? 12 : 4, detail), 7, BRAS);
      rotules.push(...boule(c, .010, detail));
      chapes.push(...chape(c, detail));
      if (detail) boulons.push(...tube(add(c, [0, -.021, 0]), add(c, [0, .021, 0]), .006, .006, 6, false));
    });
    for (const c of av ? [extremites[0], extremites[2]] : extremites) rotules.push(...boule(c, .012, detail));
    if (av) {
      const poussee = [[1.16, .40, .20], [1.35, .252, .625]];
      const direction = [[1.565, .285, .20], [1.455, .315, .642]];
      piece('poussee', tube(...poussee, .0110, .0110, detail ? 10 : 4, detail), 7, BRAS);
      piece('direction', tube(...direction, .0085, .0085, detail ? 10 : 4, detail), 7, BRAS);
      for (const c of [...poussee, ...direction]) rotules.push(...boule(c, .009, detail));
      for (const c of [poussee[0], direction[0]]) {
        chapes.push(...chape(c, detail));
        if (detail) boulons.push(...tube(add(c, [0, -.021, 0]), add(c, [0, .021, 0]), .006, .006, 6, false));
      }
      // Bielle de direction liée au porte-moyeu, entièrement avant le flanc intérieur.
      piece('levier-direction', tube([x + .014, y - .018, .656], direction[1], .012, .007,
        detail ? 8 : 4, false), 1.125, FORGE);
    } else {
      piece('demi-arbre', tube([x, y, .225], [x, y, .640], .015, .015, detail ? 10 : 4, false), 1.125, FORGE);
      const boots = [...soufflet(x, y, .265, .336, detail), ...soufflet(x, y, .461, .532, detail)];
      piece('soufflets', boots, 7, GOMME);
      if (detail) {
        const colliers = [];
        for (const z of [.266, .333, .462, .529]) colliers.push(...tour(x, y,
          [[.0155, z], [.019, z], [.019, z + .003], [.0155, z + .003]], 8));
        piece('colliers-soufflets', colliers, 1.125, ACIER);
      }
    }
    piece('rotules', rotules, 1.125, ACIER);
    piece('chapes', chapes, 7, BRAS);
    piece('porte-moyeu', montant(x, y, zMontant, detail), 1.125, FORGE);
    if (!av) {
      // Les quatre bras arrière aboutissent à deux oreilles transversales ;
      // aucune rotule ne reste suspendue à côté de la pièce forgée.
      piece('porte-moyeu-traverses', [
        ...tube(extremites[0], extremites[1], .014, .014, detail ? 6 : 4, false),
        ...tube(extremites[2], extremites[3], .014, .014, detail ? 6 : 4, false)
      ], 1.125, FORGE);
    }
    const pattes = [];
    for (const dy of [-.050, .050]) pattes.push(...tube(
      [x - .026, y + dy, zMontant + .015], [x - .145, y + dy, zFrein - .008],
      .0075, .009, detail ? 8 : 4, false));
    piece('porte-moyeu-pattes-etrier', pattes, 1.125, FORGE);
    piece('disque-ventile', frein(x, y, zFrein, detail), 1.125, DISQUE);
    piece('etrier', etrier(x, y, zFrein, detail), 1.125, [0.12, 0.115, 0.105]);
    if (detail) {
      piece('moyeu', tour(x, y, [[.025, zMontant], [.046, zMontant], [.046, zFrein - .005],
        [.068, zFrein - .005], [.068, zFrein + .003], [.039, zFrein + .003],
        [.039, zFrein + .063], [.025, zFrein + .063]], 16), 1.125, FORGE);
      for (let i = 0; i < 5; i++) {
        const q = TAU * i / 5, p = [x + .053 * Math.cos(q), y + .053 * Math.sin(q), zFrein - .008];
        boulons.push(...tube(p, add(p, [0, 0, .007]), .005, .005, 6, false));
      }
      piece('boulons', boulons, 1.125, ACIER);
    } else {
      piece('moyeu', tube([x, y, zMontant], [x, y, zFrein + .063], .043, .043, 6, false), 1.125, FORGE);
    }
    return pieces;
  }

  B.poste['train'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
