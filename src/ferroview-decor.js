/* BITUME — décor privé de présentation FerroView. Aucun objet de course.
   Les arbres reprennent les formes de botanique déjà enregistrées. Les seuls
   maillages nouveaux sont la glissière, une touffe d'herbe, un sapin de maquette
   et un limbe tombé issu du feuillu ; route, vibreurs, bas-côtés et colline sont
   des nappes, comme en course. Rien n'est maillé au chargement de ce module. */
(function (B) {
  'use strict';
  const PREFIXE = 'ferroview-decor-';
  const SEGMENTS = 160, DEBUT = -110, PAS = 1.25, DEMI_ROUTE = 4.1, CENTRE = -2.42;
  const BUDGET = Object.freeze({
    arbres: 178, prochesHigh: 12, prochesMedium: 10, feuillusLointains: 84, coniferesLointains: 8, sousBois: 64,
    objetsArbres: 378, trianglesArbres: 471114, sectionsRoute: SEGMENTS,
    poteaux: 82, touffes: 460, feuillesSol: 64, formesPrivees: 6, objets: 986,
    trianglesDecor: 114228, trianglesTotal: 585342, nappes: 6, trianglesNappes: 108904
  });
  // Début d'automne de la maquette d'Accueil : verts profonds dorés par le contre-jour, sans rouge.
  const TEINTES = Object.freeze({ or: [.34, .215, .030], orange: [.185, .135, .022], olive: [.070, .088, .018] });
  // Maquette 01 : seuls les arbres voisins du soleil sont dorés. Les autres restent vert sombre, piqués d'or.
  // Vibreur de la maquette : rouge passé et blanc sali par la gomme, jamais la peinture neuve de la course.
  const VIBREUR_USE = Object.freeze({ rouge: [.175, .034, .020], blanc: [.285, .235, .185], lisere: [.150, .128, .106], eclats: [.135, .115, .095] });
  const TEINTES_OMBRE = Object.freeze({ or: [.150, .135, .020], orange: [.062, .072, .014], olive: [.036, .058, .012] });
  let registres = null, maillages = null;

  function hasard(graine) {
    let n = graine >>> 0;
    return () => {
      n = (n + 0x6D2B79F5) >>> 0;
      let t = Math.imul(n ^ n >>> 15, 1 | n);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const unite = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // Rayon minimal > 9 m : même la glissière intérieure à 7,15 m garde un
  // ruban régulier. La voiture demeure sur le tronçon tangent en x = 0.
  function axe(x) {
    return CENTRE + (x < 0 ? -38 * (1 - Math.exp(-((x / 46) ** 2))) : 9 * (Math.sin(x * .025) - x * .025));
  }
  function section(x) {
    const pente = x < 0 ? -76 * x / (46 * 46) * Math.exp(-((x / 46) ** 2)) : .225 * (Math.cos(x * .025) - 1);
    const l = Math.hypot(1, pente);
    return { x, z: axe(x), nx: -pente / l, nz: 1 / l };
  }
  // La voiture est garée près du bord gauche : la glissière de ce côté s'écarte devant les caméras et revient au loin.
  const rail = (x, signe) => signe < 0 ? 5.9 : 13.5 - 7.2 * Math.max(0, Math.min(1, (-8 - x) / 20));
  const point = (s, distance, y) => [s.x + s.nx * distance, y, s.z + s.nz * distance];

  function triangle(liste, a, b, c, dos = false, normale) {
    const n = normale || unite(croix(moins(b, a), moins(c, a)));
    if (produit(croix(moins(b, a), moins(c, a)), n) < 0) { const t = b; b = c; c = t; }
    liste.push([a, b, c, n, n, n]);
    if (dos) { const inverse = n.map(v => -v); liste.push([a, c, b, inverse, inverse, inverse]); }
  }
  function quad(liste, a, b, c, d, dos = false, normale) {
    triangle(liste, a, b, c, dos, normale);
    triangle(liste, a, c, d, dos, normale);
  }
  function normaliser(faces) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of faces) for (const p of t.slice(0, 3)) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const p = min.map((v, k) => (v + max[k]) / 2), s = min.map((v, k) => Math.max(.001, max[k] - v));
    // Le catalogue FERRO attend le cube unité. La pose rétablit ensuite les
    // mètres ; les normales locales compensent son échelle non uniforme.
    return { p, s, faces: faces.map(t => t.map((v, j) => j < 3
      ? v.map((x, k) => Math.max(-.5, Math.min(.5, (x - p[k]) / s[k]))) : unite(v.map((x, k) => x * s[k])))) };
  }
  function limbeTombe() {
    // Huit triangles (recto/verso) du premier vrai limbe ovale, remis à plat
    // dans son propre repère. Aucun grand bouquet de feuillage écrasé au sol.
    const source = B.botanique.forme('feuillu', false, 'medium', 'feuillage', 0).slice(0, 8);
    const origine = source[0][0], avant = unite(moins(source[0][2], origine));
    const haut = unite(source[0][3]), cote = unite(croix(avant, haut));
    const repere = p => [produit(p, avant), produit(p, haut), produit(p, cote)];
    const positions = source.map(t => t.slice(0, 3).map(p => repere(moins(p, origine))));
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const t of positions) for (const p of t) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
    const taille = Math.max(max[0] - min[0], max[2] - min[2]);
    return positions.map((t, i) => t.map(p => [
      (p[0] - (min[0] + max[0]) / 2) / taille,
      (p[1] - min[1]) / taille,
      (p[2] - (min[2] + max[2]) / 2) / taille
    ]).concat(source[i].slice(3, 6).map(n => unite(repere(n)))));
  }
  function sapin() {
    // Arbre de maquette pour l'île : quatre jupes dentelées et un tronc, pied en y = 0, hauteur 1.
    const faces = [], cotes = 7;
    for (const [bas, haut, rayon] of [[.10, .46, .30], [.28, .64, .245], [.47, .82, .18], [.66, 1, .11]]) for (let i = 0; i < cotes; i++) {
      const a0 = (i + bas * 3) / cotes * Math.PI * 2, a1 = (i + 1 + bas * 3) / cotes * Math.PI * 2, m = (a0 + a1) / 2;
      const p = (a, q, y) => [Math.cos(a) * rayon * q, y, Math.sin(a) * rayon * q], pointe = [0, haut, 0], creux = p(m, .62, bas + .05);
      triangle(faces, p(a0, 1, bas), creux, pointe, true); triangle(faces, creux, p(a1, 1, bas), pointe, true);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, b = a + Math.PI / 2, p = (t, y) => [Math.cos(t) * .035, y, Math.sin(t) * .035];
      quad(faces, p(a, 0), p(b, 0), p(b, .2), p(a, .2));
    }
    return faces;
  }
  function arbreIle() {
    // Feuillu de maquette : un fût et vingt-huit bouquets de feuilles épars, dont les normales partent du cœur du houppier.
    const r = hasard(0xA4B2E), faces = [], coeur = [0, .62, 0];
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4, b = a + Math.PI * .4, p = (t, y, q) => [Math.cos(t) * q, y, Math.sin(t) * q];
      quad(faces, p(a, 0, .026), p(b, 0, .026), p(b, .5, .014), p(a, .5, .014));
    }
    for (let i = 0; i < 28; i++) {
      const y = (i + .5) / 28, a = i * 2.39996 + r() * .5, large = .30 * Math.sin(Math.PI * Math.min(1, .16 + y * .86)) ** .7, e = large * (.45 + .50 * r());
      const c = [Math.cos(a) * e, .30 + y * .64, Math.sin(a) * e], t = .075 + r() * .045;
      for (let j = 0; j < 16; j++) {
        const q = () => c.map(v => v + (r() - .5) * 2 * t), tri = [q(), q(), q()], n = unite(moins(tri[0].map((v, k) => (v + tri[1][k] + tri[2][k]) / 3), coeur));
        n[1] += .35; const haut = unite(n);
        const brut = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0])), envers = produit(brut, haut) < 0;
        if (Math.hypot(...brut) < 1e-6) continue;
        // Entre le plan de la feuille et le rayon du houppier : une masse ronde, où chaque feuille se distingue encore.
        const plan = unite(brut).map(v => envers ? -v : v), normale = unite(plan.map((v, k) => v * .75 + haut[k]));
        faces.push([...(envers ? [tri[0], tri[2], tri[1]] : tri), normale, normale, normale]);
      }
    }
    return faces;
  }
  function rocher() {
    // Bloc calcaire à facettes franches, posé sur y = 0, large de 1.
    const r = hasard(0x20C5), faces = [], anneaux = [[-.05, .46], [.20, .50], [.42, .36], [.56, .14]], n = 7;
    const points = anneaux.map(([y, q], i) => Array.from({ length: n }, (_, j) => {
      const a = (j + i * .5) / n * Math.PI * 2, k = q * (.78 + r() * .44); return [Math.cos(a) * k, y + (r() - .5) * .09, Math.sin(a) * k * .8];
    }));
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n;
      triangle(faces, points[i][j], points[i + 1][j], points[i][k]); triangle(faces, points[i][k], points[i + 1][j], points[i + 1][k]); }
    for (let j = 0; j < n; j++) triangle(faces, points[3][j], [0, .60, 0], points[3][(j + 1) % n]);
    return faces;
  }
  function touffe() {
    // Vingt-deux brins courbes, effilés, à double face : l'herbe haute du premier plan des maquettes.
    const r = hasard(0x6A55), faces = [];
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, e = Math.sqrt(r()) * .5, x = Math.cos(a) * e, z = Math.sin(a) * e, cap = r() * Math.PI * 2;
      const h = .55 + r() * .45, penche = .12 + r() * .42, large = .020 + r() * .016, dx = Math.cos(cap), dz = Math.sin(cap);
      const p = (t, c) => [x + dx * penche * t * t - dz * c * large * (1 - t * .92), h * t * (1 - .18 * t * penche), z + dz * penche * t * t + dx * c * large * (1 - t * .92)];
      for (const [t0, t1] of [[0, .40], [.40, .75]]) quad(faces, p(t0, -1), p(t0, 1), p(t1, 1), p(t1, -1), true);
      triangle(faces, p(.75, -1), p(.75, 1), p(1, 0), true);
    }
    return faces;
  }
  // Branches d'érable du premier plan (src/poste/branche.js) : trois sujets, quatre matières chacun.
  let rameaux = null;
  function facesBranches() {
    rameaux = []; const faces = {};
    if (!B.poste?.branche) return faces;
    [[3, 2.7], [8, 3.2], [21, 2.3]].forEach(([graine, longueur], k) => {
      rameaux.push(B.poste.branche.creer({ graine, niveau: 0, longueur }).filter(p => p.tri.length).map((p, j) => {
        const nom = 'branche-' + k + '-' + j; faces[nom] = p.tri; return { nom, mat: p.mat, couleur: p.couleur };
      }));
    });
    return faces;
  }
  // Pose à l'image (repère 1672×941) : [abscisse, ordonnée de l'attache, distance, sujet, taille, cap en plus]. Elles partent
  // vers la gauche et retombent dans le haut du cadre, comme sur les maquettes Accueil et Conditions.
  const POSES_BRANCHES = {
    accueil: { oeil: [5.50711, .72017, 2.07289], cap: -1.30062185, poses: [[1800, 70, 5.8, 0, .85, -.45], [1800, 215, 6.6, 1, .72, -.35], [1395, -100, 6.9, 0, .9, -.1]] },
    conditions: { oeil: [7.72, 1.02, 2.906], cap: -1.4665, poses: [[1770, 95, 5.6, 1, .9, .1], [1780, 235, 7.0, 0, 1, -.2], [1640, 60, 7.6, 2, 1, .3]] }
  };
  function branches(ecran, saison = 'automne') {
    const plan = POSES_BRANCHES[ecran], sortie = [];
    if (!plan || !rameaux?.length || saison === 'hiver') return sortie;
    const av = [Math.sin(plan.cap), -Math.cos(plan.cap)], dr = [Math.cos(plan.cap), Math.sin(plan.cap)], horizon = 470.5 - (ecran === 'conditions' ? 1492 * .030 : 0);
    for (const [px, py, d, sujet, taille, tourne] of plan.poses) {
      const u = (px - 836) / 1492, o = [plan.oeil[0] + d * (av[0] + u * dr[0]), plan.oeil[1] + d * (horizon - py) / 1492, plan.oeil[2] + d * (av[1] + u * dr[1])];
      const cap = -Math.atan2(-dr[1], -dr[0]) + tourne, co = Math.cos(cap), si = Math.sin(cap);
      for (const p of rameaux[sujet]) {
        const m = maillages[p.nom], q = m.p.map(v => v * taille), bois = p.mat < 27;
        const couleur = bois ? p.couleur : saison === 'automne' ? p.couleur.map((v, k) => v * [1.35, 1.10, .80][k]) : [.075, .125, .026].map(v => v * (.6 + p.couleur[0] * 2));
        sortie.push({ shape: PREFIXE + p.nom, p: [o[0] + q[0] * co + q[2] * si, o[1] + q[1], o[2] - q[0] * si + q[2] * co], s: m.s.map(v => v * taille), r: [0, cap, 0],
          color: couleur, mat: p.mat, outdoor: true, surface: 'object' });
      }
    }
    return sortie;
  }
  function construireMaillages() {
    const glissiere = [];
    const sections = Array.from({ length: SEGMENTS + 1 }, (_, i) => section(DEBUT + i * PAS));
    // Profil réel de tôle ondulée : ses quatre pans accrochent le soleil sans
    // emission. Deux faces, car les deux côtés du virage se voient à l'écran.
    const profilRail = [[0, .40], [-.06, .46], [.05, .54], [-.06, .62], [0, .68], [0, .74], [-.06, .80], [.05, .88], [-.06, .96], [0, 1.02]];
    for (let i = 0; i < SEGMENTS; i++) {
      const a = sections[i], b = sections[i + 1];
      for (const signe of [-1, 1]) {
        for (let j = 0; j < profilRail.length - 1; j++) {
          const [d0, h0] = profilRail[j], [d1, h1] = profilRail[j + 1];
          const ra = rail(a.x, signe), rb = rail(b.x, signe);
          quad(glissiere, point(a, signe * (ra + d0), h0), point(a, signe * (ra + d1), h1),
            point(b, signe * (rb + d1), h1), point(b, signe * (rb + d0), h0), true);
        }
      }
    }
    if (B.poste) pieces = construirePieces();
    if (pieces) glissiere.length = 0;
    return Object.fromEntries(Object.entries({ ...(pieces ? pieces.faces : { glissiere }), ...facesBranches(), feuille: limbeTombe(), touffe: touffe(), sapin: sapin(), 'arbre-ile': arbreIle(), rocher: rocher() })
      .map(([nom, faces]) => [nom, normaliser(faces)]));
  }
  // Pièces des maquettes (src/poste) : glissière à trois lames, vibreur usé sur béton, tapis d'herbe et feuilles mortes.
  // Une forme par matière et par tronçon ; proche des caméras, le détail entier, ailleurs la version moyenne.
  const VIBREUR = [-76, -16, 14, 34], GLISSIERE = [-108, -46, 10, 88];
  let pieces = null;
  function construirePieces() {
    const P = B.poste;
    if (!P.glissiere || !P.vibreur || !P.herbe) return null;
    const faces = {}, poses = [];
    const suite = (x0, x1, pas, f) => Array.from({ length: Math.round((x1 - x0) / pas) + 1 }, (_, i) => f(x0 + i * pas));
    const ranger = (nom, liste, mats) => {
      const groupes = new Map();
      for (const p of liste) { const cle = p.mat + '|' + p.couleur; if (!groupes.has(cle)) groupes.set(cle, []); groupes.get(cle).push(p); }
      let n = 0;
      for (const g of groupes.values()) {
        const tri = g.flatMap(p => p.tri); if (!tri.length) continue;
        const cle = nom + '-' + n++; faces[cle] = tri; poses.push({ nom: cle, mat: g[0].mat, couleur: mats ? mats(g[0]) : g[0].couleur });
      }
    };
    for (const signe of [-1, 1]) for (let k = 0; k < 3; k++) {
      const niveau = k === 1 ? 0 : 1, cote = signe < 0 ? 'g' : 'd';
      ranger('rail-' + cote + k, P.glissiere.creer({ points: suite(GLISSIERE[k], GLISSIERE[k + 1], 2, x => point(section(x), signe * rail(x, signe), -.07)), cote: signe, niveau, graine: 7 + k }), p => p.couleur.map(v => v * .34));
      ranger('vibreur-' + cote + k, P.vibreur.creer({ points: suite(VIBREUR[k], VIBREUR[k + 1], 1, x => point(section(x), signe * (DEMI_ROUTE - .005), .002)), cote: signe, niveau, graine: 3 + k, pas: .58, largeur: .56, lisere: .07 }), p => VIBREUR_USE[p.nom.split('-').pop()] || p.couleur);
    }
    for (const niveau of [0, 1]) {
      ranger('gazon-' + niveau, P.herbe.creer({ type: 'gazon', niveau, graine: 5 }));
      faces['feuilles-' + niveau] = P.herbe.creer({ type: 'feuilles', niveau, graine: 9 }).flatMap(p => p.tri);
    }
    return { faces, poses };
  }
  function enregistrer(renderer) {
    if (!renderer || typeof renderer.forme !== 'function') throw new TypeError('Registre FERRO absent');
    if (registres?.has(renderer)) return false;
    if (!B.botanique?.forme) throw new TypeError('Botanique absente du décor FerroView');
    if (!maillages) maillages = construireMaillages();
    for (const [nom, forme] of Object.entries(maillages)) renderer.forme(PREFIXE + nom, forme.faces);
    if (!registres) registres = new WeakSet();
    registres.add(renderer);
    return true;
  }

  function poserPieces(objet, nappe) {
    for (const q of pieces.poses) if (!/^gazon/.test(q.nom)) nappe(q.nom, q.couleur, q.mat);
    // Carreaux de gazon de 1,5 m sur la bande qui sépare le vibreur du talus, puis des feuilles au pied du vibreur.
    const r = hasard(0x9A50), oeil = [5.507, 2.073];
    const ecart = (x, z) => { let d = Infinity; for (let t = -24; t <= 12; t += .5) { const s = section(x + t * .5); d = Math.min(d, Math.hypot(x - s.x, z - s.z)); } return d; };
    for (let i = -26; i < 10; i++) for (let j = -34; j < 12; j++) {
      const x = (i + .5) * 1.5, z = (j + .5) * 1.5, d = ecart(x, z);
      if (d < DEMI_ROUTE + 1.30 || d > 12.4) continue;
      const loin = Math.hypot(x - oeil[0], z - oeil[1]) > 15;
      if (loin && d > 9.5) continue;
      for (const q of pieces.poses) if (q.nom.startsWith('gazon-' + (loin ? 1 : 0))) {
        const m = maillages[q.nom], f = .80 + .40 * bruit(x * .7, z * .7);
        const o = objet(PREFIXE + q.nom, [m.p[0] + x, m.p[1] - .034, m.p[2] + z], m.s.slice(), q.couleur.map(v => v * f), q.mat); o.herbeFerroview = o.color;
      }
    }
    for (let i = 0; i < 90; i++) {
      const s = section(-26 + r() * 38), signe = i % 3 ? 1 : -1, k = i < 46 ? 0 : 1, f = .55 + r() * .6, cap = r() * Math.PI * 2, e = .8 + r() * .5;
      const d = DEMI_ROUTE + (r() < .30 ? -.8 + r() * 1.5 : .85 + (r() ** 1.5) * 3), p = point(s, signe * d, d < DEMI_ROUTE ? .004 : d < DEMI_ROUTE + 1 ? .045 : .02);
      const m = maillages['feuilles-' + k], c = Math.cos(cap), n = Math.sin(cap);
      const o = objet(PREFIXE + 'feuilles-' + k, [p[0] + (m.p[0] * c + m.p[2] * n) * e, p[1] + m.p[1] * e, p[2] + (m.p[2] * c - m.p[0] * n) * e], m.s.map(v => v * e), [.28 * f, .125 * f, .024 * f], 27.25, [0, cap, 0]);
      o.herbeFerroview = o.color;
    }
  }
  function construire() {
    if (!B.botanique?.modeles) throw new TypeError('Botanique absente du décor FerroView');
    if (!maillages) throw new TypeError('Enregistrer le décor FerroView avant de construire ses instances');
    const objets = [], r = hasard(0xFE22013);
    const objet = (shape, p, s, color, mat = 18, rotation = [0, 0, 0]) => {
      const o = { shape, p, s, r: rotation, color, mat, outdoor: true, surface: 'object' };
      objets.push(o); return o;
    };
    const nappe = (nom, couleur, mat) => objet(PREFIXE + nom, maillages[nom].p.slice(), maillages[nom].s.slice(), couleur, mat);
    objet('box', [-18, -.23, -38], [290, .30, 290], [.042, .050, .030], 25);
    if (pieces) poserPieces(objet, nappe);
    else {
      nappe('glissiere', [.27, .285, .29], 0);
      for (let i = 0; i <= SEGMENTS; i += 4) {
        const s = section(DEBUT + i * PAS), cap = Math.atan2(-s.nx, s.nz);
        for (const signe of [-1, 1]) objet('box', point(s, signe * (rail(s.x, signe) + .05), .46), [.09, 1.10, .12], [.18, .19, .19], 0, [0, -cap, 0]);
      }
    }

    // Sous-bois : des houppiers bas et larges ferment le pied de la forêt, comme sur les maquettes. Ils gardent la trouée du
    // soleil et la route libres, et ne portent que leur version lointaine.
    // Plantations réparties dans le champ commun des caméras. Le premier
    // rideau porte des limbes individuels ; aucun LOD automatique n'ajoute
    // les 92 modèles proches du fond. Les houppiers étroits se chevauchent.
    const avant = [-.9637, -.2669], droite = [.2669, -.9637];
    function planter(distance, lateral, hauteur, diametre, qualite, loin, essence, index, ombre, dore) {
      let x = 5.507 + avant[0] * distance + droite[0] * lateral;
      let z = 2.073 + avant[1] * distance + droite[1] * lateral;
      let plusProche = null, ecart = Infinity;
      for (let j = 0; j <= SEGMENTS; j++) {
        const s = section(DEBUT + j * PAS), d = Math.hypot(x - s.x, z - s.z);
        if (d < ecart) { ecart = d; plusProche = s; }
      }
      const signe = (x - plusProche.x) * plusProche.nx + (z - plusProche.z) * plusProche.nz < 0 ? -1 : 1;
      const marge = (signe < 0 ? 6.5 : 7.4) + diametre * .10;
      if (ecart < marge) {
        x = plusProche.x + plusProche.nx * marge * signe;
        z = plusProche.z + plusProche.nz * marge * signe;
      }
      const nuance = .86 + .24 * r(), conifere = essence === 'conifere';
      const couleur = (conifere ? [.070, .062, .026] : [.092, .127, .043]).map(v => v * nuance);
      const pose = { p: [x, hauteur / 2 - .075, z], s: [diametre, hauteur, diametre * (.86 + .12 * r())],
        r: [(r() - .5) * .035, r() * Math.PI * 2, (r() - .5) * .025], outdoor: true, surface: 'object' };
      const px = 836 + 1492 * lateral / distance, masque = distance > 33 && px > 720 && px < 1345;
      // Chênes, hêtres et érables modélisés pour ces maquettes : troncs droits, houppiers en nuages de feuilles.
      const noble = conifere || hauteur < 8 ? null : B.lisiereRoute?.pieces(['chene', 'erable', 'hetre'][index % 3], index, !loin && qualite === 'high' ? 0 : 1);
      if (noble) {
        const k = hauteur / 15.5, cap = r() * Math.PI * 2, clair = dore ? (distance > 50 ? .62 : 2.5) : .42 + ombre * 1.5, teintes = dore ? TEINTES : TEINTES_OMBRE;
        for (const f of noble) {
          const o = { shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
            color: f.bois ? [.060 * nuance, .046 * nuance, .034 * nuance] : (teintes[f.shape.split('-').pop()] || f.couleur).map(v => v * nuance * clair) };
          if (masque) o.horsVallee = true;
          if (!f.bois) { o.pigmentFerroview = o.color; o.pigmentVallee = (TEINTES[f.shape.split('-').pop()] || f.couleur).map((v, k) => v * nuance * [1.55, 1.10, .70][k]); }
          objets.push(o);
        }
        return;
      }
      const m = B.botanique.modeles(essence, qualite, pose, {
        variante: index % 3, couleur, ecorce: [.100 * nuance, .084 * nuance, .060 * nuance]
      });
      for (const o of m[loin ? 'loin' : 'proche']) {
        if (masque) o.horsVallee = true;
        if (o.mat === 27 && !conifere) { o.ombreFerroview = ombre; if (dore) o.doreFerroview = true; }
        objets.push(o);
      }
    }
    // Premier plan de la maquette d'Accueil : [abscisse à l'image (largeur 1672), profondeur en mètres]. Quatre grands arbres
    // encadrent le soleil à droite ; les autres ferment la gauche par des troncs rapprochés.
    const proches = [[1505, 19], [1648, 16.5], [1400, 29], [1790, 15], [-120, 24], [60, 27], [215, 24.5], [400, 29], [545, 26], [690, 31], [835, 34], [985, 38]];
    proches.forEach(([px, d], i) => planter(d, d * (px - 836) / 1492, 13 + r() * 4, 5.6 + r() * 1.8, 'high', false, 'feuillu', i, i < 4 ? .62 : .10, i < 4));
    const moyens = [[130, 37], [310, 41], [480, 39], [620, 44], [770, 46], [905, 50], [1085, 52], [1180, 58], [1705, 41], [1490, 46]];
    moyens.forEach(([px, d], i) => planter(d, d * (px - 836) / 1492, 16 + r() * 4.5, 6.2 + r() * 1.6, 'medium', false, 'feuillu', i + 12, i < 5 ? .10 : .24, i > 5));
    for (let i = 0; i < 84; i++) {
      const rangee = i < 44 ? 0 : 1, j = rangee ? i - 44 : i, d = (rangee ? 78 : 56) + r() * (rangee ? 26 : 18);
      // Trouée de ciel de la maquette : entre 1 225 et 1 375 pixels, aucun houppier lointain ne monte jusqu'au ciel.
      const angle = j % 6 === 0 ? .40 + r() * .40 : -.72 + ((j * .61803398875) % 1) * .98;
      planter(d, d * angle, (rangee ? 19 : 16) + r() * 6, 6.2 + r() * 2.4, 'high', true, 'feuillu', i + 20, angle < -.12 ? .10 : rangee ? .26 : .30, angle > .12);
    }
    for (let i = 0; i < 8; i++) {
      const d = 92 + r() * 14, angle = .255 + i * .016;
      planter(d, d * angle, 9 + r() * 4, 4.5 + r() * 1.5, 'high', true, 'conifere', i + 104, 1);
    }
    for (let i = 0; i < BUDGET.sousBois; i++) {
      const d = (i % 2 ? 25 : 44) + r() * 18, angle = -.80 + ((i * .61803398875) % 1) * 1.6;
      planter(d, d * angle, 3.2 + r() * 2.6, 4.6 + r() * 2.6, 'medium', true, 'feuillu', i + 200, angle < 0 ? .08 : .18);
    }
    // Herbe du premier plan, des deux côtés de la route, serrée près des caméras et plus lâche au loin.
    for (let i = 0; i < BUDGET.touffes; i++) {
      const s = section(i < 330 ? -7 + r() * 13 : -34 + r() * 30), gauche = i < 330 || i % 2;
      const p = point(s, (gauche ? 1 : -1) * (DEMI_ROUTE + .56 + (r() ** 1.6) * (gauche ? 4.2 : 2.2)), -.06), h = .13 + r() * .17, l = .24 + r() * .20;
      const f = .65 + r() * .6, sec = r();
      const c = maillages.touffe, cap = r() * Math.PI * 2, co = Math.cos(cap), si = Math.sin(cap), q = [c.p[0] * l, c.p[1] * h, c.p[2] * l];
      const brins = objet(PREFIXE + 'touffe', [p[0] + q[0] * co + q[2] * si, p[1] + q[1], p[2] - q[0] * si + q[2] * co], [c.s[0] * l, c.s[1] * h, c.s[2] * l],
        sec > .78 ? [.20 * f, .145 * f, .045 * f] : [.072 * f, .098 * f, .020 * f], 27, [0, cap, 0]);
      brins.herbeFerroview = brins.color;
    }
    for (let i = 0; i < BUDGET.feuillesSol; i++) {
      const s = section(-35 + r() * 51), signe = i % 2 ? -1 : 1;
      const distance = signe * (i < 44 ? 3.3 + r() * 1.6 : .45 + r() * 3.0);
      const taille = .05 + r() * .06, p = point(s, distance, .004);
      const f = .62 + r() * .40, angle = r() * Math.PI * 2, forme = maillages.feuille;
      const c = Math.cos(angle), si = Math.sin(angle), centre = forme.p.map(v => v * taille);
      const position = [p[0] + centre[0] * c + centre[2] * si, p[1] + centre[1], p[2] - centre[0] * si + centre[2] * c];
      objet(PREFIXE + 'feuille', position, forme.s.map(v => v * taille), [.29 * f, .13 * f, .026 * f], 27, [0, angle, 0]);
    }
    return objets;
  }

  // Versant boisé de Conditions : une centaine d'arbres légers, des bords de la route à la crête, que la brume étage.
  function foretVallee() {
    const r = hasard(0xC0171E), sortie = [];
    const poser = (px, d, hauteur, base, dore, i, niveau = 2) => {
      const u = (px - 836) / 1492, x = 7.72 + d * (-.99457 + .1041 * u), z = 2.906 + d * (-.1041 - .99457 * u);
      const pieces = B.lisiereRoute?.pieces(['chene', 'erable', 'hetre'][i % 3], i, niveau); if (!pieces) return;
      const k = hauteur / 15.5, cap = r() * Math.PI * 2, nuance = (.75 + .5 * r()) * (dore ? 1.55 : .70);
      for (const f of pieces) {
        const o = { shape: f.shape, p: [x, base, z], s: [k * 1.12, k, k * 1.12], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
          color: f.bois ? [.050, .038, .030] : (TEINTES[f.shape.split('-').pop()] || f.couleur).map((v, c) => v * nuance * [1.25, .86, .60][c]) };
        // Pigment d'automne gardé tel quel ; les autres saisons partent du vert de la feuille.
        if (!f.bois) { o.pigmentFerroview = o.color; o.color = [.052, .088, .020].map((v, c) => v * nuance * (f.shape.endsWith('olive') ? .75 : f.shape.endsWith('-or') ? [1.5, 1.25, 1.1][c] : 1)); }
        sortie.push(o);
      }
    };
    // Rideaux de bord de route : la hauteur à l'image descend des deux bords vers la trouée du soleil.
    for (let i = 0; i < 74; i++) {
      const t = (i * .61803398875) % 1, px = 880 + 850 * t, d = 48 + 44 * r(), creux = Math.exp(-(((px - 1440) / 150) ** 2));
      const sommet = 235 + 125 * creux + 45 * r() - 70 * lisser(1560, 1690, px), hauteur = Math.max(5, 1.02 + d * (425 - sommet) / 1492);
      poser(px, d, hauteur, -.2, r() > .45 * (1 + creux), i);
    }
    // Crête : des houppiers serrés posés sur le haut du versant.
    for (let i = 0; i < 58; i++) {
      const px = 890 + 820 * (i + .5 * r()) / 58, d = 121 + 5 * r(), base = 10.2 + 4.2 * bruit((px - 836) / 1492 * 3.1, 9.4) - 3.4 * Math.exp(-(((px - 1500) / 90) ** 2));
      poser(px, d, 3.6 + 2.4 * r(), base - 2.4 - 1.6 * r(), false, i + 80);
    }
    // Taillis : des houppiers sans tronc ferment le pied des rideaux ; deux grands sujets tiennent le bord droit.
    for (let i = 0; i < 46; i++) {
      const px = 890 + 800 * ((i * .61803398875 + .31) % 1), d = 40 + 34 * r();
      if (px > 1180 && px < 1600 && d < 56) continue;
      const h = 6.5 + 3 * r(); poser(px, d, h, -.42 * h, r() > .5, i + 140);
    }
    poser(1652, 19, 15.5, -.2, true, 1, 1); poser(1588, 27, 16.5, -.2, true, 2, 1); poser(1760, 25, 15, -.2, true, 3, 1);
    return sortie;
  }

  // À appliquer après saisons.teinte, uniquement sur les objets de ce décor. En automne, chaque sujet reçoit son propre
  // mélange de vert olive, d'or et de brun : le pigment commun donnait une forêt d'une seule couleur.
  const OLIVE = [.062, .070, .016], OR = [.270, .150, .030], BRUN = [.150, .072, .020];
  function teinte(objet, couleur, saison) {
    const facteur = objet.ombreFerroview;
    if (objet.herbeFerroview) return saison === 'automne' || saison === 'hiver' ? objet.herbeFerroview : couleur;
    if (saison === 'automne' && objet.pigmentFerroview) return objet.pigmentFerroview;
    if (saison !== 'automne' || !facteur) return couleur;
    if (facteur < .15) return OLIVE.map((v, k) => (v + BRUN[k] * .25 * Math.abs(Math.sin(objet.p[2] * 3.1))) * .34);
    if (objet.doreFerroview) return OR.map((v, k) => v * (.55 + facteur) * (.8 + .2 * Math.sin(objet.p[0] * 9 + k * .2)));
    const h = Math.sin(objet.p[0] * 12.9898 + objet.p[2] * 78.233) * 43758.5453, u = h - Math.floor(h);
    const cible = u < .52 ? OLIVE : u < .84 ? OR : BRUN, autre = u < .30 ? OR : OLIVE;
    return cible.map((v, k) => (v * .74 + autre[k] * .26) * (.13 + facteur * 2.2));
  }
  // Forêt de l'île : semis sur les facettes réellement affichées, dégagé autour de la chaussée. Renvoie aussi les arêtes du
  // pourtour, pour le liseré doré du plateau.
  function boiser(sol, points, largeur) {
    const r = hasard(0x15A9D), arbres = [], aires = [], aretes = new Map(); let total = 0;
    const cle = p => p.map(v => Math.round(v / largeur * 4000)).join(',');
    for (let i = 0; i + 17 < sol.length; i += 18) {
      const t = [0, 6, 12].map(j => [sol[i + j], sol[i + j + 1], sol[i + j + 2]]);
      const aire = Math.abs(croix(moins(t[1], t[0]), moins(t[2], t[0]))[1]) / 2;
      if (!(aire > 0)) continue;
      total += aire; aires.push([total, t]);
      for (let j = 0; j < 3; j++) {
        const a = t[j], b = t[(j + 1) % 3], k = [cle(a), cle(b)].sort().join('|');
        if (aretes.has(k)) aretes.set(k, null); else aretes.set(k, [a, b]);
      }
    }
    const libre = largeur * .042, rochers = [];
    for (let essai = 0; essai < 6400 && arbres.length < 760 && aires.length; essai++) {
      const x = r() * total; let bas = 0, haut = aires.length - 1;
      while (bas < haut) { const m = bas + haut >> 1; if (aires[m][0] < x) bas = m + 1; else haut = m; }
      const t = aires[bas][1], u = Math.sqrt(r()), v = r();
      const p = t[0].map((q, k) => q * (1 - u) + t[1][k] * u * (1 - v) + t[2][k] * u * v);
      let proche = Infinity;
      for (const q of points) { const d = Math.hypot(p[0] - q[0], p[2] - q[2]); if (d < proche) proche = d; }
      if (proche >= libre * .86 && proche < libre * 2.1 && rochers.length < 150 && bruit(p[0] / largeur * 7 + 31, p[2] / largeur * 7 - 12) > .70) {
        const g = largeur * (.010 + r() * .020), f = .75 + r() * .5;
        rochers.push({ p: [p[0], p[1] - g * .10, p[2]], s: [g, g * (.7 + r() * .6), g], cap: r() * Math.PI * 2, color: [.150, .122, .088].map(c => c * f) });
        continue;
      }
      if (proche < libre || bruit(p[0] / largeur * 9 + 4, p[2] / largeur * 9) < .43) continue;
      const h = largeur * (.029 + r() * .021), ton = r(), f = .7 + r() * .6;
      const pigment = ton < .62 ? [.078, .076, .024] : ton < .88 ? [.150, .118, .032] : [.260, .160, .038];
      arbres.push({ p, s: [h * (.95 + r() * .35), h, h * (.95 + r() * .35)], color: pigment.map(c => c * f), conifere: essai % 5 === 0 });
    }
    const pourtour = [...aretes.values()].filter(Boolean);
    return { arbres, rochers, pourtour, plateau: plateau(pourtour, cle) };
  }
  // Contour du plateau de métal des maquettes : le bord réel de l'île, remis bout à bout, lissé puis élargi.
  function plateau(pourtour, cle, total = 112) {
    const suite = new Map(); let boucle = [];
    for (const [a, b] of pourtour) for (const [p, q] of [[a, b], [b, a]]) { const k = cle(p); if (!suite.has(k)) suite.set(k, []); suite.get(k).push(q); }
    const vus = new Set();
    for (const [a] of pourtour) {
      if (vus.has(cle(a))) continue;
      const chaine = []; let p = a;
      while (p && !vus.has(cle(p))) { vus.add(cle(p)); chaine.push(p); p = suite.get(cle(p)).find(q => !vus.has(cle(q))); }
      if (chaine.length > boucle.length) boucle = chaine;
    }
    if (boucle.length < 3) return [];
    const cumul = [0];
    for (let i = 0; i < boucle.length; i++) { const a = boucle[i], b = boucle[(i + 1) % boucle.length]; cumul.push(cumul[i] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
    let anneau = []; const perimetre = cumul[boucle.length];
    for (let i = 0, j = 0; i < total; i++) {
      const s = i / total * perimetre;
      while (cumul[j + 1] < s) j++;
      const a = boucle[j], b = boucle[(j + 1) % boucle.length], t = (s - cumul[j]) / ((cumul[j + 1] - cumul[j]) || 1);
      anneau.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]);
    }
    for (let passe = 0; passe < 14; passe++) anneau = anneau.map((p, i) => { const a = anneau[(i + total - 1) % total], b = anneau[(i + 1) % total]; return [0, 1].map(k => p[k] * .5 + (a[k] + b[k]) * .25); });
    const centre = [0, 1].map(k => anneau.reduce((s, p) => s + p[k], 0) / total);
    return anneau.map(p => p.map((v, k) => centre[k] + (v - centre[k]) * 1.045));
  }
  // Nappes du sol : même format et mêmes matières que la route de course (asphalte cuit 21.125, terre 25.125), donc le même
  // grain. Les taches de soleil filtré par les feuilles sont portées par le pigment, étirées dans l'axe du soleil.
  function bruit(x, z) {
    const h = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  }
  const lisser = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // vallee : écran Conditions, où la maquette ouvre le ciel au-dessus d'un versant bas.
  // Conditions : la maquette recule le vibreur gauche d'un mètre pour laisser la chaussée remplir le premier plan.
  const ELARGI = 1.0;
  const elargir = (p, d) => { if (d > 0) p[2] += ELARGI * Math.min(1, d / 3.9); return p; };
  function elargirObjets(objets, vallee) {
    for (const o of objets) {
      if (o.gaucheFerroview === undefined) {
        const s = section(o.p[0]), d = (o.p[0] - s.x) * s.nx + (o.p[2] - s.z) * s.nz;
        o.gaucheFerroview = /-(rail|vibreur)-d\d/.test(o.shape) || !/-(rail|vibreur)-g\d/.test(o.shape) && o.shape !== 'box' && d > 3.0 ? o.p.slice() : null;
      }
      // Les houppiers bas du sous-bois d'Accueil formeraient des masses noires au bord droit de Conditions.
      if (o.masqueVallee === undefined) {
        const dx = o.p[0] - 7.72, dz = o.p[2] - 2.906, loin = -.99457 * dx - .1041 * dz;
        o.masqueVallee = /^arbre-feuillu/.test(o.shape) && loin > 4 && loin < 60 && (.1041 * dx - .99457 * dz) / loin > .06;
      }
      if (o.gaucheFerroview) o.p = vallee ? [o.gaucheFerroview[0], o.gaucheFerroview[1], o.gaucheFerroview[2] + ELARGI] : o.gaucheFerroview.slice();
    }
  }
  // mouillee : la chaussée perd ses taches de soleil et fonce, pour que les reflets du moteur y dessinent le ciel.
  function nappes(vallee = false, mouillee = false, dore = true) {
    const lot = () => ({ s: [], i: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
    const sommet = (n, p, mat, c) => {
      n.s.push(p[0], p[1], p[2], 0, 1, 0, 0, 0, 0, mat, c[0], c[1], c[2]);
      for (let k = 0; k < 3; k++) { n.min[k] = Math.min(n.min[k], p[k]); n.max[k] = Math.max(n.max[k], p[k]); }
    };
    const finir = n => ({ sommets: new Float32Array(n.s), indices: new Uint32Array(n.i), centre: n.min.map((v, k) => (v + n.max[k]) / 2),
      rayon: Math.hypot(...n.max.map((v, k) => v - n.min[k])) / 2 });
    // Axe du soleil au sol (voir LUMIERE de ferroview-scene.js) et axe perpendiculaire.
    const sx = -.7557, sz = -.6549;
    const tache = (x, z) => {
      const le = x * sx + z * sz, tr = -x * sz + z * sx;
      const gros = bruit(le * .55 + 3.7, tr * 1.3 - 1.3), fin = bruit(le * 1.9 - 9.1, tr * 4.2 + 4.4);
      return lisser(.60, .76, gros * .52 + fin * .48);
    };
    const bande = (distances, y, mat, couleur, pas = .32) => {
      const n = lot();
      const debut = -110, fin = 60, rangs = Math.round((fin - debut) / pas);
      const l = distances.length;
      for (let i = 0; i <= rangs; i++) { const s0 = section(debut + i * pas);
        for (const d of distances) { const p = point(s0, d, typeof y === 'function' ? y(d) : y), c = couleur(p, d); if (vallee) elargir(p, d); sommet(n, p, mat, c); } }
      for (let i = 0; i < rangs; i++) for (let j = 0; j < l - 1; j++) { const a = i * l + j, b = a + 1, c = a + l, d = c + 1; n.i.push(a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const suite = (a, b, nombre) => Array.from({ length: nombre + 1 }, (_, i) => a + (b - a) * i / nombre);
    const route = bande([...suite(-3.88, 3.88, 40), -DEMI_ROUTE, -4.09, -4.08, -3.96, 3.96, 4.08, 4.09, DEMI_ROUTE].sort((a, b) => a - b), 0, 21.125, (p, d) => {
      const t = mouillee ? 0 : tache(p[0], p[2]), use = .93 + .14 * bruit(p[0] * .4, p[2] * .4), gomme = 1 - .16 * Math.exp(-((Math.abs(d) - 1.1) ** 2) / .5);
      if (Math.abs(d) > 3.95 && Math.abs(d) < 4.085) return [.33, .285, .23].map(v => v * (.72 + .28 * bruit(p[0] * 2.3, p[2] * 2.3)));
      return (mouillee ? [.066, .062, .064] : [.060, .056, .058]).map((v, k) => (v + t * [.440, .290, .180][k]) * use * gomme);
    });
    const bord = signe => bande(suite(signe * (DEMI_ROUTE + .46), signe * 22, 34).sort((a, b) => a - b), d => -.045 - .03 * Math.min(1, (Math.abs(d) - DEMI_ROUTE) / 3), 25.125, p => {
      const t = mouillee ? 0 : tache(p[0], p[2]), feuilles = bruit(p[0] * 2.1, p[2] * 2.1);
      return [.050, .052, .016].map((v, k) => v + feuilles * [.055, .028, .006][k] + t * [.17, .115, .032][k]);
    }, .6);
    const vibreur = signe => {
      const n = lot(), pas = .46, profil = [[DEMI_ROUTE - .005, .002], [DEMI_ROUTE + .05, .026], [DEMI_ROUTE + .26, .040], [DEMI_ROUTE + .42, .034], [DEMI_ROUTE + .50, -.05]];
      for (let k = 0; k < 240; k++) {
        const x0 = -76 + k * pas, base = n.s.length / 13, peint = k % 2 ? [.33, .036, .020] : [.50, .43, .34];
        for (let e = 0; e < 2; e++) { const s0 = section(x0 + e * pas);
          for (const [d, h] of profil) { const p = point(s0, signe * d, h), use = .62 + .46 * bruit(p[0] * 5.1, p[2] * 5.1), sale = .55 + .45 * lisser(.18, .55, bruit(p[0] * 13, p[2] * 13));
            sommet(n, p, 14.25, peint.map(v => v * use * sale)); } }
        for (let j = 0; j < profil.length - 1; j++) { const a = base + j, b = a + 1, c = a + profil.length, d = c + 1; n.i.push(a, b, d, a, d, c, a, d, b, a, c, d); }
      }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Fond de la vallée : un versant boisé dans la brume ferme l'horizon. Sa crête descend dans la trouée du soleil.
    const colline = () => {
      const n = lot(), colonnes = 420, etages = 7;
      for (let i = 0; i <= colonnes; i++) {
        const angle = -1.15 + 2.3 * i / colonnes, d = 118 + 10 * bruit(angle * 5, 2.2);
        const px = 836 + 1492 * angle;
        const crete = (vallee ? 11.5 + 4.2 * bruit(angle * 3.1, 9.4) - 3.4 * Math.exp(-(((px - 1500) / 90) ** 2)) : 47 - 10.5 * lisser(1010, 1290, px)) + 1.2 * (bruit(angle * 23, 7.1) - .5) + 1.1 * (bruit(angle * 60, 3.3) - .5) + 1.5 * (bruit(angle * 150, 1.7) - .5);
        for (let j = 0; j <= etages; j++) {
          const t = j / etages, recul = d + t * 26, x = 5.507 - .9637 * recul + .2669 * recul * angle, z = 2.073 - .2669 * recul - .9637 * recul * angle;
          const f = bruit(angle * 60, t * 9), brume = vallee ? .04 + .06 * t : lisser(820, 1300, px), c = [.010, .012, .004].map((v, k) => (v + f * [.020, .012, .002][k]) * (1 - brume) + brume * ([.150, .098, .040][k] * (.50 + .55 * f + .25 * t)));
          sommet(n, [x, -1 + crete * t, z], 14.125, c);
          const q = n.s.length - 13; n.s[q + 3] = .95; n.s[q + 4] = .10; n.s[q + 5] = .28;
        }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Miroir de la chaussée trempée, calculé pour la caméra fixe de Conditions (cameraPresentation). La maquette montre un
    // bitume gris et sombre, des voiles pâles étirés vers l'observateur et quelques coulées d'or brisées en tirets.
    const bosse = (c, l, v) => Math.exp(-(((v - c) / l) ** 2));
    const miroir = () => {
      const n = lot(), px0 = 620, pas = 4, l = 293, dehors = [], lignes = [];
      for (let py = 492; py < 960;) { lignes.push(py); py += py < 530 ? 1 : py < 800 ? 2 : 3; }
      for (const py of lignes) for (let i = 0; i < l; i++) {
        const px = px0 + i * pas, u = (px - 836) / 1492, loin = 1.014 / Math.tan(Math.atan((py - 470.5) / 1492) + .030);
        const p = [7.72 + loin * (-.99457 + .1041 * u), .0018, 2.906 + loin * (-.1041 - .99457 * u)], axe = section(p[0]);
        const d = (p[0] - axe.x) * axe.nx + (p[2] - axe.z) * axe.nz;
        // Les roues et le museau, renversés, coupent le ciel ; la dérive rouge y laisse deux taches.
        const roues = Math.max(bosse(1165, 58, px) * bosse(735, 85, py), bosse(1540, 62, px) * bosse(725, 80, py));
        const rouge = bosse(1262, 30, px) * bosse(725, 55, py) * .8 + bosse(1350, 62, px) * bosse(768, 24, py);
        const voile = lisser(.30, .74, bruit(px * .013 + 1.3, py * .016 + 4.7) * .6 + bruit(px * .06 - 7.7, py * .05 + 2.1) * .4) * (1 - .85 * roues) * (1 - .55 * lisser(820, 940, py));
        const coulees = bosse(1352, 40, px) * (.35 + .65 * lisser(640, 690, py)) * (1 - .75 * lisser(800, 930, py)) + .95 * bosse(1466, 32, px) * (1 - lisser(730, 800, py))
          + .75 * bosse(996, 34, px) * (1 - lisser(700, 800, py)) + .55 * bosse(1215, 12, px) * bosse(740, 60, py) + .5 * bosse(1628, 30, px) * (1 - lisser(740, 860, py)) + .055 * (1 - roues);
        // Tirets : larges de six à quinze pixels, hauts de deux ou trois, serrés au loin.
        const q = 12 * Math.sqrt(py - 425), tiret = bruit(px * .105 + 9.2, q - 3.3) * .55 + bruit(px * .23 - 1.9, q * 1.4 + 6.4) * .45;
        const or = coulees * (lisser(.54, .84, tiret) * 1.15 + .07 * lisser(.35, .75, tiret)) * (1 - .6 * roues), grain = .80 + .40 * bruit(px * .31, py * .41);
        dehors.push(d < -4.02 || d > 4.02 + ELARGI);
        // De jour et de nuit, le ciel mouillé est gris : éclats blancs, bitume neutre.
        if (!dore) { sommet(n, p, 18.125, [1, .5, .5].map((k, c) => (.036 + .17 * voile) * grain * (1 - .6 * rouge * (c ? 1 : 0)) + 3.6 * or)); continue; }
        sommet(n, p, 18.125, [(.030 + .150 * voile) * grain + 7.0 * or + .34 * rouge * voile, (.046 + .205 * voile) * grain * (1 - .6 * rouge) + 4.6 * or * (1 - .7 * rouge), (.056 + .235 * voile) * grain * (1 - .6 * rouge) + 1.9 * or * (1 - .7 * rouge)]);
      }
      for (let r = 0; r < lignes.length - 1; r++) for (let i = 0; i < l - 1; i++) { const a = r * l + i, b = a + 1, c = a + l, d = c + 1;
        if (!(dehors[a] && dehors[b] && dehors[c] && dehors[d])) n.i.push(a, d, b, a, c, d); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Le trait blanc repasse au-dessus du miroir.
    const trait = signe => bande([3.96 * signe, 4.08 * signe].sort((a, b) => a - b), .0036, 18.125, p => [.30, .27, .25].map(v => v * (.62 + .38 * bruit(p[0] * 2.3, p[2] * 2.3))));
    return [route, bord(-1), bord(1), ...(pieces ? [] : [vibreur(-1), vibreur(1)]), colline(), ...(vallee && mouillee ? [miroir(), trait(-1), trait(1)] : [])];
  }
  // Proposition pure pour l'intégrateur : elle ne change jamais l'atmosphère
  // de la course, la pluie, le mouillé ou les conditions choisies par le joueur.
  function ambiance(moment = 'jour') {
    const soir = moment === 'crepuscule';
    return {
      sunDirection: soir ? [-.73, .045, -.68] : [-.78, .245, -.576],
      sunColor: soir ? [2.65, 1.12, .36] : [2.55, 1.64, .79],
      ambient: soir ? [.115, .135, .15] : [.15, .17, .18],
      skyTop: soir ? [.10, .13, .18] : [.085, .13, .17],
      skyBottom: soir ? [.72, .35, .15] : [.60, .46, .30],
      fog: soir ? [.23, .205, .18] : [.19, .215, .22],
      fogDensity: soir ? .0032 : .0025, wind: 0,
      outdoorZones: [{ x: 0, z: -30, w: 340, d: 340 }]
    };
  }
  B.ferroviewDecor = { construire, nappes, elargirObjets, foretVallee, branches, boiser, get sapin() { return maillages?.sapin; }, maillage: nom => maillages?.[nom], enregistrer, teinte, ambiance, BUDGET };
})(globalThis.BITUME = globalThis.BITUME || {});
