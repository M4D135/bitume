(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Abri original : mètres, sol y=0, ouverture vers -z. L'emprise de 3 x 2 m
  // comprend le débord de tôle et tout le matériel. Aucune lumière n'est cuite.
  const BLANC = [0.56, 0.52, 0.45], ROUGE = [0.36, 0.035, 0.02];
  const TOLE = [0.27, 0.27, 0.265], GOMME = [0.040, 0.036, 0.032];
  const BOIS = [0.20, 0.135, 0.075], JAUNE = [0.66, 0.43, 0.025];
  const TAU = Math.PI * 2;
  const plus = (a, b) => a.map((v, i) => v + b[i]);
  const moins = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, k) => a.map(v => v * k);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / Math.hypot(...a));

  function creer(options) {
    const loin = !!(options && options.niveau === 1), pieces = [];
    function piece(nom, mat, couleur) {
      const p = { nom: 'poste-poste-commissaire-' + nom, tri: [], mat,
        couleur: couleur.slice(), groupe: 'poste-commissaire' };
      pieces.push(p);
      return p;
    }
    function triangle(p, a, b, c, na, nb, nc) {
      const g = croix(moins(b, a), moins(c, a));
      if (!na) na = nb = nc = unite(g);
      else if (!nb) nb = nc = na;
      // L'ordre et les normales restent cohérents même pour les faces internes
      // d'un pneu, le dessous du toit et les retours du tissu.
      if (produit(g, plus(plus(na, nb), nc)) < 0) {
        const q = b; b = c; c = q;
        const n = nb; nb = nc; nc = n;
      }
      p.tri.push([a.slice(), b.slice(), c.slice(), na.slice(), nb.slice(), nc.slice()]);
    }
    function quad(p, a, b, c, d, n) {
      const normale = n || unite(croix(moins(b, a), moins(c, a)));
      triangle(p, a, b, c, normale);
      triangle(p, a, c, d, normale);
    }
    // Bois scié : chanfreins millimétriques au niveau proche, arêtes franches
    // au loin. Les normales ne traversent pas les arêtes de menuiserie.
    function poutre(p, a, b, largeur, epaisseur, biseau) {
      const axe = unite(moins(b, a));
      const u = unite(croix(Math.abs(axe[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], axe));
      const v = croix(axe, u), w = largeur / 2, h = epaisseur / 2;
      const r = loin ? 0 : Math.min(biseau || 0, w * 0.35, h * 0.35);
      const section = r ? [[-w + r, -h], [w - r, -h], [w, -h + r],
        [w, h - r], [w - r, h], [-w + r, h], [-w, h - r], [-w, -h + r]] :
        [[-w, -h], [w, -h], [w, h], [-w, h]];
      const anneau = centre => section.map(q => plus(centre, plus(fois(u, q[0]), fois(v, q[1]))));
      const A = anneau(a), C = anneau(b), n = section.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, d = [section[j][0] - section[i][0], section[j][1] - section[i][1]];
        quad(p, A[i], C[i], C[j], A[j], unite(plus(fois(u, d[1]), fois(v, -d[0]))));
      }
      for (let i = 1; i < n - 1; i++) {
        triangle(p, A[0], A[i], A[i + 1], fois(axe, -1));
        triangle(p, C[0], C[i], C[i + 1], axe);
      }
    }
    function boite(p, c, s, biseau) {
      poutre(p, [c[0] - s[0] / 2, c[1], c[2]],
        [c[0] + s[0] / 2, c[1], c[2]], s[2], s[1], biseau);
    }
    function tube(p, a, b, rayon, segments) {
      const d = unite(moins(b, a));
      const u = unite(croix(Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d));
      const v = croix(d, u);
      const point = (c, t) => plus(c, fois(plus(fois(u, Math.cos(t)), fois(v, Math.sin(t))), rayon));
      const normale = t => plus(fois(u, Math.cos(t)), fois(v, Math.sin(t)));
      for (let i = 0; i < segments; i++) {
        const t = TAU * i / segments, s = TAU * (i + 1) / segments;
        const A = point(a, t), C = point(a, s), D = point(b, t), E = point(b, s);
        const N = normale(t), M = normale(s);
        triangle(p, A, D, E, N, N, M); triangle(p, A, E, C, N, M, M);
        triangle(p, a, C, A, fois(d, -1)); triangle(p, b, D, E, d);
      }
    }
    // Surface de révolution : normales de profil partagées, trou réel pour
    // les pneus ; bouchons plans indépendants pour la bouteille d'extinction.
    function revolution(p, centre, profil, segments, ferme) {
      const N = profil.length, normales = profil.map((q, i) => {
        const avant = profil[i ? i - 1 : ferme ? N - 1 : 0];
        const apres = profil[i + 1 < N ? i + 1 : ferme ? 0 : N - 1];
        const e0 = [q[0] - avant[0], q[1] - avant[1]];
        const e1 = [apres[0] - q[0], apres[1] - q[1]];
        const l0 = Math.hypot(...e0) || 1, l1 = Math.hypot(...e1) || 1;
        const nr = e0[1] / l0 + e1[1] / l1, ny = -e0[0] / l0 - e1[0] / l1;
        const l = Math.hypot(nr, ny);
        return [nr / l, ny / l];
      });
      const point = (i, t) => [centre[0] + profil[i][0] * Math.cos(t),
        centre[1] + profil[i][1], centre[2] + profil[i][0] * Math.sin(t)];
      const normal = (i, t) => [normales[i][0] * Math.cos(t), normales[i][1], normales[i][0] * Math.sin(t)];
      for (let j = 0; j < segments; j++) {
        const t = TAU * j / segments, s = TAU * (j + 1) / segments;
        for (let i = 0; i < N - (ferme ? 0 : 1); i++) {
          const k = (i + 1) % N;
          triangle(p, point(i, t), point(k, t), point(k, s), normal(i, t), normal(k, t), normal(k, s));
          triangle(p, point(i, t), point(k, s), point(i, s), normal(i, t), normal(k, s), normal(i, s));
        }
        if (!ferme) {
          triangle(p, [centre[0], centre[1] + profil[0][1], centre[2]], point(0, t), point(0, s), [0, -1, 0]);
          triangle(p, [centre[0], centre[1] + profil[N - 1][1], centre[2]], point(N - 1, s), point(N - 1, t), [0, 1, 0]);
        }
      }
    }

    const ossature = piece('ossature-blanche', 14.25, BLANC);
    const blanc = piece('planches-blanches', 14.25, BLANC);
    const rouge = piece('planches-rouges', 14.25, ROUGE);
    const plancher = piece('plancher-et-marche', 14.25, BOIS);
    const rail = piece('garde-corps', 14.25, BLANC);
    for (const x of [-1.17, 1.17]) for (const z of [-0.25, 0.74]) {
      const haut = 2.385 - 0.09 * z;
      boite(ossature, [x, haut / 2, z], [0.105, haut, 0.105], 0.004);
    }
    for (const z of [-0.25, 0.74]) {
      boite(ossature, [0, 2.33 - 0.09 * z, z], [2.44, 0.13, 0.10], 0.004);
    }
    if (!loin) for (const x of [-1.17, 1.17]) {
      poutre(ossature, [x, 2.365, -0.36], [x, 2.255, 0.86], 0.08, 0.10, 0.003);
      // Écharpes courtes sous la poutre : elles ne coupent pas la vue centrale.
      poutre(ossature, [x, 2.02, -0.25], [x * 0.77, 2.34, -0.25], 0.055, 0.055, 0.002);
    }
    if (loin) boite(plancher, [0, 0.14, 0.26], [2.48, 0.08, 1.16]);
    else for (let i = 0; i < 10; i++) {
      boite(plancher, [0, 0.14, -0.32 + (i + 0.5) * 0.116], [2.48, 0.08, 0.112], 0.002);
    }
    boite(plancher, [-0.44, 0.065, -0.425], [0.70, 0.13, 0.21], 0.004);

    if (loin) {
      boite(rouge, [0, 0.50, 0.758], [2.28, 0.64, 0.038]);
      boite(blanc, [0, 1.535, 0.758], [2.28, 1.43, 0.038]);
      for (const x of [-1.17, 1.17]) {
        boite(rouge, [x, 0.50, 0.245], [0.038, 0.64, 0.99]);
        boite(blanc, [x, 1.02, 0.245], [0.038, 0.40, 0.99]);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const y = 0.18 + (i + 0.5) * 0.207;
        boite(i < 3 ? rouge : blanc, [0, y, 0.758], [2.28, 0.202, 0.038], 0.002);
      }
      for (const x of [-1.17, 1.17]) for (let i = 0; i < 5; i++) {
        boite(i < 3 ? rouge : blanc, [x, 0.18 + (i + 0.5) * 0.208, 0.245],
          [0.038, 0.203, 0.99], 0.002);
      }
    }
    // Passage à gauche, garde-corps à droite : pas de panneau devant les yeux.
    boite(rail, [0.48, 1.235, -0.275], [1.40, 0.075, 0.075], 0.005);
    boite(rouge, [0.48, 0.74, -0.275], [1.40, 0.090, 0.038], 0.003);
    boite(rail, [-0.22, 0.71, -0.275], [0.065, 1.06, 0.065], 0.003);

    const tole = piece('tole-ondulee', 0.25, TOLE);
    // Dix-huit ondes, pente d'écoulement vers +z, vraie épaisseur. Le niveau
    // lointain garde l'ondulation et ferme son dessous avec une seule nappe.
    const nx = loin ? 36 : 144, nz = loin ? 1 : 2;
    const xs = Array.from({ length: nx + 1 }, (_, i) =>
      -1.5 + 3 * (loin && i > 0 && i < nx ? i - 0.25 : i) / nx);
    function toit(x, z, dessous) {
      const phase = TAU * 6 * (x + 1.5);
      const creux = loin ? 0 : -0.003 * Math.sin(Math.PI * (x + 1.5) / 3) ** 2 * (1 - z * z);
      return [x, 2.40 - 0.09 * z + 0.017 * Math.cos(phase) + creux - (dessous ? 0.012 : 0), z];
    }
    function nt(x, z, dessous) {
      const dx = -0.017 * TAU * 6 * Math.sin(TAU * 6 * (x + 1.5)) -
        (loin ? 0 : 0.003 * Math.PI / 3 * Math.sin(TAU * (x + 1.5) / 3) * (1 - z * z));
      const dz = -0.09 + (loin ? 0 : 0.006 * z * Math.sin(Math.PI * (x + 1.5) / 3) ** 2);
      return fois(unite([-dx, 1, -dz]), dessous ? -1 : 1);
    }
    for (let face = 0; face < (loin ? 1 : 2); face++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = xs[i], X = xs[i + 1], z = -1 + 2 * j / nz, Z = -1 + 2 * (j + 1) / nz;
      const a = toit(x, z, face), b = toit(X, z, face), c = toit(X, Z, face), d = toit(x, Z, face);
      triangle(tole, a, b, c, nt(x, z, face), nt(X, z, face), nt(X, Z, face));
      triangle(tole, a, c, d, nt(x, z, face), nt(X, Z, face), nt(x, Z, face));
    }
    const dessous = (x, z) => loin ? [x, 2.374 - 0.09 * z, z] : toit(x, z, true);
    if (loin) quad(tole, dessous(-1.5, -1), dessous(1.5, -1), dessous(1.5, 1), dessous(-1.5, 1), unite([0, -1, -0.09]));
    for (const z of [-1, 1]) for (let i = 0; i < nx; i++) {
      quad(tole, toit(xs[i], z), toit(xs[i + 1], z), dessous(xs[i + 1], z), dessous(xs[i], z), [0, 0, z]);
    }
    for (const x of [-1.5, 1.5]) for (let j = 0; j < nz; j++) {
      const z = -1 + 2 * j / nz, Z = -1 + 2 * (j + 1) / nz;
      quad(tole, toit(x, z), toit(x, Z), dessous(x, Z), dessous(x, z), [Math.sign(x), 0, 0]);
    }

    const pneus = piece('pneus-attaches', 7.25, GOMME);
    const profilPneu = loin ? [[0.16, 0.025], [0.30, 0], [0.30, 0.215], [0.16, 0.19]] :
      [[0.16, 0.035], [0.17, 0.015], [0.245, 0], [0.285, 0.024],
        [0.30, 0.055], [0.30, 0.075], [0.296, 0.083], [0.30, 0.092],
        [0.30, 0.127], [0.296, 0.136], [0.30, 0.145], [0.285, 0.195],
        [0.24, 0.215], [0.17, 0.20], [0.16, 0.18]];
    for (let k = 0; k < 3; k++) revolution(pneus, [-1.13, k * 0.213, -0.64], profilPneu, loin ? 8 : 28, true);

    const sangle = piece('sangles-pneus', 14.25, [0.105, 0.09, 0.055]);
    // Boucles fermées : la portée dépend du décalage sur le flanc circulaire.
    function attache(x) {
      const rayon = Math.sqrt(0.30 * 0.30 - (x + 1.13) ** 2) + 0.003;
      const avant = -0.64 - rayon, arriere = -0.64 + rayon;
      const portee = r => Math.sqrt(r * r - (x + 1.13) ** 2) + 0.003;
      const ext = loin ? [[avant, 0.003], [avant, 0.648], [arriere, 0.648], [arriere, 0.003]] :
        [[-0.64 - portee(0.245), 0.003], [-0.64 - portee(0.285), 0.027],
          [avant, 0.055], [avant, 0.571], [-0.64 - portee(0.285), 0.621],
          [-0.64 - portee(0.24), 0.645], [-0.64 + portee(0.24), 0.645],
          [-0.64 + portee(0.285), 0.621], [arriere, 0.571], [arriere, 0.055],
          [-0.64 + portee(0.285), 0.027], [-0.64 + portee(0.245), 0.003]];
      const int = ext.map(q => [q[0] + (-0.64 - q[0]) * 0.012, q[1] + (0.326 - q[1]) * 0.012]);
      const pt = (q, cote) => [x + cote * 0.018, q[1], q[0]];
      for (let i = 0; i < ext.length; i++) {
        const j = (i + 1) % ext.length;
        const dz = ext[j][0] - ext[i][0], dy = ext[j][1] - ext[i][1];
        const n = unite([0, dz, -dy]);
        quad(sangle, pt(ext[i], -1), pt(ext[j], -1), pt(ext[j], 1), pt(ext[i], 1), n);
        quad(sangle, pt(int[i], -1), pt(int[j], -1), pt(int[j], 1), pt(int[i], 1), fois(n, -1));
        for (const cote of [-1, 1]) quad(sangle, pt(ext[i], cote), pt(int[i], cote), pt(int[j], cote), pt(ext[j], cote), [cote, 0, 0]);
      }
    }
    attache(-1.13);
    if (!loin) attache(-1.25);

    const extincteur = piece('extincteur-bouteille', 14.25, ROUGE);
    const quincaillerie = piece('extincteur-poignee-et-fixations', 0.25, TOLE);
    const flexible = piece('extincteur-flexible', 7.25, GOMME);
    const profilExt = loin ? [[0.075, 0], [0.095, 0.045], [0.095, 0.43], [0.038, 0.50]] :
      [[0.068, 0], [0.085, 0.012], [0.096, 0.045], [0.096, 0.39], [0.090, 0.435], [0.070, 0.473], [0.034, 0.50]];
    revolution(extincteur, [1.065, 0.38, -0.465], profilExt, loin ? 6 : 20, false);
    boite(quincaillerie, [1.065, 0.905, -0.465], [0.055, 0.055, 0.05]);
    boite(quincaillerie, [1.10, 0.945, -0.465], [0.15, 0.018, 0.045], 0.004);
    if (loin) tube(flexible, [1.10, 0.89, -0.46], [1.19, 0.47, -0.46], 0.013, 3);
    else {
      const courbe = [[1.10, 0.89, -0.46], [1.18, 0.88, -0.47], [1.21, 0.83, -0.48],
        [1.21, 0.69, -0.48], [1.18, 0.48, -0.48]];
      for (let i = 0; i < courbe.length - 1; i++) tube(flexible, courbe[i], courbe[i + 1], 0.012, 8);
      tube(quincaillerie, [1.18, 0.48, -0.48], [1.175, 0.42, -0.48], 0.016, 8);
      // Anse de prise, distincte du levier de percussion, sans marquage.
      boite(quincaillerie, [1.055, 0.969, -0.465], [0.018, 0.05, 0.045], 0.003);
      boite(quincaillerie, [1.16, 0.969, -0.465], [0.018, 0.05, 0.045], 0.003);
      boite(quincaillerie, [1.1075, 0.992, -0.465], [0.123, 0.014, 0.045], 0.003);
    }
    for (const y of loin ? [0.68] : [0.60, 0.78]) {
      boite(quincaillerie, [1.065, y, -0.34], [0.13, 0.03, 0.11], 0.002);
    }
    const etiquette = piece('extincteur-etiquette-vierge', 14.25, BLANC);
    const pas = TAU / (loin ? 6 : 20), debut = -Math.PI / 2 - 0.53, fin = debut + 1.06;
    const angles = [debut];
    for (let i = Math.ceil(debut / pas); i * pas < fin; i++) angles.push(i * pas);
    angles.push(fin);
    for (let i = 0; i < angles.length - 1; i++) {
      const a = angles[i], b = angles[i + 1], milieu = (Math.floor((a + b) / 2 / pas) + 0.5) * pas;
      // L'étiquette épouse les facettes réelles de la bouteille, y compris au loin.
      const p = (t, y) => {
        const r = (loin ? 0.095 : 0.096) * Math.cos(pas / 2) / Math.cos(t - milieu) + 0.0004;
        return [1.065 + r * Math.cos(t), y, -0.465 + r * Math.sin(t)];
      };
      const n = t => [Math.cos(t), 0, Math.sin(t)];
      triangle(etiquette, p(a, 0.55), p(b, 0.55), p(b, 0.70), n(a), n(b), n(b));
      triangle(etiquette, p(a, 0.55), p(b, 0.70), p(a, 0.70), n(a), n(b), n(a));
    }

    const hampe = piece('drapeau-hampe', 14.25, BOIS);
    tube(hampe, [-0.99, 0.18, 0.04], [-0.80, 2.13, 0.12], 0.014, loin ? 6 : 10);
    const drapeau = piece('drapeau-jaune-plie', 14.25, JAUNE);
    const nu = loin ? 2 : 6, nv = loin ? 1 : 6;
    function tissu(u, v, dos) {
      const y = 2.06 - 0.67 * v - 0.035 * u * v;
      const x = -0.99 + (y - 0.18) * 0.19 / 1.95 + 0.012 + u * (0.13 + 0.035 * Math.sin(Math.PI * v));
      const z = 0.04 + (y - 0.18) * 0.08 / 1.95 - 0.010 +
        0.022 * (Math.sin(TAU * u + 0.35 * v) - Math.sin(0.35 * v)) + (dos ? 0.003 : 0);
      return [x, y, z];
    }
    function nf(u, v, dos) {
      const h = 0.0001, du = moins(tissu(u + h, v), tissu(u - h, v));
      const dv = moins(tissu(u, v + h), tissu(u, v - h));
      return fois(unite(croix(du, dv)), dos ? -1 : 1);
    }
    for (let cote = 0; cote < 2; cote++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u = i / nu, U = (i + 1) / nu, v = j / nv, V = (j + 1) / nv;
      triangle(drapeau, tissu(u, v, cote), tissu(U, v, cote), tissu(U, V, cote), nf(u, v, cote), nf(U, v, cote), nf(U, V, cote));
      triangle(drapeau, tissu(u, v, cote), tissu(U, V, cote), tissu(u, V, cote), nf(u, v, cote), nf(U, V, cote), nf(u, V, cote));
    }
    for (const v of [0, 1]) for (let i = 0; i < nu; i++) {
      const u = i / nu, U = (i + 1) / nu;
      quad(drapeau, tissu(u, v), tissu(U, v), tissu(U, v, true), tissu(u, v, true), [0, v ? -1 : 1, 0]);
    }
    for (const u of [0, 1]) for (let j = 0; j < nv; j++) {
      const v = j / nv, V = (j + 1) / nv;
      quad(drapeau, tissu(u, v), tissu(u, V), tissu(u, V, true), tissu(u, v, true), [u ? 1 : -1, 0, 0]);
    }

    if (!loin) {
      const usure = piece('bois-eclats-et-fibres', 14.25, BOIS);
      const ombre = piece('bois-fentes', 14.25, [0.075, 0.047, 0.028]);
      const clous = piece('clous-et-vis', 0.25, [0.19, 0.18, 0.16]);
      // Éclats étroits non périodiques, relief de 0,3 à 0,9 mm : pas de motifs
      // projetés ni de grands rectangles sur la peinture.
      for (let i = 0; i < 64; i++) {
        const x = -1.02 + 2.04 * ((i * 37 % 67) / 67);
        const y = 0.23 + 1.94 * ((i * 23 % 71) / 71);
        const l = 0.018 + 0.095 * ((i * 11 % 19) / 19), h = 0.0014 + 0.0018 * (i % 3);
        const z = 0.7382 - 0.00015 * (i % 3);
        const p = i % 4 ? usure : ombre;
        quad(p, [x - l, y, z], [x, y - h, z - 0.0003], [x + l * 0.45, y + h * 0.4, z],
          [x - l * 0.60, y + h, z], [0, 0, -1]);
      }
      for (const x of [-1.191, 1.191]) for (let i = 0; i < 25; i++) {
        const z = -0.17 + 0.83 * ((i * 13 % 29) / 29), y = 0.23 + 0.92 * ((i * 7 % 27) / 27);
        const l = 0.025 + (i % 7) * 0.009, h = 0.002 + (i % 3) * 0.001;
        quad(i % 5 ? usure : ombre, [x, y - h, z - l], [x, y + h, z - l * 0.6],
          [x, y + h * 0.3, z + l], [x, y, z + l * 0.4], [Math.sign(x), 0, 0]);
      }
      for (let i = 0; i < 10; i++) for (const x of [-1.045, 1.045]) {
        const y = 0.18 + (i + 0.5) * 0.207;
        tube(clous, [x, y, 0.738], [x, y, 0.734], 0.005, 5);
      }
      for (const z of [-0.25, 0.74]) for (let i = 0; i < 9; i++) {
        const x = -1.5 + (i + 0.5) / 3, y = toit(x, z)[1];
        tube(clous, [x, y - 0.003, z], [x, y + 0.006, z], 0.006, 5);
      }
      // Deux ligatures du drapeau, une boucle visible sur la pile de pneus.
      for (const y of [1.48, 1.91]) boite(sangle, [-0.77 - (1.91 - y) * 0.10, y, 0.099], [0.13, 0.013, 0.06], 0.002);
      boite(quincaillerie, [-1.13, 0.35, -0.946], [0.052, 0.07, 0.008], 0.002);
    }
    return pieces;
  }
  B.poste['poste-commissaire'] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
