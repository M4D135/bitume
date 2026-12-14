/* BITUME — jante de course originale, générée en mètres, sans ressources externes.
 * Axe z ; centre (0, 0.170, 0), sol y=0, face extérieure vers +z.
 * creer({ type: 'avant' | 'arriere', niveau: 0 | 1 }) ; défaut avant / 0.
 * Largeur hors tout 0.28 / 0.40, rayon hors tout 0.170, écrou compris.
 * Référence de lecture : ferroview-20261213/references/01-accueil.png :
 * gorge profonde, voile sombre et liseré métallique. Dessin original sans logo.
 * Les couleurs sont linéaires ; les perçages traversent réellement le voile.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2, R = 0.170;
  const ALU = [0.52, 0.55, 0.59], BRUT = [0.27, 0.29, 0.32];
  const GRAPHITE = [0.021, 0.025, 0.032], NOIR = [0.009, 0.011, 0.014];
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const radial = (r, a, z) => [r * Math.cos(a), R + r * Math.sin(a), z];

  function triangle(piece, a, b, c, na, nb, nc) {
    const normale = cross(sub(b, a), sub(c, a));
    // Un profil tourné peut finir sur son axe : une seule face du quad subsiste.
    if (dot(normale, normale) < 1e-24) return;
    if (!na) na = nb = nc = unit(normale);
    if (dot(normale, add(add(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    piece.tri.push([a, b, c, na, nb, nc]);
  }
  function quad(piece, a, b, c, d, na, nb, nc, nd) {
    triangle(piece, a, b, c, na, nb, nc);
    triangle(piece, a, c, d, na, nc, nd);
  }

  // Profil fermé (rayon, z), parcouru extérieur -> face +z -> intérieur.
  // Normales lissées autour de l'axe et des congés, arêtes franches conservées.
  function tourner(profil, segments, choix, repere, facettes) {
    const O = repere ? repere.o : [0, R, 0];
    const U = repere ? repere.u : [1, 0, 0];
    const V = repere ? repere.v : [0, 1, 0];
    const W = repere ? repere.w : [0, 0, 1];
    const position = (r, z, a) => add(O, add(mul(U, r * Math.cos(a)), add(mul(V, r * Math.sin(a)), mul(W, z))));
    const normale = (n, a) => unit(add(mul(U, n[0] * Math.cos(a)), add(mul(V, n[0] * Math.sin(a)), mul(W, n[1]))));
    const directions = profil.map((p, j) => {
      const q = profil[(j + 1) % profil.length];
      const l = Math.hypot(q[1] - p[1], q[0] - p[0]);
      return [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    });
    const lisser = (a, b) => {
      if (a[0] * b[0] + a[1] * b[1] < 0.25) return b;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    for (let j = 0; j < profil.length; j++) {
      const k = (j + 1) % profil.length, p = profil[j], q = profil[k];
      const n0 = lisser(directions[(j + profil.length - 1) % profil.length], directions[j]);
      const n1 = lisser(directions[k], directions[j]);
      const piece = typeof choix === 'function' ? choix(j) : choix;
      for (let i = 0; i < segments; i++) {
        const a = TAU * i / segments, b = TAU * (i + 1) / segments;
        const aa = facettes ? (a + b) / 2 : a, bb = facettes ? aa : b;
        quad(piece, position(p[0], p[1], a), position(p[0], p[1], b), position(q[0], q[1], b), position(q[0], q[1], a),
          normale(n0, aa), normale(n0, bb), normale(n1, bb), normale(n1, aa));
      }
    }
  }

  function surfaceLissee(piece, points, faces) {
    const normales = points.map(() => [0, 0, 0]);
    for (const f of faces) {
      const n = cross(sub(points[f[1]], points[f[0]]), sub(points[f[2]], points[f[0]]));
      for (const i of f) normales[i] = add(normales[i], n);
    }
    const n = normales.map(unit);
    for (const f of faces) triangle(piece, ...f.map(i => points[i]), ...f.map(i => n[i]));
  }

  function rayon(piece, angle, z, simple) {
    const sections = simple ? [[0.035, 0.0052, 0], [0.151, 0.0074, 0.0265]] :
      [[0.035, 0.0052, 0], [0.050, 0.0038, -0.001], [0.090, 0.0032, 0.008],
        [0.125, 0.0039, 0.019], [0.143, 0.0057, 0.025], [0.151, 0.0074, 0.0265]];
    const points = [], faces = [], cote = simple ? 4 : 8;
    for (const [r, w, dz] of sections) {
      const t = (r - 0.035) / 0.116, a = angle + 0.035 * Math.sin(Math.PI * t);
      const epaisseur = 0.009 + 0.002 * (1 - t), b = simple ? 0 : 0.0012;
      const contour = simple ? [[-w, 0], [w, 0], [w, -epaisseur], [-w, -epaisseur]] :
        [[-w + b, 0], [w - b, 0], [w, -b], [w, -epaisseur + b], [w - b, -epaisseur], [-w + b, -epaisseur], [-w, -epaisseur + b], [-w, -b]];
      for (const [u, v] of contour) points.push([r * Math.cos(a) - u * Math.sin(a), R + r * Math.sin(a) + u * Math.cos(a), z + dz + v]);
    }
    for (let j = 0; j < sections.length - 1; j++) for (let k = 0; k < cote; k++) {
      const a = j * cote + k, b = (j + 1) * cote + k;
      const c = (j + 1) * cote + (k + 1) % cote, d = j * cote + (k + 1) % cote;
      faces.push([a, b, c], [a, c, d]);
    }
    surfaceLissee(piece, points, faces);
    for (let k = 1; k < cote - 1; k++) {
      triangle(piece, points[0], points[k], points[k + 1]);
      const s = (sections.length - 1) * cote;
      triangle(piece, points[s], points[s + k + 1], points[s + k]);
    }
  }

  // Six secteurs annulaire troués. Les bords radiaux sont partagés, sans paroi
  // entre secteurs ; chaque trou a son propre fût intérieur et son chanfrein.
  function moyeu(piece, coupe, z, simple) {
    const ri = 0.0148, ro = 0.0415, rh = 0.0298, trou = 0.0042;
    const m = simple ? 1 : 4, arriere = z - 0.012;
    const avantN = [0, 0, 1], arriereN = [0, 0, -1];
    for (let s = 0; s < 6; s++) {
      const a = TAU * s / 6, limite = [], centre = radial(rh, a, 0);
      for (let j = 0; j <= m; j++) limite.push(radial(ro, a - Math.PI / 6 + Math.PI * j / (3 * m), 0));
      for (let j = m; j >= 0; j--) limite.push(radial(ri, a - Math.PI / 6 + Math.PI * j / (3 * m), 0));
      const axes = limite.map(p => unit([p[0] - centre[0], p[1] - centre[1], 0]));
      const bouche = axes.map(n => add(centre, mul(n, simple ? trou : trou + 0.0009)));
      const fute = axes.map(n => add(centre, mul(n, trou)));
      const zz = (p, h) => [p[0], p[1], h];
      const biseau = simple ? 0 : 0.0012;
      const face = limite.map((p, j) => j <= m ? [p[0] * (ro - biseau) / ro, R + (p[1] - R) * (ro - biseau) / ro, z] : zz(p, z));
      for (let j = 0; j < limite.length; j++) {
        const k = (j + 1) % limite.length;
        quad(piece, zz(bouche[j], z), face[j], face[k], zz(bouche[k], z), avantN, avantN, avantN, avantN);
        quad(piece, zz(fute[k], arriere), zz(limite[k], arriere), zz(limite[j], arriere), zz(fute[j], arriere), arriereN, arriereN, arriereN, arriereN);
        const nj = mul(axes[j], -1), nk = mul(axes[k], -1), ent = simple ? z : z - 0.001;
        quad(coupe, zz(fute[j], arriere), zz(fute[j], ent), zz(fute[k], ent), zz(fute[k], arriere), nj, nj, nk, nk);
        if (!simple) {
          const bj = unit(add(nj, avantN)), bk = unit(add(nk, avantN));
          quad(coupe, zz(fute[j], ent), zz(bouche[j], z), zz(bouche[k], z), zz(fute[k], ent), bj, bj, bk, bk);
        }
        // Seulement les arcs des deux cercles, jamais les coutures de secteurs.
        if (j < m || (j > m && j < 2 * m + 1)) {
          const signe = j < m ? 1 : -1;
          const n0 = mul(unit([limite[j][0], limite[j][1] - R, 0]), signe);
          const n1 = mul(unit([limite[k][0], limite[k][1] - R, 0]), signe);
          const bord = z - (j < m ? biseau : 0);
          quad(piece, zz(limite[j], arriere), zz(limite[k], arriere), zz(limite[k], bord), zz(limite[j], bord), n0, n1, n1, n0);
          if (j < m && !simple) {
            const b0 = unit(add(n0, avantN)), b1 = unit(add(n1, avantN));
            quad(piece, zz(limite[j], bord), zz(limite[k], bord), face[k], face[j], b0, b1, b1, b0);
          }
        }
      }
    }
  }

  function boite(piece, centre, u, v, w, tailles) {
    const p = [];
    for (let i = 0; i < 8; i++) p.push(add(centre, add(mul(u, (i & 1 ? 1 : -1) * tailles[0] / 2), add(mul(v, (i & 2 ? 1 : -1) * tailles[1] / 2), mul(w, (i & 4 ? 1 : -1) * tailles[2] / 2)))));
    for (const [ids, n] of [[[0, 4, 6, 2], mul(u, -1)], [[1, 3, 7, 5], u], [[0, 1, 5, 4], mul(v, -1)], [[2, 6, 7, 3], v], [[0, 2, 3, 1], mul(w, -1)], [[4, 5, 7, 6], w]]) {
      quad(piece, ...ids.map(i => p[i]), n, n, n, n);
    }
  }

  function masse(piece, angle, z, simple) {
    const centre = radial(0.148, angle, z), u = [-Math.sin(angle), Math.cos(angle), 0];
    const v = [Math.cos(angle), Math.sin(angle), 0], w = [0, 0, 1];
    if (simple) {
      boite(piece, centre, u, v, w, [0.014, 0.004, 0.010]);
      return;
    }
    // Petits poids fixés à la gorge : coins chanfreinés, dos dans le métal.
    const b = 0.00065, contour = [[-0.002 + b, -0.005], [0.002 - b, -0.005],
      [0.002, -0.005 + b], [0.002, 0.005 - b], [0.002 - b, 0.005],
      [-0.002 + b, 0.005], [-0.002, 0.005 - b], [-0.002, -0.005 + b]];
    const bouts = [-1, 1].map(s => contour.map(p => add(centre, add(mul(u, s * 0.007), add(mul(v, p[0]), mul(w, p[1]))))));
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8;
      const n = unit(add(mul(v, contour[k][1] - contour[j][1]), mul(w, contour[j][0] - contour[k][0])));
      quad(piece, bouts[0][j], bouts[1][j], bouts[1][k], bouts[0][k], n, n, n, n);
    }
    for (let s = 0; s < 2; s++) for (let j = 1; j < 7; j++) {
      const n = mul(u, s ? 1 : -1);
      triangle(piece, bouts[s][0], bouts[s][j], bouts[s][j + 1], n, n, n);
    }
  }

  function creer(options) {
    options = options || {};
    const arriere = options.type === 'arriere', simple = options.niveau === 1;
    const largeur = arriere ? 0.40 : 0.28, h = largeur / 2;
    const zVoile = h - (arriere ? 0.092 : 0.060) - 0.011;
    const pieces = [];
    const piece = (nom, mat, couleur) => {
      const p = { nom: 'poste-jante-' + nom, tri: [], mat, couleur: couleur.slice(), groupe: 'jante' };
      pieces.push(p); return p;
    };
    const levres = piece('levres-polies', 1.25, ALU);
    const barillet = piece('barillet-tourne', 1.125, BRUT);
    const gorge = piece('gorge-satinee', 17, [0.019, 0.023, 0.028]);
    const rayons = piece('voile-rayons', 17, GRAPHITE);
    const centre = piece('moyeu-perce', 17, GRAPHITE);
    const fraisage = simple ? centre : piece('alesages-chanfreines', 1.125, BRUT);
    const ecrou = piece('ecrou-central', 1.125, [0.34, 0.36, 0.39]);

    const profil = simple ? [
      [0.161, -h], [R, -h], [0.161, -h + 0.018], [0.161, h - 0.018],
      [R, h], [0.155, h], [0.149, h - 0.034], [0.149, -h]
    ] : [
      [0.165, -h], [0.169, -h + 0.0015], [R, -h + 0.004], [R, -h + 0.008],
      [0.165, -h + 0.013], [0.161, -h + 0.018], [0.161, -0.045], [0.153, -0.031],
      [0.153, 0.018], [0.161, 0.034], [0.161, h - 0.018], [0.166, h - 0.012],
      [R, h - 0.007], [R, h - 0.002], [0.168, h], [0.155, h],
      [0.151, h - 0.004], [0.150, h - 0.017], [0.149, h - 0.034], [0.149, 0.031],
      [0.146, 0.012], [0.146, -0.026], [0.154, -0.045], [0.154, -h + 0.020],
      [0.159, -h + 0.005], [0.159, -h]
    ];
    tourner(profil, simple ? 24 : 96, j => {
      if (simple ? j === 5 || j === 6 : j >= 17 && j <= 22) return gorge;
      return (simple ? j >= 3 && j <= 5 || j === 0 : j <= 4 || j >= 10 && j <= 16 || j >= 23) ? levres : barillet;
    });
    for (let i = 0; i < 16; i++) rayon(rayons, TAU * (i + 0.5) / 16, zVoile, simple);
    moyeu(centre, fraisage, zVoile + 0.0005, simple);
    tourner([[0.0148, zVoile], [0.0235, zVoile], [0.0245, zVoile + 0.002],
      [0.0245, zVoile + 0.015], [0.0205, zVoile + 0.019], [0.0105, zVoile + 0.019],
      [0.0105, zVoile]], 6, ecrou, null, true);

    const valve = piece('valve', simple ? 7.25 : 1.125, simple ? NOIR : BRUT);
    const aValve = 3 * Math.PI / 8, w = unit([-0.55 * Math.cos(aValve), -0.55 * Math.sin(aValve), 0.835]);
    const u = [-Math.sin(aValve), Math.cos(aValve), 0], v = cross(w, u);
    const repere = { o: radial(0.147, aValve, h - 0.029), u, v, w };
    tourner(simple ? [[0, 0], [0.003, 0], [0.003, 0.022], [0, 0.022]] :
      [[0, 0], [0.0038, 0], [0.0038, 0.002], [0.0022, 0.003], [0.0022, 0.018], [0, 0.018]], simple ? 4 : 12, valve, repere);
    if (!simple) {
      const capuchon = piece('valve-capuchon', 7.375, NOIR);
      tourner([[0.0021, 0.014], [0.0032, 0.014], [0.0032, 0.022], [0.0025, 0.023], [0, 0.023], [0, 0.014]], 12, capuchon, repere);
    }

    const masses = piece('masses-equilibrage', 1.125, [0.29, 0.30, 0.32]);
    for (let i = 0; i < 2; i++) {
      masse(masses, -0.42 - i * 0.106, h - 0.027, simple);
    }
    if (!simple) {
      const fixations = piece('fixations-couronne', 1.25, [0.37, 0.39, 0.42]);
      for (let i = 0; i < 24; i++) {
        const a = TAU * (i + 0.25) / 24;
        const rep = { o: radial(0.1545, a, h - 0.0065), u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1] };
        tourner([[0, -0.001], [0.0021, -0.001], [0.0016, 0.001], [0, 0.001]], 6, fixations, rep, true);
      }
    }
    return pieces;
  }
  B.poste['jante'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
