/* BITUME — volant original, en mètres, braquage nul.
   Repère local : droite, haut du volant, vers le pilote ; D × U = N.
   Caméra 05-pause : centre (840, 883.44), rayon visible ≈ 203.5 px.
   Les trous et les empreintes des vis sont de la géométrie, sans disque noir.
   Couleurs linéaires ; le grain du cuir / brossage viennent des matières FERRO.
   creer({ usure: 0..1 }) : usure géométrique, 1 par défaut ; aucune ressource externe. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI, C = [0.308, 0.513, 0];
  const longueur = Math.hypot(-0.9605, 0.2783);
  const N = [-0.9605 / longueur, 0.2783 / longueur, 0];
  const U = [N[1], -N[0], 0];
  const ajouter = (a, b) => a.map((v, i) => v + b[i]);
  const soustraire = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, s) => a.map(v => v * s);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => fois(a, 1 / Math.hypot(...a));
  const direction = p => [U[0] * p[1] + N[0] * p[2], U[1] * p[1] + N[1] * p[2], p[0]];
  const monde = p => ajouter(C, direction(p));

  // Le sens direct est déterminé par les normales sortantes, jamais par le centre
  // global : ce dernier donnerait un mauvais sens sur l'intérieur du tore / des trous.
  function triangle(tri, a, b, c, na, nb, nc) {
    const normale = croix(soustraire(b, a), soustraire(c, a));
    if (Math.hypot(...normale) < 1e-14) return;
    if (produit(normale, ajouter(ajouter(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    tri.push([a, b, c, na, nb, nc]);
  }
  function quad(tri, a, b, c, d, na, nb, nc, nd) {
    triangle(tri, a, b, c, na, nb, nc);
    triangle(tri, a, c, d, na, nc, nd);
  }
  function bande(tri, a, b, na, nb) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      quad(tri, a[i], a[j], b[j], b[i], na[i], na[j], nb[j], nb[i]);
    }
  }
  function piece(pieces, nom, tri, mat, couleur) {
    pieces.push({ nom: 'poste-volant-' + nom,
      tri: tri.map(t => [monde(t[0]), monde(t[1]), monde(t[2]), direction(t[3]), direction(t[4]), direction(t[5])]),
      mat, couleur: couleur.slice(), groupe: 'volant' });
  }

  // Surface tournée autour de N. Le profil va du dos à la face, puis à l'axe.
  // Normales par tangentes centrées : les bagues et le bombé restent lisses.
  function tourner(profil, segments, cx = 0, cy = 0) {
    const tri = [], anneaux = [], normales = [];
    for (let k = 0; k < profil.length; k++) {
      const p = profil[k], avant = profil[Math.max(0, k - 1)], apres = profil[Math.min(profil.length - 1, k + 1)];
      const dr = apres[0] - avant[0], dw = apres[1] - avant[1];
      anneaux.push(Array.from({ length: segments }, (_, i) => {
        const a = i * TAU / segments; return [cx + p[0] * Math.cos(a), cy + p[0] * Math.sin(a), p[1]];
      }));
      normales.push(Array.from({ length: segments }, (_, i) => {
        if (p[0] === 0) return [0, 0, k === 0 ? -1 : 1];
        const a = i * TAU / segments; return unitaire([dw * Math.cos(a), dw * Math.sin(a), -dr]);
      }));
      if (k) bande(tri, anneaux[k - 1], anneaux[k], normales[k - 1], normales[k]);
    }
    return tri;
  }

  // Petite fibre fermée, quatre côtés : sous-pixel dans la caméra de référence.
  function fil(tri, a, b, rayon) {
    const axe = unitaire(soustraire(b, a));
    const i = unitaire(croix(axe, Math.abs(axe[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const j = croix(axe, i), normales = [], ra = [], rb = [];
    for (let k = 0; k < 4; k++) {
      const t = TAU * k / 4, n = ajouter(fois(i, Math.cos(t)), fois(j, Math.sin(t)));
      normales.push(n); ra.push(ajouter(a, fois(n, rayon))); rb.push(ajouter(b, fois(n, rayon)));
    }
    bande(tri, ra, rb, normales, normales);
    for (let k = 1; k < 3; k++) {
      const dos = fois(axe, -1);
      triangle(tri, ra[0], ra[k], ra[k + 1], dos, dos, dos);
      triangle(tri, rb[0], rb[k], rb[k + 1], axe, axe, axe);
    }
  }

  // Plaque biseautée, avec trou réellement traversant. La projection radiale
  // depuis le trou conserve les coins du contour et ne bouche jamais son centre.
  function branche(contour, trou) {
    // Petits rayons d'usinage : la jonction au moyeu ne forme pas une pointe.
    contour = contour.flatMap((p, i, points) => {
      const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const coupe = Math.min(0.0008, la * 0.2, lb * 0.2);
      const avant = p.map((v, k) => v + (a[k] - v) * coupe / la);
      const apres = p.map((v, k) => v + (b[k] - v) * coupe / lb);
      return [avant, p.map((v, k) => (avant[k] + 2 * v + apres[k]) / 4), apres];
    });
    const tri = [], angles = [];
    for (let i = 0; i < 24; i++) angles.push(i * TAU / 24);
    for (const p of contour) angles.push((Math.atan2(p[1] - trou[1], p[0] - trou[0]) + TAU) % TAU);
    angles.sort((a, b) => a - b);
    const aa = angles.filter((a, i) => !i || a - angles[i - 1] > 1e-8);
    const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
    const exterieur = aa.map(a => {
      const d = [Math.cos(a), Math.sin(a)]; let distance = Infinity;
      for (let i = 0; i < contour.length; i++) {
        const p = contour[i], q = contour[(i + 1) % contour.length];
        const e = [q[0] - p[0], q[1] - p[1]], h = [p[0] - trou[0], p[1] - trou[1]];
        const den = cross2(d, e);
        if (Math.abs(den) < 1e-12) continue;
        const t = cross2(h, e) / den, s = cross2(h, d) / den;
        if (t > 0 && s >= -1e-8 && s <= 1 + 1e-8) distance = Math.min(distance, t);
      }
      return [trou[0] + d[0] * distance, trou[1] + d[1] * distance];
    });
    const normalesBord = exterieur.map((p, i) => {
      const a = exterieur[(i + exterieur.length - 1) % exterieur.length], b = exterieur[(i + 1) % exterieur.length];
      const avant = unitaire([p[1] - a[1], a[0] - p[0], 0]);
      const apres = unitaire([b[1] - p[1], p[0] - b[0], 0]);
      return unitaire(ajouter(avant, apres));
    });
    const fixe = z => aa.map(() => [0, 0, z]);
    const cercle = (r, w) => aa.map(a => [trou[0] + r * Math.cos(a), trou[1] + r * Math.sin(a), w]);
    const bord = (retrait, w) => exterieur.map((p, i) => {
      const q = exterieur[(i + 1) % exterieur.length];
      const normaleFace = unitaire([q[1] - p[1], p[0] - q[0], 0]);
      const decalage = retrait / produit(normalesBord[i], normaleFace);
      return [p[0] - decalage * normalesBord[i][0], p[1] - decalage * normalesBord[i][1], w];
    });
    const dedans = aa.map(a => [-Math.cos(a), -Math.sin(a), 0]);
    const pente = (ns, z) => ns.map(n => unitaire([n[0], n[1], z]));
    const face = bord(0.00055, 0), dos = bord(0.00055, -0.0035);
    const hautTrou = cercle(0.00675, 0), basTrou = cercle(0.00675, -0.0035);
    bande(tri, hautTrou, face, fixe(1), fixe(1));
    bande(tri, basTrou, dos, fixe(-1), fixe(-1));
    const b1 = bord(0, -0.00055), b2 = bord(0, -0.00295);
    bande(tri, face, b1, pente(normalesBord, 1), normalesBord);
    bande(tri, b1, b2, normalesBord, normalesBord);
    bande(tri, b2, dos, normalesBord, pente(normalesBord, -1));
    const t1 = cercle(0.00625, -0.0005), t2 = cercle(0.00625, -0.0030);
    bande(tri, hautTrou, t1, pente(dedans, 1), dedans);
    bande(tri, t1, t2, dedans, dedans);
    bande(tri, t2, basTrou, dedans, pente(dedans, -1));
    return tri;
  }

  function vis(cx, cy) {
    const tri = [], compte = 24, anneaux = [], normales = [];
    // Ouverture hexagonale, chanfrein, paroi, fond de l'empreinte. Aucun couvercle.
    const profil = [[0.0019, 0.0018], [0.0020, 0.00225], [0.0017, 0.00265], [0.0010, 0.00265], [0.0009, 0.0023], [0.0009, 0.00205]];
    for (let k = 0; k < profil.length; k++) {
      const [r, w] = profil[k], points = [], ns = [];
      for (let i = 0; i < compte; i++) {
        const a = i * TAU / compte, secteur = ((a + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6;
        const rr = k >= 3 ? r * Math.cos(Math.PI / 6) / Math.cos(secteur) : r;
        points.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a), w]);
        ns.push(k < 2 ? unitaire([Math.cos(a), Math.sin(a), 1]) : k < 4 ? [0, 0, 1] : unitaire([-Math.cos(a), -Math.sin(a), k === 4 ? 1 : 0]));
      }
      anneaux.push(points); normales.push(ns);
      if (k) bande(tri, anneaux[k - 1], points, normales[k - 1], ns);
    }
    const fond = anneaux[anneaux.length - 1], n = [0, 0, 1];
    for (let i = 0; i < compte; i++) triangle(tri, [cx, cy, 0.00205], fond[i], fond[(i + 1) % compte], n, n, n);
    return tri;
  }

  function creer(options = {}) {
    const usure = options.usure === undefined ? 1 : options.usure;
    if (!Number.isFinite(usure) || usure < 0 || usure > 1) throw new RangeError('volant : usure entre 0 et 1');
    const pieces = [], cuir = [0.017, 0.014, 0.011], metal = [0.34, 0.32, 0.285];
    const surface = (a, b) => {
      const prise = Math.pow(Math.abs(Math.cos(a)), 8), face = Math.max(0, Math.sin(b));
      const r = 0.0149 - 0.00024 * usure * prise * Math.pow(face, 4);
      const rayon = 0.126 + r * Math.cos(b);
      // Méplat doux aux prises ; aucune variation aléatoire ni facette ajoutée.
      const w = r * Math.sin(b) - 0.00065 * usure * prise * Math.pow(face, 8);
      return [rayon * Math.cos(a), rayon * Math.sin(a), w];
    };
    const normale = (a, b) => {
      const e = 0.00001;
      return unitaire(croix(soustraire(surface(a + e, b), surface(a - e, b)), soustraire(surface(a, b + e), surface(a, b - e))));
    };
    const jante = [], tours = 160, cotes = 20;
    for (let i = 0; i < tours; i++) for (let j = 0; j < cotes; j++) {
      const a = i * TAU / tours, b = j * TAU / cotes, aa = (i + 1) * TAU / tours, bb = (j + 1) * TAU / cotes;
      quad(jante, surface(a, b), surface(aa, b), surface(aa, bb), surface(a, bb), normale(a, b), normale(aa, b), normale(aa, bb), normale(a, bb));
    }
    piece(pieces, 'jante', jante, 28.125, cuir);
    const couture = [];
    const pointFil = (a, b) => ajouter(surface(a, b), fois(normale(a, b), 0.00014));
    for (let i = 0; i < 96; i++) {
      const a = (i + 0.5) * TAU / 96;
      fil(couture, pointFil(a - 0.012, 2.40), pointFil(a + 0.012, 2.62), 0.00016);
      fil(couture, pointFil(a - 0.012, 2.62), pointFil(a + 0.012, 2.40), 0.00016);
    }
    piece(pieces, 'couture', couture, 18.25, [0.050, 0.040, 0.029]);

    const droite = [[0.016, -0.024], [0.031, -0.019], [0.111, -0.001], [0.126, 0.002], [0.126, 0.015], [0.111, 0.0215], [0.044, 0.0195], [0.018, 0.024]];
    piece(pieces, 'branche-droite', branche(droite, [0.044, 0.006]), 1.125, metal);
    piece(pieces, 'branche-gauche', branche(droite.map(p => [-p[0], p[1]]).reverse(), [-0.044, 0.006]), 1.125, metal);
    const bas = [[-0.022, -0.019], [-0.009, -0.111], [-0.006, -0.126], [0.006, -0.126], [0.009, -0.111], [0.022, -0.019]];
    piece(pieces, 'branche-bas', branche(bas, [0, -0.038]), 1.125, metal);

    piece(pieces, 'flasque', tourner([[0, -0.007], [0.0304, -0.007], [0.0312, -0.0062], [0.0312, 0.0012], [0.0305, 0.002], [0, 0.002]], 48), 1.125, [0.28, 0.26, 0.23]);
    piece(pieces, 'bouchon', tourner([[0, 0.0019], [0.0216, 0.0019], [0.0222, 0.0025], [0.0218, 0.0034], [0.017, 0.0040], [0.009, 0.0045], [0, 0.0047]], 64), 1.125, [0.32, 0.30, 0.265]);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + i * TAU / 6;
      piece(pieces, 'vis-' + (i + 1), vis(0.0263 * Math.cos(a), 0.0263 * Math.sin(a)), 1.25, [0.25, 0.235, 0.21]);
    }
    piece(pieces, 'moyeu', tourner([[0, -0.056], [0.020, -0.056], [0.026, -0.045], [0.027, -0.007], [0, -0.007]], 32), 7.375, [0.012, 0.012, 0.012]);
    piece(pieces, 'colonne', tourner([[0, -0.153], [0.012, -0.153], [0.012, -0.052], [0, -0.052]], 24), 1.125, [0.13, 0.13, 0.13]);
    return pieces;
  }

  B.poste.volant = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
