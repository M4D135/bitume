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
    poteaux: 82, touffes: 460, feuillesSol: 64, formesPrivees: 11, objets: 986,
    trianglesDecor: 114228, trianglesTotal: 585342, nappes: 6, trianglesNappes: 108904
  });
  // Début d'automne de la maquette d'Accueil : verts profonds dorés par le contre-jour, sans rouge.
  // Maquette 01 : seuls les arbres voisins du soleil sont dorés. Les autres restent vert sombre, piqués d'or.
  // Vibreur de la maquette : rouge passé et blanc sali par la gomme, jamais la peinture neuve de la course.
  const VIBREUR_USE = Object.freeze({ rouge: [.175, .034, .020], blanc: [.285, .235, .185], lisere: [.150, .128, .106], eclats: [.135, .115, .095] });
  // Accueil : le contre-jour de la maquette tire les ors vers le cuivre ; l'olive y reste brun, jamais citron.
  const TEINTES_ACCUEIL = Object.freeze({ or: [.33, .178, .020], orange: [.175, .096, .014], olive: [.058, .056, .011] });
  const TEINTES_OMBRE = Object.freeze({ or: [.150, .096, .016], orange: [.044, .050, .010], olive: [.022, .031, .007] });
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
  // Îlot de l'Accueil, relevé sur la maquette : le vibreur du premier plan part en courbe vers la gauche, derrière les
  // panneaux, et la chaussée s'ouvre jusqu'à la glissière. Repère de la caméra : [profondeur, écart vers la droite], mètres.
  // Même caméra que ferroview-scene.js : focale 1 800 pixels, œil à 0,788 m, horizon à la ligne 436,3 de la maquette.
  const OEIL_ACCUEIL = [6.262, 2.342], AVANT = [-.96618, -.25784], DROITE = [.25784, -.96618], FOCALE = 1800, HAUT_OEIL = .788, HORIZON = 436.3;
  // Les relevés faits avec l'ancienne caméra (focale 1 492, œil à 0,72 m) gardent leur place à l'image.
  const recadre = ([d, e]) => { const k = FOCALE * HAUT_OEIL / (29.3 * d + 1074.5); return [d * k, e * k * 1492 / FOCALE]; };
  const ILOT = Object.freeze({ centre: [2.04, -6.91], rayon: 6.5, debut: [[-1.6, -1.30], [-.6, -.62], [.4, -.34], [1.3, -.235], [2.26, -.224], [2.62, -.267], [3.07, -.329], [3.78, -.541], [4.79, -.991]] });
  const versMonde = ([d, e], y = 0) => [OEIL_ACCUEIL[0] + AVANT[0] * d + DROITE[0] * e, y, OEIL_ACCUEIL[1] + AVANT[1] * d + DROITE[1] * e];
  const versCamera = (x, z) => [(x - OEIL_ACCUEIL[0]) * AVANT[0] + (z - OEIL_ACCUEIL[1]) * AVANT[1], (x - OEIL_ACCUEIL[0]) * DROITE[0] + (z - OEIL_ACCUEIL[1]) * DROITE[1]];
  let rive = null;
  function riveIlot() {
    if (rive) return rive;
    const cles = ILOT.debut.concat(Array.from({ length: 28 }, (_, i) => { const a = (33 + i * 6) * Math.PI / 180; return [ILOT.centre[0] + ILOT.rayon * Math.sin(a), ILOT.centre[1] + ILOT.rayon * Math.cos(a)]; })).map(recadre);
    rive = [];
    for (let i = 0; i < cles.length - 1; i++) {
      const a = cles[Math.max(0, i - 1)], b = cles[i], c = cles[i + 1], d = cles[Math.min(cles.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / .22));
      for (let k = 0; k < n; k++) { const t = k / n; rive.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    }
    return rive;
  }
  // Caméra fixe de l'écran Conditions (cameraPresentation) : point du sol vu sous un pixel de la maquette 04.
  const VUE_CONDITIONS = Object.freeze({ oeil: [7.1934, .8791, 2.6501], cap: -1.5107, pente: -.0219, focale: 1359.5 });
  function solConditions(px, py, y = 0) {
    const { oeil, cap, pente, focale } = VUE_CONDITIONS, c = Math.cos(pente), s = Math.sin(pente), f = [Math.sin(cap), -Math.cos(cap)], u = (px - 836) / focale, v = (470.5 - py) / focale;
    const x = f[0] * (c - s * v) + Math.cos(cap) * u, z = f[1] * (c - s * v) + Math.sin(cap) * u, t = (y - oeil[1]) / (s + c * v);
    return [oeil[0] + x * t, y, oeil[2] + z * t];
  }
  const pointConditions = (px, py, d) => { const { oeil, cap, focale } = VUE_CONDITIONS, u = (px - 836) / focale; return [oeil[0] + d * (Math.sin(cap) + u * Math.cos(cap)), oeil[1] + d * (440.7 - py) / focale, oeil[2] + d * (-Math.cos(cap) + u * Math.sin(cap))]; };
  const pixelConditions = (x, y, z) => { const { oeil, cap, focale } = VUE_CONDITIONS, dx = x - oeil[0], dz = z - oeil[2], d = dx * Math.sin(cap) - dz * Math.cos(cap), e = dx * Math.cos(cap) + dz * Math.sin(cap); return [836 + focale * e / d, 440.7 - focale * (y - oeil[1]) / d, d]; };
  // Ligne brisée relevée à l'image : [abscisse, ordonnée].
  const suivre = (ligne, x) => { let i = 1; while (i < ligne.length - 1 && ligne[i][0] < x) i++; const [a, u] = ligne[i - 1], [b, v] = ligne[i]; return u + (v - u) * Math.max(0, Math.min(1, (x - a) / (b - a))); };
  const CRETE_CONDITIONS = [[880, 232], [1200, 246], [1250, 252], [1300, 259], [1350, 272], [1400, 281], [1450, 286], [1520, 284], [1560, 270], [1620, 256], [1720, 244]];
  const FUTAIE_ACCUEIL = [[-60, -70], [1120, -70], [1178, -20], [1200, 70], [1216, 190], [1232, 300], [1250, 400], [1330, 452]], VALLEE_ACCUEIL = [[1060, 150], [1200, 112], [1262, 88], [1330, 84], [1400, 96], [1500, 120], [1620, 140], [1900, 150]];
  const RIDEAU_CONDITIONS = [[880, 250], [1180, 262], [1232, 262], [1258, 290], [1282, 262], [1312, 262], [1340, 292], [1356, 326], [1378, 344], [1420, 342], [1462, 320], [1482, 318], [1508, 338], [1540, 346], [1580, 330], [1720, 320]];
  // Teintes du bitume mouillé relevées sur la maquette 04 : une maille tous les 40 × 24 pixels à partir de (940, 484), rouge, vert,
  // bleu et éclat des gouttes. Le dessin fin (gouttes, traînées, bords des reflets) est calculé par-dessus.
  const TEINTES_MOUILLE = Object.freeze([
    '714c389679513b113e23123a3e23123a3e23123a3e23123a3e23123a3e23123a130c06121f130a144826103f3b200e2f24150a1360443c2860443c2860443c2860443c2860443c2860443c28',
    '5f43321179594f153e23123a3e23123a3e23123a3e23123a3e23123a1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d60443c2860443c2860443c2860443c2860443c28',
    '654737217a5d531d342113203421132034211320342113202218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d44261432684d4310684d4310684d4310684d4310',
    '5e49410b93695634523728325237283252372832523728322218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d442614326b4d401f6b4d401f6b4d401f6b4d401f',
    '74524524b17a5d4deaa06f38eaa06f38eaa06f38281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a674c4218674c4218674c4218',
    '5a453d19835b463b80543c3380543c336342361b281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a21170f0b7955452879554528',
    '503d361185553b8587502b6238261e196342361b281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a21170f0b442c1d4d75514029',
    '4f3e34108857378b462e1f5538261e196342361b281b131e2218110f1e140c13130c06121f130a144826103f3b200e2f24150a1329190e4d4426143227180d1a21170f0b442c1d4d79513e26',
    '4f3e34108857378b432e233e482f2628754631212b1d14422e1f162460403026402e253062403146de7a3a65d077426b664537496d46304a904d2a85422c222c37271f21432e243380564121',
    '44312617744f3a486e4c3d37623e372b774436263322173b2b1d1412814f354064463a397f524144f9aa6942f9ab723eb97c6531c87b5b54e27c306e38241933291d1525754733677c533f27',
    '4431261763402c60725e593b674b4915844b41162c1f17162f2018166f442f552e20181e512b1f47d2683475df82566095675946f9995f3eee8236673522172230231c248a573f63754f3e2b',
    '3d2e27235b3c2d515e49413e6d534d2d72514b1f2f221b3f402e26387258506968433d28862d2521c5412073ae453068a3685442df83533fe7894f3e553a2e384a33284c8258464c5e42361b',
    '4237322650392e3b4b3b341c4f3f3a16614d46202f231c2756443b1d5f50502867423a238f503e62fdc07732c8775859b9755a379e614343995c41537c544255634233636f48344a5a3f321a',
    '372c2915593829794f382d2f47362e174d3f391240322d1248372f1f58423c2e5e473f218f503e62fdb76d39fa9f6642c982642fb973543db66b4a5a3e2c222d4430272054382a34422f2414',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210503c36285c433b1093665744ec864f4caf6544459f6a563cb0776230916555466045391739281e1360402f2e3e2d2411',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210503c36285c433b10b16c4e40f99a5d47a9695143543f372462493f2d7956483e6b4f432d4330261b46352c16402f2812',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210503c36288155403481554034c372494d9a654f347d5c501b58433c1243332c184c382f114a39320d48383320372a2309',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b4738321040312b4640312b4640312b466e4a392a714e41485a443d155b463f13523e361a402f28083627200b3a2c250e3127220b',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b47383210382b2603382b2603382b26033429255a5b433726513c3417422f280b3f312b05352a250b2e231f042a211c0c271e1905',
    '3829221334251c0c3e2d231644332c0f473a360c483a360b382b2603382b2603382b2603382b26033429255a302621364e3a322840312a0b3829230c3529240f2d221d042b211c07261e1905',
  ].map(l => Array.from({ length: 19 }, (_, c) => [0, 2, 4, 6].map(k => parseInt(l.slice(c * 8 + k, c * 8 + k + 2), 16)))));
  // Réponse de l'image (tons, brume, étalonnage du crépuscule) mesurée sur une mire posée au sol : [valeur affichée, pigment].
  const REPONSE = Object.freeze([
    [[0, 0], [6, .01], [15, .02], [30, .04], [50, .08], [77, .15], [115, .3], [160, .6], [206, 1.2], [232, 2.4], [255, 5]],
    [[0, .008], [2, .02], [10, .04], [24, .08], [43, .15], [74, .3], [114, .6], [162, 1.2], [205, 2.4], [255, 6]],
    [[0, .010], [9, .04], [26, .08], [46, .15], [76, .3], [113, .6], [158, 1.2], [202, 2.4], [255, 6]]]);
  const pigmentAffiche = c => c.map((v, k) => { const t = REPONSE[k]; let i = 1; while (i < t.length - 1 && t[i][0] < v) i++; const [a, x] = t[i - 1], [b, y] = t[i]; return x + (y - x) * Math.max(0, Math.min(1, (v - a) / (b - a))); });
  // Accueil, au-delà de la voiture : la chaussée part à droite, fait le tour d'un second îlot et monte vers la forêt. Tout est
  // relevé sur la maquette : [abscisse à l'image, ligne du sol] près de la caméra, [abscisse, profondeur] au loin.
  const solAccueil = d => d > 48 ? 1.38 * ((d - 48) / 46) ** 1.5 : 0;
  const auSol = ([px, py]) => { const d = FOCALE * HAUT_OEIL / (py - HORIZON); return [d, d * (px - 836) / FOCALE]; };
  const auLoin = ([px, d]) => [d, d * (px - 836) / FOCALE];
  const RIVE_DROITE = [[1640, 451], [1480, 455], [1345, 459.5], [1282, 467], [1263, 478], [1297, 491], [1345, 503], [1430, 526], [1530, 558], [1672, 575], [1860, 600], [2300, 660]].map(auSol);
  const RAIL_DROIT = [[1640, 458], [1500, 463], [1432, 471], [1403, 482], [1399, 497], [1500, 521], [1672, 556], [1900, 603], [2300, 690]].map(auSol);
  const BORDURE = [[1620, 98], [1500, 92], [1400, 86], [1300, 80], [1100, 69], [900, 50], [760, 37.6], [620, 27.4], [455, 18.7], [200, 13], [-200, 9.5]];
  const RAIL_FOND = [[1700, 105], [1600, 101], [1470, 95], [1300, 85], [1100, 74], [900, 60], [700, 50], [455, 38], [200, 30], [-200, 24]];
  // Profondeur d'une ligne du fond à une abscisse donnée.
  const profondeur = (ligne, px) => {
    for (let i = 0; i < ligne.length - 1; i++) { const a = ligne[i], b = ligne[i + 1]; if (px <= a[0] && px >= b[0]) return b[1] + (a[1] - b[1]) * (px - b[0]) / (a[0] - b[0]); }
    return px > ligne[0][0] ? ligne[0][1] : ligne[ligne.length - 1][1];
  };
  function courbe(cles, pas) {
    const sortie = [];
    for (let i = 0; i < cles.length - 1; i++) {
      const a = cles[Math.max(0, i - 1)], b = cles[i], c = cles[i + 1], d = cles[Math.min(cles.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / pas));
      for (let k = 0; k < n; k++) { const t = k / n; sortie.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    }
    sortie.push(cles[cles.length - 1]); return sortie;
  }
  let contourDroit = null;
  const riveDroite = () => contourDroit || (contourDroit = courbe(RIVE_DROITE, .5));
  // Distance signée à la rive droite, positive vers l'herbe du second îlot.
  function dansDroite(q) {
    const bord = riveDroite(); let proche = Infinity, k = 0;
    for (let i = 0; i < bord.length; i++) { const e = Math.hypot(q[0] - bord[i][0], q[1] - bord[i][1]); if (e < proche) { proche = e; k = i; } }
    const a = bord[Math.max(0, k - 1)], b = bord[Math.min(bord.length - 1, k + 1)], cote = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    return cote < 0 ? proche : -proche;
  }
  // Vrai sur le bitume de l'Accueil, à une marge près.
  function surChaussee(x, z, marge = 0) {
    const q = versCamera(x, z); if (q[0] < .5) return false;
    const px = 836 + FOCALE * q[1] / q[0];
    return q[0] < profondeur(BORDURE, px) + marge && dansIlot(x, z) < marge && dansDroite(q) < marge;
  }
  // Distance signée au bord de l'îlot, positive vers l'herbe.
  function dansIlot(x, z) {
    const q = versCamera(x, z), bord = riveIlot(); let proche = Infinity, k = 0;
    for (let i = 0; i < bord.length; i++) { const e = Math.hypot(q[0] - bord[i][0], q[1] - bord[i][1]); if (e < proche) { proche = e; k = i; } }
    const a = bord[Math.max(0, k - 1)], b = bord[Math.min(bord.length - 1, k + 1)], cote = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    return cote < 0 ? proche : -proche;
  }
  function ecartRoute(x, z) {
    let d = Infinity, s = null;
    for (let t = -60; t <= 14; t += .5) { const q = section(t), e = Math.hypot(x - q.x, z - q.z); if (e < d) { d = e; s = q; } }
    return { s, d: (x - s.x) * s.nx + (z - s.z) * s.nz };
  }
  const limiteOuverte = x => rail(x, 1) - 1.35;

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
  function pinIle(graine) {
    // Pin de la maquette : fût visible au pied, étages de plateaux d'aiguilles qui se resserrent, cime en pointe, silhouette ajourée.
    const r = hasard(0x3E71 + graine * 977), faces = [], penche = [(r() - .5) * .05, (r() - .5) * .05];
    const fut = y => [penche[0] * y * y, y, penche[1] * y * y];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) {
      const y0 = k * .46, y1 = y0 + .46, q = y => .021 * (1 - y * .82), a = i * Math.PI * .4, b = a + Math.PI * .4;
      const p = (t, y) => { const c = fut(y); return [c[0] + Math.cos(t) * q(y), y, c[2] + Math.sin(t) * q(y)]; };
      quad(faces, p(a, y0), p(b, y0), p(b, y1), p(a, y1));
    }
    const etages = 11;
    for (let e = 0; e < etages; e++) {
      const y = .25 + e / (etages - 1) * .70, t = e / (etages - 1), rayon = (.205 * (1 - t) ** .72 + .022) * (.78 + r() * .40), n = e > 8 ? 3 : e > 5 ? 4 : 5, dep = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const a = dep + i / n * Math.PI * 2 + (r() - .5) * .5, e0 = rayon * (.55 + r() * .25), axe = fut(y), c = [axe[0] + Math.cos(a) * e0, y + (r() - .5) * .035 - e0 * .10, axe[2] + Math.sin(a) * e0];
        const demi = [rayon * .46 + .018, .024 + .012 * (1 - t), rayon * .46 + .018];
        for (let j = 0; j < 20; j++) {
          const g = c.map((v, k) => v + (r() + r() - 1) * demi[k]), q = () => g.map((v, k) => v + (r() - .5) * demi[k] * 1.15), tri = [q(), q(), q()], brut = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0]));
          if (Math.hypot(...brut) < 1e-7) continue;
          const m = [0, 1, 2].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3), haut = unite([(m[0] - axe[0]) * 1.5, .06 + (m[1] - c[1]) * 1.6, (m[2] - axe[2]) * 1.5]);
          const envers = produit(brut, haut) < 0, plan = unite(brut).map(v => envers ? -v : v), douce = unite(plan.map((v, k) => v * .45 + haut[k]));
          // Le pin est deux fois plus haut que large : la normale adoucie doit rester du bon côté après la mise au cube unité.
          const normale = (plan[0] * douce[0] + plan[2] * douce[2]) * .15 + plan[1] * douce[1] > .01 ? douce : plan;
          faces.push([...(envers ? [tri[0], tri[2], tri[1]] : tri), normale, normale, normale]);
        }
      }
    }
    return faces;
  }
  function buissonIle() {
    const r = hasard(0x7B15), faces = [];
    for (let i = 0; i < 64; i++) {
      const a = r() * 6.2832, h = r(), e = .46 * Math.sqrt(1 - h * h * .8) * Math.sqrt(r()), c = [Math.cos(a) * e, h * .85, Math.sin(a) * e], q = () => c.map(v => Math.max(0, v + (r() - .5) * .30)), tri = [q(), q(), q()];
      const brut = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0])), haut = unite([c[0], .28 + c[1], c[2]]); if (Math.hypot(...brut) < 1e-6) continue;
      const envers = produit(brut, haut) < 0, normale = unite(unite(brut).map((v, k) => (envers ? -v : v) * .5 + haut[k]));
      faces.push([...(envers ? [tri[0], tri[2], tri[1]] : tri), normale, normale, normale]);
    }
    return faces;
  }
  // Affleurements de ChatGPT : deux sujets, trois matières chacun.
  let affleurements = null;
  function facesPierres() {
    affleurements = []; const faces = {};
    if (!B.poste?.rochers) return faces;
    for (const [k, type] of ['affleurement', 'falaise'].entries()) affleurements.push(B.poste.rochers.creer({ type, niveau: 0 }).filter(p => p.tri.length).map((p, j) => {
      const nom = 'pierre-' + k + '-' + j; faces[nom] = p.tri; return { nom, mat: p.mat, couleur: p.couleur, echelle: k ? .62 : 1 };
    }));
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
    accueil: { oeil: [6.262, .788, 2.342], cap: -1.310, focale: 1800, horizon: 436.3, poses: [[1800, 70, 5.8, 0, .85, -.45], [1800, 215, 6.6, 1, .72, -.35], [1395, -100, 6.9, 0, .9, -.1]] },
    conditions: { oeil: [7.1934, .8791, 2.6501], cap: -1.5107, focale: 1359.5, horizon: 440.7, poses: [[1800, 60, 6.4, 1, .8, .1], [1840, 215, 7.4, 0, .9, -.2], [1700, 20, 8.2, 2, .8, .3]] }
  };
  function branches(ecran, saison = 'automne') {
    const plan = POSES_BRANCHES[ecran], sortie = [];
    if (!plan || !rameaux?.length || saison === 'hiver') return sortie;
    const av = [Math.sin(plan.cap), -Math.cos(plan.cap)], dr = [Math.cos(plan.cap), Math.sin(plan.cap)], focale = plan.focale || 1492, horizon = plan.horizon || 470.5 - 1492 * .030;
    for (const [px, py, d, sujet, taille, tourne] of plan.poses) {
      const u = (px - 836) / focale, o = [plan.oeil[0] + d * (av[0] + u * dr[0]), plan.oeil[1] + d * (horizon - py) / focale, plan.oeil[2] + d * (av[1] + u * dr[1])];
      const cap = -Math.atan2(-dr[1], -dr[0]) + tourne, co = Math.cos(cap), si = Math.sin(cap);
      for (const p of rameaux[sujet]) {
        const m = maillages[p.nom], q = m.p.map(v => v * taille), bois = p.mat < 27;
        const couleur = bois ? p.couleur : saison === 'automne' ? p.couleur.map((v, k) => v * (ecran === 'accueil' ? [2.5, 2.2, .85] : [1.35, 1.10, .80])[k]) : [.075, .125, .026].map(v => v * (.6 + p.couleur[0] * 2));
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
    return Object.fromEntries(Object.entries({ ...(pieces ? pieces.faces : { glissiere }), ...facesBranches(), feuille: limbeTombe(), touffe: touffe(), sapin: sapin(), 'arbre-ile': arbreIle(), rocher: rocher(), 'pin-0': pinIle(0), 'pin-1': pinIle(1), 'pin-2': pinIle(2), buisson: buissonIle(), ...facesPierres() })
      .map(([nom, faces]) => [nom, normaliser(faces)]));
  }
  // Pièces des maquettes (src/poste) : glissière à trois lames, vibreur usé sur béton, tapis d'herbe et feuilles mortes.
  // Une forme par matière et par tronçon ; proche des caméras, le détail entier, ailleurs la version moyenne.
  const VIBREUR = [-76, -16, 14, 34], GLISSIERE = [-108, -46, 10, 88];
  const BOSQUETS = Object.freeze({ arbre: 'jeune-arbre-b', bouquet: 'bouquet-feuilles-or-b', fougere: 'fougere-rousse-b' });
  // [genre, abscisse à l'image, profondeur, taille, éclat]
  const PLANTS = Object.freeze([
    ['arbre', 1432, 33, .62, 1.5], ['arbre', 1476, 30, .74, 1.7], ['arbre', 1522, 27, .66, 1.4], ['arbre', 1588, 25, .60, 1.2], ['arbre', 1640, 23, .70, 1.1], ['arbre', 1700, 21, .66, 1.1],
    ['arbre', 470, 43, .50, .7], ['arbre', 548, 47, .62, .8], ['arbre', 612, 49, .48, .7], ['arbre', 706, 55, .70, .9], ['arbre', 1086, 79, .80, 1.1], ['arbre', 1150, 81, .66, 1.0], ['arbre', 1236, 86, .60, 1.0],
    ['bouquet', 1500, 15.6, .62, 1.6], ['bouquet', 1556, 14.6, .70, 1.8], ['bouquet', 1606, 13.7, .66, 1.7], ['bouquet', 1650, 12.9, .60, 1.5], ['bouquet', 1440, 25, .8, 1.4], ['bouquet', 1474, 23, .9, 1.6],
    ['fougere', 1532, 13.4, .42, 1.1], ['fougere', 1630, 12.1, .46, 1.0], ['fougere', 1322, 27.5, .55, 1.1], ['fougere', 1384, 24, .5, 1.0], ['fougere', 1712, 11.6, .5, 1.0]]);
  // Lumière au sol relevée sur la maquette : [abscisse, ligne, demi-largeur, demi-hauteur, force], puis ombre de la voiture.
  const SOLEILS = Object.freeze([[1060, 766, 78, 24, 1.25], [1000, 800, 100, 30, .55], [890, 775, 70, 16, .45], [1262, 752, 44, 11, 1.1], [1385, 750, 46, 10, .8], [1322, 802, 62, 20, 1.1], [1240, 790, 60, 14, .5], [1512, 790, 66, 18, 1.1], [1600, 820, 50, 22, .5],
    [670, 668, 84, 11, .95], [590, 690, 60, 9, .55], [560, 622, 80, 12, .8], [760, 742, 60, 7, .30], [1080, 860, 90, 30, .50], [1200, 880, 80, 30, .35], [1420, 890, 90, 26, .45], [1560, 900, 80, 24, .35], [1560, 672, 70, 22, .9], [1640, 640, 60, 16, 1.0], [1620, 725, 60, 14, .7], [930, 880, 70, 22, .25]]);
  const OMBRES = Object.freeze([[1180, 726, 430, 15, .72], [1150, 672, 330, 30, .80], [912, 700, 80, 14, .85], [1480, 688, 100, 14, .80], [735, 612, 95, 10, .75], [800, 640, 170, 15, .55], [850, 734, 190, 24, .48], [660, 636, 110, 8, .40], [700, 712, 120, 10, .35]]);
  const LIGNE_ILOT = .15, PEINTURE_ILOT = Object.freeze({ rouge: [.440, .085, .060], blanc: [.830, .700, .660], lisere: [.640, .530, .500], eclats: [.170, .135, .115] });
  // Début de la ligne reporté à une abscisse donnée.
  function depuis(ligne, s) {
    for (let i = 0; i < ligne.length - 1; i++) {
      const a = ligne[i], b = ligne[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s < l) return [[a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l], ...ligne.slice(i + 1)];
      s -= l;
    }
    return ligne;
  }
  // Point de l'îlot à l'écart e de son bord, à l'abscisse k de la rive : [profondeur, écart].
  const dansBord = (k, e) => { const bord = riveIlot(), a = bord[k], b = bord[k + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[1] - a[1]) / n * e, a[1] - (b[0] - a[0]) / n * e]; };
  const hautVibreur = e => { const t = (e - LIGNE_ILOT) / .44, l = v => v * v * (3 - 2 * v); return t <= 0 || t >= 1 ? .006 : .006 + .055 * (t < .62 ? l(t / .62) : 1 - l((t - .62) / .38)); };
  function jointIlot() {
    const tri = [], n = [0, 1, 0], bord = riveIlot();
    for (let k = 0; k < bord.length - 2; k++) {
      const coin = (i, e, v) => versMonde(dansBord(i, e + .007 * (bruit(i * 1.7, v) - .5)), .0078), a = coin(k, .114, 3), b = coin(k, .153, 9), c = coin(k + 1, .114, 3), d = coin(k + 1, .153, 9);
      const haut = (p, q, s) => { const y = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]); tri.push(y > 0 ? [p, q, s, n, n, n] : [p, s, q, n, n, n]); };
      haut(a, b, c); haut(b, d, c);
    }
    return [{ nom: 'poste-joint-ilot', tri, mat: 18, couleur: [.095, .074, .060] }];
  }
  // Feuilles mortes du premier plan, une à une : [abscisse, ligne du sol, taille].
  const FEUILLES = Object.freeze([[722, 846, .62], [708, 902, .62], [751, 899, .42], [818, 907, .36], [506, 846, .58], [492, 822, .40], [450, 832, .70], [412, 818, .75], [640, 850, .34], [655, 852, .30], [431, 868, .55], [470, 750, .34], [395, 842, .6], [930, 742, .36], [546, 894, .34], [577, 742, .26], [372, 790, .5], [608, 786, .24], [1180, 874, .34], [1012, 822, .22]]);
  // Feuilles de Conditions : [abscisse, ligne du sol, taille, éclat].
  const FEUILLES_CONDITIONS = Object.freeze([[1095, 789, 1.25, 1.1], [1287, 797, 1.30, 1.1], [1262, 837, 1.20, 1], [958, 792, 0.75, 1], [915, 757, 1.25, 1.1], [1523, 799, 1.10, .8], [1012, 713, 1.55, .9], [936, 693, 1.15, .8], [978, 677, 1.25, 1.1],
    [934, 655, 0.75, .7], [462, 772, 1.05, .9], [563, 800, 1.00, 1.1], [500, 792, 0.85, .6], [600, 806, 0.60, .6], [390, 742, 0.75, .7], [1605, 690, 0.65, .7], [1440, 862, 0.75, .7]]);
  const ARBRES_CONDITIONS = Object.freeze([[1640, 27, 17, .4, .80], [1590, 35, 15, 2.1, .75], [1062, 30, 18, 1.2, .36], [1128, 38, 17, 3.0, .36], [935, 34, 18, 4.1, .20], [790, 38, 17, .9, .16], [640, 34, 18, 5.2, .16], [470, 40, 18, 2.6, .16]]);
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
    // Accueil seul : vibreur de l'îlot, reprise du bord gauche au loin et vibreur du fond, au pied de la glissière.
    const use = p => VIBREUR_USE[p.nom.split('-').pop()] || p.couleur, peint = { pas: .58, largeur: .56, lisere: .07 };
    // La bande claire qui sépare le bitume du vibreur est peinte : blanc passé, plus large que sur le reste du décor.
    // Pas, phase et largeur des bandes relevés sur la maquette ; un joint creux et terreux les sépare de la ligne blanche.
    ranger('ilot-vibreur', P.vibreur.creer({ points: depuis(riveIlot(), .92).map(q => versMonde(q, .002)), cote: -1, niveau: 0, graine: 11, pas: .68, largeur: .44, lisere: LIGNE_ILOT }), p => PEINTURE_ILOT[p.nom.split('-').pop()] || p.couleur);
    ranger('ilot-joint', jointIlot(), p => p.couleur);
    const auDecor = (q, y = 0) => versMonde(q, solAccueil(q[0]) + y), acier = p => p.couleur.map((v, k) => v * [.46, .37, .31][k]);
    ranger('ilot-fond', P.vibreur.creer({ points: courbe(BORDURE.filter(q => q[0] <= 760).map(auLoin), 1).map(q => auDecor(q, .004)), cote: 1, niveau: 1, graine: 17, ...peint }), use);
    ranger('ilot-rail-droit', P.glissiere.creer({ points: courbe(RAIL_DROIT, 1.2).map(q => auDecor(q, -.05)), cote: -1, niveau: 0, graine: 8 }), acier);
    ranger('ilot-rail-fond', P.glissiere.creer({ points: courbe(RAIL_FOND.map(auLoin), 2).map(q => auDecor(q, -.05)), cote: 1, niveau: 1, graine: 9 }), acier);
    // Feuillages dorés de la maquette : jeunes arbres derrière les glissières, bouquets et fougères à leur pied.
    for (const [genre, module] of Object.entries(BOSQUETS)) if (P[module]) for (const graine of [3, 8]) ranger('bosquet-' + genre + '-' + (graine > 5 ? 1 : 0), P[module].creer({ graine, niveau: genre === 'arbre' ? 1 : 0, saison: 'automne' }));
    if (P['herbe-bord-c']) for (const k of [0, 1]) ranger('bosquet-bord-' + k, P['herbe-bord-c'].creer({ graine: 4 + k * 7, niveau: k, saison: 'automne' }));
    if (P['herbe-haute-seche-c']) ranger('bosquet-haute-0', P['herbe-haute-seche-c'].creer({ graine: 4, niveau: 1, saison: 'automne' }));
    if (P['feuilles-route-c']) P['feuilles-route-c'].creer({ graine: 4, niveau: 0, saison: 'automne' }).slice(0, 8).forEach((p, i) => ranger('bosquet-morte-' + i, [p]));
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
    renderer.forme(PREFIXE + 'talus', Array(TALUS).fill([[-.5, 0, -.5], [0, 0, .5], [.5, 0, -.5], [0, 1, 0], [0, 1, 0], [0, 1, 0]]));
    if (!registres) registres = new WeakSet();
    registres.add(renderer);
    return true;
  }

  function poserPieces(objet, nappe) {
    for (const q of pieces.poses) if (!/^(gazon|bosquet)/.test(q.nom)) { const o = nappe(q.nom, q.couleur, q.mat); if (/^ilot-/.test(q.nom)) { o.accueilSeul = true; o.horsConditions = /^ilot-(vibreur|joint)/.test(q.nom); if (/rail/.test(q.nom)) o.mat = 14.25; if (/^ilot-vibreur-/.test(q.nom)) o.mat = 22.375; } else if (/^(vibreur|rail)-/.test(q.nom)) o.horsAccueil = true; }
    // Carreaux de gazon de 1,5 m sur la bande qui sépare le vibreur du talus, puis des feuilles au pied du vibreur.
    const r = hasard(0x9A50), oeil = OEIL_ACCUEIL;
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
    // Herbe de l'îlot : carreaux décalés sous le vibreur, du pied de la caméra au bord de l'image.
    for (let i = -2; i < 7; i++) for (let j = -9; j < 1; j++) {
      const [x, , z] = versMonde([i * 1.28 + .3, j * 1.28]), d = dansIlot(x, z); if (d < 1.12) continue;
      for (const q of pieces.poses) if (q.nom.startsWith('gazon-0')) {
        const m = maillages[q.nom], f = .80 + .40 * bruit(x * .7, z * .7);
        const o = objet(PREFIXE + q.nom, [m.p[0] + x, m.p[1] - .004, m.p[2] + z], m.s.slice(), q.couleur.map(v => v * f), q.mat); o.herbeFerroview = o.color; o.accueilSeul = o.horsConditions = true;
      }
    }
    PLANTS.forEach(([genre, px, d, taille, eclat], i) => {
      const [x, , z] = versMonde(auLoin([px, d])), cap = i * 2.4, c = Math.cos(cap), n = Math.sin(cap); if (surChaussee(x, z, .3)) return;
      for (const q of pieces.poses) if (q.nom.startsWith('bosquet-' + genre + '-' + i % 2 + '-')) {
        const m = maillages[q.nom], p = m.p.map(v => v * taille), feuille = q.mat >= 27;
        const o = objet(PREFIXE + q.nom, [x + p[0] * c + p[2] * n, solAccueil(d) + p[1] - .02, z + p[2] * c - p[0] * n], m.s.map(v => v * taille), q.couleur.map(v => v * (feuille ? eclat : 1)), q.mat, [0, cap, 0]);
        if (feuille) o.herbeFerroview = o.color; o.accueilSeul = true;
      }
    });
    // Frange d'herbe qui mord sur la peinture, brins secs derrière, puis les feuilles tombées.
    const semer = (prefixe, [x, , z], y, taille, cap, teinte, pigment) => {
      const c = Math.cos(cap), n = Math.sin(cap), centre = /morte/.test(prefixe);
      for (const q of pieces.poses) if (q.nom.startsWith(prefixe)) {
        const m = maillages[q.nom], p = m.p.map(v => v * taille);
        const o = objet(PREFIXE + q.nom, [x + (centre ? 0 : p[0] * c + p[2] * n), y + p[1], z + (centre ? 0 : p[2] * c - p[0] * n)], m.s.map(v => v * taille), pigment || q.couleur.map((v, k) => v * teinte[k]), q.mat, [0, cap, 0]);
        o.herbeFerroview = o.color; o.accueilSeul = true; if (conditions) o.conditionsSeul = true; else o.horsConditions = true;
      }
    };
    let conditions = false;
    for (let k = 6; k < 52; k++) for (const e of [.43, .48, .53, .59, .66, .74, .83, .93, 1.05, 1.2, 1.38]) {
      const q = dansBord(k, e + (bruit(k * 3.1, e * 9) - .5) * .12); if (q[0] < 2.4 || q[0] > 9.5) continue;
      const f = .75 + .6 * bruit(k * 1.3, e * 17), sec = bruit(k * 2.3 + 5, e * 31) > .62;
      semer('bosquet-bord-' + (q[0] > 5.6 ? 1 : 0), versMonde(q), e < .5 ? .022 : 0, .30 + .24 * bruit(k * 5.7, e * 3), k * 2.1 + e * 40, sec ? [2.6 * f, 1.7 * f, .9 * f] : [1.5 * f, 1.6 * f, .8 * f]);
      if (e === .83 && k % 4 === 0) semer('bosquet-haute-', versMonde(dansBord(k, 1.25)), 0, .22, k * 1.9, [f, f, f]);
    }
    FEUILLES.forEach(([px, py, taille], i) => {
      const q = auSol([px, py]), [x, , z] = versMonde(q), e = dansIlot(x, z);
      semer('bosquet-morte-' + i % 8 + '-', [x, 0, z], e > 0 && e < .6 ? hautVibreur(e) : e >= .6 ? .07 : .004, taille, i * 2.4, i % 8 === 2 || i % 8 === 1 || i % 8 === 3 ? [3.2, 2.6, 1.8] : [1.8, 1.4, 1.1]);
    });
    // Conditions : touffes au bord gauche, du pied du vibreur vers l'herbe, et feuilles d'érable posées au pixel de la maquette 04.
    conditions = true;
    for (let i = 0; i < 190; i++) {
      const py = 728 + 108 * bruit(i * 1.7, 4.1) ** .9, bord = 590 + (py - 731), px = bord - 262 * bruit(i * 3.3, 9.7) ** 1.5 + 4, [x, , z] = solConditions(px, py), f = .7 + .9 * bruit(i * 2.9, 1.3), sec = bruit(i * 5.1, 7.7) > .60;
      semer('bosquet-bord-0', [x, 0, z], 0, .16 + .16 * bruit(i * 4.3, 2.2), i * 2.4, sec ? [4.4 * f, 3.4 * f, 1.0 * f] : [2.2 * f, 2.9 * f, .9 * f]);
    }
    FEUILLES_CONDITIONS.forEach(([px, py, taille, eclat], i) => semer('bosquet-morte-' + i % 8 + '-', solConditions(px, py), px < 640 ? .03 : .006, taille, i * 2.4 + .7, null, [.92, .37 + .12 * (i % 3), .050].map(v => v * eclat)));
    // Herbe du second îlot : trois rangs de carreaux, de la rive droite au pied de la glissière.
    riveDroite().forEach((q, i, bord) => {
      if (i % 3 || q[0] > 48 || q[0] < 5 || i > bord.length - 2) return;
      const b = bord[i + 1], l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1;
      for (const e of [1.0, 2.3, 3.6]) {
        const [x, , z] = versMonde([q[0] + (b[1] - q[1]) / l * e, q[1] - (b[0] - q[0]) / l * e]), niveau = q[0] > 20 ? 1 : 0; if (surChaussee(x, z, .7)) continue;
        for (const g of pieces.poses) if (g.nom.startsWith('gazon-' + niveau)) {
          const m = maillages[g.nom], f = .95 + .50 * bruit(x * .7, z * .7);
          const o = objet(PREFIXE + g.nom, [m.p[0] + x, m.p[1] - .004, m.p[2] + z], m.s.slice(), g.couleur.map((v, k) => v * f * [1.25, 1.45, .9][k]), g.mat); o.herbeFerroview = o.color; o.accueilSeul = true;
        }
      }
    });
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
    function planter(distance, lateral, hauteur, diametre, qualite, loin, essence, index, ombre, dore) {
      // Abscisse et taille à l'image viennent de la maquette ; la focale plus longue recule l'arbre d'autant.
      const px = 836 + 1492 * lateral / distance; let recul = distance * FOCALE / 1492;
      const devant = profondeur(RAIL_FOND, px) + 2.5;
      if (px > -260 && px < 1720 && recul < devant && surChaussee(...[0, 2].map(k => versMonde([recul, lateral])[k]), 3)) { const k = (devant + 7 * r()) / recul; recul *= k; lateral *= k; hauteur *= k; diametre *= k; }
      // Trouée de ciel de la maquette : entre 1 225 et 1 375 pixels, aucun houppier ne dépasse la crête de la colline.
      const trouee = px > 1195 && px < 1392;
      if (trouee && recul > 24) { const plafond = (HORIZON - 205) * recul / FOCALE; if (hauteur > plafond) { diametre *= Math.max(.5, plafond / hauteur); hauteur = plafond; } }
      let [x, , z] = versMonde([recul, lateral]);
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
      const vu = pixelConditions(x, hauteur, z), cache = vu[2] > 0 && vu[0] > 1205 - 680 * diametre / vu[2] && vu[0] < 1560 + 500 * diametre / vu[2] && vu[1] < 345;
      // Conditions : forêt sombre à gauche, dorée près du soleil.
      const reduit = cache ? Math.max(.2, Math.min(.98, (440.7 - suivre(RIDEAU_CONDITIONS, vu[0]) - 34 * bruit(x * 1.3, z * 1.7)) / (440.7 - vu[1]))) : 1;
      const voile = cache ? [.20, .22, .20] : vu[0] < 1400 ? [.42, .42, .38] : [.80, .85, .80];
      const gene = surChaussee(x, z, 1.2), nuance = .86 + .24 * r(), conifere = essence === 'conifere';
      const couleur = (conifere ? [.070, .062, .026] : [.092, .127, .043]).map(v => v * nuance);
      const pose = { p: [x, hauteur / 2 - .075, z], s: [diametre, hauteur, diametre * (.86 + .12 * r())],
        r: [(r() - .5) * .035, r() * Math.PI * 2, (r() - .5) * .025], outdoor: true, surface: 'object' };
      // Chênes, hêtres et érables modélisés pour ces maquettes : troncs droits, houppiers en nuages de feuilles.
      const noble = conifere || hauteur < 8 ? null : B.lisiereRoute?.pieces(['chene', 'erable', 'hetre'][index % 3], index, !loin && qualite === 'high' ? 0 : 1);
      if (noble) {
        const k = hauteur / 15.5, cap = r() * Math.PI * 2, clair = dore ? (distance > 50 ? .26 : .85) : (distance > 34 ? .6 : 1) * (.24 + ombre * 1.2), teintes = dore ? TEINTES_ACCUEIL : TEINTES_OMBRE;
        for (const f of noble) {
          const o = { shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
            color: f.bois ? [.060 * nuance, .046 * nuance, .034 * nuance] : (teintes[f.shape.split('-').pop()] || f.couleur).map(v => v * nuance * clair) };
          if (gene) o.horsAccueil = true; if (cache) { if (recul > 38) o.pivotConditions = [x, z, reduit]; else o.horsConditions = true; } if (o.mat >= 27) o.voileConditions = voile;
          if (!f.bois) { o.pigmentFerroview = o.color; }
          objets.push(o);
        }
        return;
      }
      const m = B.botanique.modeles(essence, qualite, pose, {
        variante: index % 3, couleur, ecorce: [.100 * nuance, .084 * nuance, .060 * nuance]
      });
      for (const o of m[loin ? 'loin' : 'proche']) {
        if (gene) o.horsAccueil = true; if (cache) { if (recul > 38) o.pivotConditions = [x, z, reduit]; else o.horsConditions = true; } if (o.mat >= 27) o.voileConditions = voile;
        if (o.mat === 27 && !conifere) { o.ombreFerroview = ombre; if (dore) o.doreFerroview = true; }
        objets.push(o);
      }
    }
    // Premier plan de la maquette d'Accueil : [abscisse à l'image (largeur 1672), profondeur en mètres]. Quatre grands arbres
    // encadrent le soleil à droite ; les autres ferment la gauche par des troncs rapprochés.
    const proches = [[1505, 19], [1648, 16.5], [1476, 31], [1790, 15], [-120, 24], [60, 27], [215, 24.5], [400, 29], [545, 26], [690, 31], [835, 34], [985, 38]];
    proches.forEach(([px, d], i) => planter(d, d * (px - 836) / 1492, 13 + r() * 4, 5.6 + r() * 1.8, 'high', false, 'feuillu', i, i < 4 ? .62 : .10, i < 4));
    const moyens = [[130, 37], [310, 41], [480, 39], [620, 44], [770, 46], [905, 50], [1085, 52], [1180, 58], [1705, 41], [1490, 46]];
    // Accueil seul : les trois fûts qui encadrent le soleil à droite, à l'abscisse exacte de la maquette 01, derrière la glissière.
    if (pieces) for (const [px, d, k, essence, cap, clair] of [[1512, 17, .60, 'erable', .7, .9], [1572, 19.5, .56, 'hetre', 2.4, .8], [1638, 14, .64, 'chene', 4.1, .75]]) {
      const [x, , z] = versMonde([d, (px - 836) * d / FOCALE]);
      for (const f of B.lisiereRoute?.pieces([essence], 3, 0) || []) objets.push({ shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat,
        color: f.bois ? [.052, .038, .027] : (TEINTES_ACCUEIL[f.shape.split('-').pop()] || f.couleur).map(v => v * clair), accueilSeul: true, horsConditions: true });
    }
    moyens.forEach(([px, d], i) => planter(d, d * (px - 836) / 1492, 16 + r() * 4.5, 6.2 + r() * 1.6, 'medium', false, 'feuillu', i + 12, i < 7 ? .10 : .24, i > 6));
    // Conditions : troncs relevés sur la maquette 04, [abscisse du pied, profondeur, hauteur, cap, éclat].
    if (B.lisiereRoute) ARBRES_CONDITIONS.forEach(([px, d, hauteur, cap, eclat], i) => {
      const [x, , z] = pointConditions(px, 440, d), k = hauteur / 15.5, teintes = TEINTES_ACCUEIL;
      for (const f of B.lisiereRoute.pieces(['chene', 'hetre', 'erable'][i % 3], i, 0)) {
        const o = { shape: f.shape, p: [x, -.1, z], s: [k, k, k], r: [0, cap, 0], outdoor: true, surface: 'object', mat: f.mat, color: f.bois ? [.052, .040, .030] : (teintes[f.shape.split('-').pop()] || f.couleur).map(v => v * eclat * 2.6), conditionsSeul: true };
        if (!f.bois) o.pigmentFerroview = o.color; objets.push(o);
      }
    });
    for (let i = 0; i < 84; i++) {
      const rangee = i < 44 ? 0 : 1, j = rangee ? i - 44 : i, d = (rangee ? 78 : 56) + r() * (rangee ? 26 : 18);
      // Trouée de ciel de la maquette : entre 1 225 et 1 375 pixels, aucun houppier lointain ne monte jusqu'au ciel.
      const angle = j % 6 === 0 ? .40 + r() * .40 : -.72 + ((j * .61803398875) % 1) * .98;
      planter(d, d * angle, (rangee ? 19 : 16) + r() * 6, 6.2 + r() * 2.4, 'high', true, 'feuillu', i + 20, angle < -.12 ? .10 : angle < .20 ? .12 : rangee ? .26 : .30, angle > .20);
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
    // Lisière de l'îlot : une frange de touffes serrées derrière le vibreur.
    if (pieces) for (let i = 0; i < 150; i++) {
      const bord = riveIlot(), k = Math.floor(r() * (bord.length - 30)), a = bord[k], b = bord[k + 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = .60 + (r() ** 1.5) * 1.5;
      const [x, , z] = versMonde([a[0] + (b[1] - a[1]) / n * e, a[1] - (b[0] - a[0]) / n * e]), h = .10 + r() * .13, l = .22 + r() * .18, f = .65 + r() * .6, cap = r() * Math.PI * 2;
      const c = maillages.touffe, co = Math.cos(cap), si = Math.sin(cap), q = [c.p[0] * l, c.p[1] * h, c.p[2] * l];
      const o = objet(PREFIXE + 'touffe', [x + q[0] * co + q[2] * si, q[1] - .01, z - q[0] * si + q[2] * co], [c.s[0] * l, c.s[1] * h, c.s[2] * l], r() > .70 ? [.20 * f, .145 * f, .045 * f] : [.072 * f, .098 * f, .020 * f], 27, [0, cap, 0]);
      o.herbeFerroview = o.color; o.accueilSeul = true;
    }
    // L'herbe de bord de route que l'îlot a remplacée par de la chaussée ne pousse pas à l'Accueil.
    if (pieces) for (const o of objets) if (!o.accueilSeul && /-(gazon-|touffe|feuilles-)/.test(o.shape) && surChaussee(o.p[0], o.p[2], .8)) o.horsAccueil = true;
    for (let i = 0; i < BUDGET.feuillesSol; i++) {
      const s = section(-35 + r() * 51), signe = i % 2 ? -1 : 1;
      const distance = signe * (i < 44 ? 3.3 + r() * 1.6 : .45 + r() * 3.0);
      const taille = .032 + r() * .034, p = point(s, distance, .004);
      const f = .62 + r() * .40, angle = r() * Math.PI * 2, forme = maillages.feuille;
      const c = Math.cos(angle), si = Math.sin(angle), centre = forme.p.map(v => v * taille);
      const position = [p[0] + centre[0] * c + centre[2] * si, p[1] + centre[1], p[2] - centre[0] * si + centre[2] * c];
      objet(PREFIXE + 'feuille', position, forme.s.map(v => v * taille), [.29 * f, .13 * f, .026 * f], 27, [0, angle, 0]);
    }
    return objets;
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
        if (aretes.has(k)) aretes.set(k, null); else aretes.set(k, [a, b, t[(j + 2) % 3]]);
      }
    }
    const rives = [...aretes.values()].filter(Boolean), pourtour = rives.map(([a, b]) => [a, b]), bord = plateau(pourtour, largeur), pente = talus(rives, bord, largeur);
    const libre = largeur * .034, rochers = [], buissons = [], pierres = [];
    const distance = p => { let d = Infinity; for (const q of points) d = Math.min(d, Math.hypot(p[0] - q[0], p[2] - q[2])); return d; };
    const tirer = (liste, somme) => {
      const x = r() * somme; let bas = 0, haut = liste.length - 1;
      while (bas < haut) { const m = bas + haut >> 1; if (liste[m][0] < x) bas = m + 1; else haut = m; }
      const t = liste[bas][1], u = Math.sqrt(r()), v = r(), n = unite(croix(moins(t[1], t[0]), moins(t[2], t[0])));
      return { p: t[0].map((q, k) => q * (1 - u) + t[1][k] * u * (1 - v) + t[2][k] * u * v), n: n[1] < 0 ? n.map(q => -q) : n };
    };
    const planter = (p, proche, surPente) => {
      // Des bosquets denses et des clairières : deux échelles de bruit, et l'arbre se tient d'autant plus loin de la route qu'il est haut.
      const place = bruit(p[0] / largeur * 8 + 4, p[2] / largeur * 8) * .72 + bruit(p[0] / largeur * 23, p[2] / largeur * 23 + 9) * .28;
      const ton = r(), f = .80 + r() * .45, pin = r() < .80, h = largeur * (pin ? .062 + r() * .042 : .046 + r() * .022) * (surPente ? .86 : 1);
      if (place < .47 || proche < libre + h * .62) return false;
      for (const a of arbres) if (Math.hypot(p[0] - a.p[0], p[2] - a.p[2]) < (h + a.s[1]) * .120) return false;
      const pigment = pin ? (ton < .7 ? [.084, .064, .020] : [.112, .080, .022]) : ton < .75 ? [.118, .080, .020] : [.185, .108, .024];
      arbres.push({ p, s: [h * (.92 + r() * .3), h, h * (.92 + r() * .3)], cap: r() * Math.PI * 2, color: pigment.map(c => c * f), pin, variante: Math.floor(r() * 3) });
      return true;
    };
    for (let essai = 0; essai < 5200 && arbres.length < 330 && aires.length; essai++) { const { p } = tirer(aires, total); planter(p, distance(p), false); }
    for (let essai = 0, n = 0; essai < 1400 && n < 90 && pente.aires.length; essai++) { const { p } = tirer(pente.aires, pente.total); if (planter(p, distance(p), true)) n++; }
    // Affleurements calcaires (src/poste/rochers.js) tournés vers l'aval, sur les pentes et dans les clairières.
    for (let essai = 0; essai < 900 && pierres.length < 13 && aires.length; essai++) {
      const enPente = pente.aires.length && essai % 3 === 0, { p, n } = enPente ? tirer(pente.aires, pente.total) : tirer(aires, total), d = distance(p);
      const e = largeur * (enPente ? .0095 + r() * .006 : .010 + r() * .009);
      if (d < libre + e * 1.9 || !enPente && n[1] > .94 || pierres.some(q => Math.hypot(p[0] - q.p[0], p[2] - q.p[2]) < (e + q.e) * 3.3)) continue;
      pierres.push({ p: [p[0], p[1] - e * .42, p[2]], e, cap: Math.atan2(n[0], n[2]) + (r() - .5) * .5, type: r() < .5 ? 0 : 1, f: .85 + r() * .5 });
    }
    for (const q of pierres) for (let i = arbres.length - 1; i >= 0; i--) if (Math.hypot(arbres[i].p[0] - q.p[0], arbres[i].p[2] - q.p[2]) < q.e * 2.4) arbres.splice(i, 1);
    for (let essai = 0; essai < 2600 && buissons.length < 420 && aires.length; essai++) {
      const enPente = pente.aires.length && essai % 4 === 0, { p } = enPente ? tirer(pente.aires, pente.total) : tirer(aires, total);
      if (distance(p) < libre * .92 || bruit(p[0] / largeur * 17 - 8, p[2] / largeur * 17) < .40) continue;
      const g = largeur * (.013 + r() * .016), f = .7 + r() * .7, ton = r();
      buissons.push({ p, s: [g * (1 + r() * .6), g * (.55 + r() * .35), g * (1 + r() * .6)], cap: r() * Math.PI * 2, color: (ton < .6 ? [.105, .080, .024] : [.160, .104, .028]).map(c => c * f) });
    }
    for (let essai = 0; essai < 700 && rochers.length < 90 && aires.length; essai++) {
      const { p } = essai % 2 && pente.aires.length ? tirer(pente.aires, pente.total) : tirer(aires, total);
      if (distance(p) < libre || bruit(p[0] / largeur * 7 + 31, p[2] / largeur * 7 - 12) < .55) continue;
      const g = largeur * (.004 + r() * .009), f = .75 + r() * .5;
      rochers.push({ p: [p[0], p[1] - g * .12, p[2]], s: [g, g * (.7 + r() * .6), g], cap: r() * Math.PI * 2, color: [.215, .185, .148].map(c => c * f) });
    }
    return { arbres, buissons, rochers, pierres, pourtour, plateau: bord.anneau, talus: pente.faces, socle: pente.socle };
  }
  // La maquette n'a pas de falaise de terre : l'herbe descend du bord de l'île jusqu'au plateau de métal.
  const TALUS = 5120, RAYONS = 112;
  // Contour du plateau des maquettes : un galet lisse qui enveloppe toute l'île, quel que soit le découpage de son bord.
  function plateau(pourtour, largeur) {
    if (pourtour.length < 8) return { centre: [0, 0], rayons: [], anneau: [] };
    const tous = pourtour.flat(), centre = [0, 2].map(k => (Math.min(...tous.map(p => p[k])) + Math.max(...tous.map(p => p[k]))) / 2);
    const brut = Array(RAYONS).fill(0), pas = Math.PI * 2 / RAYONS;
    for (const p of tous) {
      const dx = p[0] - centre[0], dz = p[2] - centre[1], q = Math.hypot(dx, dz), a = Math.atan2(dz, dx) / pas;
      for (let j = -1; j <= 2; j++) { const i = (Math.floor(a) + j + RAYONS * 2) % RAYONS; brut[i] = Math.max(brut[i], q * Math.cos((Math.floor(a) + j - a) * pas)); }
    }
    let rayons = brut.map((_, i) => { let m = 0; for (let j = -18; j <= 18; j++) m = Math.max(m, brut[(i + j + RAYONS) % RAYONS] * Math.cos(j * pas) ** .9); return m; });
    for (let passe = 0; passe < 24; passe++) rayons = rayons.map((v, i) => v * .5 + (rayons[(i + RAYONS - 1) % RAYONS] + rayons[(i + 1) % RAYONS]) * .25);
    const marge = Math.max(0, ...rayons.map((v, i) => brut[i] - v)) + largeur * .016;
    rayons = rayons.map(v => v + marge);
    return { centre, rayons, anneau: rayons.map((v, i) => [centre[0] + Math.cos(i * pas) * v, centre[1] + Math.sin(i * pas) * v]) };
  }
  function talus(pourtour, bord, largeur) {
    const rangs = 5, vide = { faces: null, aires: [], total: 0, socle: null }, pas = Math.PI * 2 / RAYONS;
    if (!bord.rayons.length || pourtour.length * (rangs - 1) * 2 > TALUS) return vide;
    const socle = Math.min(...pourtour.flatMap(([a, b]) => [a[1], b[1]])) - largeur * .012, [cx, cz] = bord.centre, colonnes = new Map();
    // Sur le rayon d'un sommet : la rive opposée d'une anse si la terre reprend plus loin, sinon le bord du plateau.
    const colonne = p => {
      const cle = p.map(v => Math.round(v / largeur * 4000)).join(','); if (colonnes.has(cle)) return colonnes.get(cle);
      const dx = p[0] - cx, dz = p[2] - cz, q = Math.hypot(dx, dz) || 1e-9, ux = dx / q, uz = dz / q, a = (Math.atan2(dz, dx) / pas + RAYONS) % RAYONS, i = Math.floor(a) % RAYONS;
      const limite = bord.rayons[i] + (bord.rayons[(i + 1) % RAYONS] - bord.rayons[i]) * (a - Math.floor(a)); let t = limite, y = socle;
      for (const [g, h] of pourtour) {
        const ex = h[0] - g[0], ez = h[2] - g[2], d = ux * ez - uz * ex; if (Math.abs(d) < 1e-12) continue;
        const gx = g[0] - cx, gz = g[2] - cz, s = (gx * ez - gz * ex) / d, v = (gx * uz - gz * ux) / d;
        if (v >= 0 && v <= 1 && s > q + largeur * .004 && s < t) { t = s; y = g[1] + (h[1] - g[1]) * v; }
      }
      const fin = [cx + ux * t, y, cz + uz * t], anse = t < limite;
      const c = Array.from({ length: rangs }, (_, k) => {
        const f = k / (rangs - 1), creux = Math.sin(Math.PI * f), bosse = creux * (bruit(p[0] / largeur * 14 + k * .7, p[2] / largeur * 14) - .42) * largeur * .022;
        return p.map((v, j) => v + (fin[j] - v) * (j === 1 && !anse ? f * .62 + f * f * .38 : f) + (j === 1 && k && k < rangs - 1 ? anse ? -creux * largeur * .012 : bosse : 0)).map((v, j) => j === 1 ? Math.max(socle, v) : v);
      });
      colonnes.set(cle, c); return c;
    };
    const tri = [], normales = new Map(), aires = []; let total = 0;
    for (const [p, q, dedans] of pourtour) {
      // Seules les rives tournées vers le large descendent ; les autres reçoivent déjà le fond de l'anse.
      const mx = (p[0] + q[0]) / 2 - cx, mz = (p[2] + q[2]) / 2 - cz, nx = q[2] - p[2], nz = p[0] - q[0], sens = Math.sign(nx * (dedans[0] - p[0]) + nz * (dedans[2] - p[2]));
      if (-(nx * mx + nz * mz) * sens <= 0) continue;
      const g = colonne(p), h = colonne(q);
      for (let k = 0; k < rangs - 1; k++) for (const t of [[g[k], h[k], h[k + 1]], [g[k], h[k + 1], g[k + 1]]]) {
        let m = croix(moins(t[1], t[0]), moins(t[2], t[0])); if (m[1] < 0) { t.reverse(); m = m.map(v => -v); }
        if (Math.hypot(...m) < 1e-14) continue;
        tri.push(t); for (const p of t) { const s = normales.get(p) || [0, 0, 0]; normales.set(p, s.map((v, j) => v + m[j])); }
        if (k < rangs - 2 && m[1] > 0) { total += Math.hypot(...m) / 2; aires.push([total, t]); }
      }
    }
    if (!tri.length) return vide;
    const faces = new Float32Array(TALUS * 18);
    tri.forEach((t, i) => t.forEach((p, j) => faces.set([...p, ...unite(normales.get(p))], i * 18 + j * 6)));
    for (let i = tri.length; i < TALUS; i++) for (let j = 0; j < 3; j++) faces.set([...tri[0][0], 0, 1, 0], i * 18 + j * 6);
    return { faces, aires, total, socle };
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
  // mouillee : la chaussée perd ses taches de soleil et fonce, pour que les reflets du moteur y dessinent le ciel.
  function nappes(vallee = false, mouillee = false, dore = true, accueil = false) {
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
        for (const d of distances) { const p = point(s0, d, typeof y === 'function' ? y(d) : y), c = couleur(p, d); sommet(n, p, mat, c); } }
      for (let i = 0; i < rangs; i++) for (let j = 0; j < l - 1; j++) { const a = i * l + j, b = a + 1, c = a + l, d = c + 1; n.i.push(a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const suite = (a, b, nombre) => Array.from({ length: nombre + 1 }, (_, i) => a + (b - a) * i / nombre);
    const route = bande([...suite(-3.88, 3.88, 40), -DEMI_ROUTE, -4.09, -4.08, -3.96, 3.96, 4.08, 4.09, DEMI_ROUTE].sort((a, b) => a - b), 0, 21.125, (p, d) => {
      const t = mouillee ? 0 : tache(p[0], p[2]), use = .93 + .14 * bruit(p[0] * .4, p[2] * .4), gomme = 1 - .16 * Math.exp(-((Math.abs(d) - 1.1) ** 2) / .5);
      if (Math.abs(d) > 3.95 && Math.abs(d) < 4.085 && !(accueil && d > 0 && p[0] > -44)) return [.33, .285, .23].map(v => v * (.72 + .28 * bruit(p[0] * 2.3, p[2] * 2.3)));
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
    // Chaussée ouverte et sol de l'îlot de l'Accueil, tous deux tracés depuis le bord relevé sur la maquette.
    // Le bitume entier est tendu depuis la caméra : une colonne tous les quatre pixels, des rangs serrés au premier plan.
    const jourAccueil = (px, d, lointain) => {
      const py = HORIZON + FOCALE * HAUT_OEIL / d, pres = lisser(575, 630, py); if (!pres) return [lointain, 1];
      const poids = (liste) => liste.reduce((s, [x, y, l, h, f]) => s + f * Math.exp(-(((px - x) / l) ** 2) - ((py - y) / h) ** 2), 0);
      // Le feuillage découpe la lumière en traînées couchées, fines au loin et plus larges au premier plan.
      const fil = bruit(px * .022 + py * .035, py * .16) * .6 + bruit(px * .06 + 40, py * .34) * .4;
      const jour = Math.max(0, Math.min(2.6, 1.55 * poids(SOLEILS) * (.18 + 1.6 * lisser(.28, .72, fil)))), noir = Math.min(.86, poids(OMBRES) * (.85 + .3 * fil));
      return [lointain * (1 - pres) + jour * pres, 1 - noir * pres];
    };
    const ouverte = () => {
      const n = lot(), colonnes = 560, rangs = 230;
      for (let i = 0; i <= colonnes; i++) {
        const px = -300 + i * 4.3, fin = profondeur(BORDURE, px) + .35;   // colonne à l'image, en pixels de la maquette
        for (let j = 0; j <= rangs; j++) {
          const u = j / rangs, d = 1.15 * (fin / 1.15) ** (u < .12 ? u * 1.25 : u < .72 ? .15 + (u - .12) * .6 : .51 + (u - .72) * 1.75), q = [d, d * (px - 836) / FOCALE], p = versMonde(q, solAccueil(d)), sol = jourAccueil(px, d, tache(p[0], p[2])), t = sol[0], use = (.93 + .14 * bruit(p[0] * .4, p[2] * .4)) * sol[1];
          const trait = q[1] > 2 && d < 46 ? dansDroite(q) : -9, blanc = trait > -.17 && trait < .02;
          if (vallee && mouillee && d > 12) { const [vx, vy] = pixelConditions(...p), f = .74 + .5 * bruit(vx * .03, vy * .9), or = Math.exp(-(((vx - 1466) / 34) ** 2)) * (.5 + bruit(vx * .12, vy * 1.3));
            sommet(n, p, 18.125, ton([164, 114, 86].map((v, k) => v * f + or * [110, 88, 40][k]))); continue; }
          sommet(n, p, 21.125, blanc ? [.42, .36, .29].map(v => v * (.72 + .28 * bruit(p[0] * 2.3, p[2] * 2.3))) : [.172, .152, .150].map((v, k) => (v + t * [.440, .290, .190][k]) * use * (1 - .42 * lisser(22, 60, d))));
        }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const herbeVive = (p, or = 1) => { const f = bruit(p[0] * 2.1, p[2] * 2.1), t = tache(p[0], p[2]); return [.036, .058, .014].map((v, k) => v * or + f * [.046, .040, .006][k] * or + t * [.13, .110, .026][k]); };
    // Sol du second îlot, de la rive droite vers l'intérieur, puis talus herbeux entre le bitume du fond et la forêt.
    const droite = () => {
      const n = lot(), bord = riveDroite(), rangs = 16, fond = [30, 19];
      for (const q of bord) { const l = Math.hypot(fond[0] - q[0], fond[1] - q[1]) || 1;
        for (let j = 0; j <= rangs; j++) { const k = (j / rangs) ** 1.6, p = versMonde([q[0] + (fond[0] - q[0]) * k, q[1] + (fond[1] - q[1]) * k], .006 + .05 * lisser(.3, 2, l * k)); sommet(n, p, 25.125, herbeVive(p, 1.15)); } }
      for (let i = 0; i < bord.length - 1; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const talusFond = () => {
      const n = lot(), colonnes = 250, rangs = 14;
      for (let i = 0; i <= colonnes; i++) {
        const px = -300 + i * 8.4, debut = profondeur(BORDURE, px) + .2, fin = profondeur(RAIL_FOND, px) + 26;
        for (let j = 0; j <= rangs; j++) { const d = debut + (fin - debut) * (j / rangs) ** 1.5, p = versMonde([d, d * (px - 836) / FOCALE], solAccueil(d) + .012); sommet(n, p, 25.125, herbeVive(p, 1.3)); }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const ilot = () => {
      const n = lot(), bord = riveIlot(), rangs = 12, fond = recadre(ILOT.centre);
      for (const q of bord) { const l = Math.hypot(fond[0] - q[0], fond[1] - q[1]), u = [(fond[0] - q[0]) / l, (fond[1] - q[1]) / l];
        for (let j = 0; j <= rangs; j++) { const e = .42 + (l - .42) * (j / rangs) ** 1.4, p = versMonde([q[0] + u[0] * e, q[1] + u[1] * e], .004 + .05 * lisser(.4, 3, e)), f = bruit(p[0] * 2.1, p[2] * 2.1);
          sommet(n, p, 25.125, [.050, .052, .016].map((v, k) => v + f * [.055, .028, .006][k] + tache(p[0], p[2]) * [.17, .115, .032][k])); } }
      for (let i = 0; i < bord.length - 1; i++) for (let j = 0; j < rangs; j++) { const a = i * (rangs + 1) + j, b = a + 1, c = a + rangs + 1, d = c + 1; n.i.push(a, d, b, a, c, d, a, b, d, a, d, c); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Fond de la vallée : un versant boisé dans la brume ferme l'horizon. Sa crête descend dans la trouée du soleil.
    // Gouttes rondes : une par maille au plus, taille et éclat tirés au sort. Renvoie 0 hors d'une goutte.
    const goutte = (px, py, l, h, graine) => {
      const s = px / l, w = py / h, u = s * .82 + w * .57, v = w * .82 - s * .57;
      const i = Math.floor(u), j = Math.floor(v), a = bruit(i + graine, j), b = bruit(i, j + graine + 31), c = bruit(i + 17, j + graine + 67); if (a < .52) return 0;
      const x = u - i - .26 - .48 * b, y = v - j - .26 - .48 * c, t = .10 + .25 * a;
      return Math.max(0, 1 - (x * x + y * y) / (t * t)) ** .7 * (.35 + .95 * c * c);
    };
    const bosse = (c, l, v) => Math.exp(-(((v - c) / l) ** 2));
    const maille = (pigment, hors, y, x0, x1, pas, y0, y1, pasY) => {
      const n = lot(), l = Math.round((x1 - x0) / pas) + 1, lignes = [], dehors = [];
      for (let py = y0; py < y1; py += pasY(py)) lignes.push(py);
      for (const py of lignes) for (let i = 0; i < l; i++) { const px = x0 + i * pas, p = solConditions(px, py, y); dehors.push(hors(px, py, p)); sommet(n, p, 18.125, pigment(px, py)); }
      for (let r = 0; r < lignes.length - 1; r++) for (let i = 0; i < l - 1; i++) { const a = r * l + i, b = a + 1, c = a + l, d = c + 1; if (!(dehors[a] && dehors[b] && dehors[c] && dehors[d])) n.i.push(a, d, b, a, c, d); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // De jour et de nuit, le ciel mouillé est gris : mêmes reflets, sans l'or du couchant.
    const ton = c => { const q = pigmentAffiche(c.map(v => Math.max(0, Math.min(226, v)))); if (dore) return q; const g = .30 * q[0] + .55 * q[1] + .15 * q[2]; return [g * .62, g * .62, g * .62]; };
    const colline = () => {
      const n = lot(), colonnes = 420, etages = 7;
      for (let i = 0; i <= colonnes; i++) {
        const angle = -1.15 + 2.3 * i / colonnes, d = 118 + 10 * bruit(angle * 5, 2.2);
        const px = 836 + FOCALE * angle;
        const crete = (39 - 13.5 * lisser(930, 1130, px) + 2.5 * lisser(1290, 1400, px)) + 1.2 * (bruit(angle * 23, 7.1) - .5) + 1.1 * (bruit(angle * 60, 3.3) - .5) + 1.5 * (bruit(angle * 150, 1.7) - .5);
        for (let j = 0; j <= etages; j++) {
          const t = j / etages, recul = d + t * 26, [x, , z] = versMonde([recul, recul * angle]);
          const f = bruit(angle * 60, t * 9), brume = lisser(1060, 1250, px), c = [.010, .012, .004].map((v, k) => (v + f * [.020, .012, .002][k]) * (1 - brume) + brume * ([.150, .104, .062][k] * (.50 + .55 * f + .25 * t)));
          sommet(n, [x, -1 + crete * t, z], 14.125, c);
          const q = n.s.length - 13; n.s[q + 3] = .95; n.s[q + 4] = .10; n.s[q + 5] = .28;
        }
      }
      for (let i = 0; i < colonnes; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Conditions : versant lointain puis rideau d'arbres dans la brume, dessinés au pixel de la maquette 04.
    const ecranBoise = (ligne, d, x0, x1, pas, etages, relief, teinte) => {
      const n = lot(), l = Math.round((x1 - x0) / pas) + 1;
      for (let i = 0; i < l; i++) { const px = x0 + i * pas, lisse = suivre(ligne, px), haut = lisse - relief * (bruit(px * .055, d) - .5) - relief * .8 * (bruit(px * .16, d + 3) - .5) - relief * .55 * (bruit(px * .42, d + 7) - .5);
        for (let j = 0; j <= etages; j++) { const py = haut + (441 - haut) * j / etages, c = teinte(px, py, Math.max(0, (py - lisse) / (441 - lisse))); sommet(n, pointConditions(px, py, d), 18.125, dore ? ton(c) : [.62, .80, .50].map(v => v * pigmentAffiche(c)[1])); } }
      for (let i = 0; i < l - 1; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    // Fond de l'Accueil, relevé sur la maquette 01 : une futaie sombre ferme la gauche jusqu'à la trouée, une vallée embrumée la
    // droite. Peint en deux écrans derrière les vrais arbres ; la mise au point de l'objectif en efface le grain.
    const ecranAccueil = (ligne, d, x0, x1, pas, etages, relief, teinte) => {
      const n = lot(), l = Math.round((x1 - x0) / pas) + 1, bas = 452;
      for (let i = 0; i < l; i++) { const px = x0 + i * pas, lisse = suivre(ligne, px), haut = lisse - relief * ((bruit(px * .05, d) - .5) + .8 * (bruit(px * .15, d + 3) - .5) + .55 * (bruit(px * .4, d + 7) - .5));
        for (let j = 0; j <= etages; j++) { const py = haut + (bas - haut) * j / etages, q = versMonde([d, (px - 836) * d / FOCALE], HAUT_OEIL + d * (HORIZON - py) / FOCALE); sommet(n, q, 18.125, teinte(px, py, Math.max(0, (py - lisse) / (bas - lisse)))); } }
      for (let i = 0; i < l - 1; i++) for (let j = 0; j < etages; j++) { const a = i * (etages + 1) + j, b = a + etages + 1; n.i.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); }
      const fini = finir(n); fini.vertexTint = 'smooth'; return fini;
    };
    const amas = (px, py, e, g) => lisser(.60, .74, bruit(px * e + g, py * e * 1.25) * .62 + bruit(px * e * 2.7 + 4, py * e * 3.1 + g) * .38);
    const futaie = () => ecranAccueil(FUTAIE_ACCUEIL, 74, -60, 1330, 2.4, 110, 26, (px, py, t) => {
      const f = .55 + .55 * bruit(px * .034, py * .040) + .42 * bruit(px * .17, py * .20), fut = lisser(.66, .72, bruit(px * .085 + 2.7, 1.3)) * lisser(.10, .30, t), or = amas(px, py, .055, 3) * (1 - .75 * t) * lisser(430, 900, px) + .35 * amas(px, py, .085, 9) * (1 - t), couvert = 1 - .86 * lisser(900, 1120, px);
      const droite = lisser(960, 1290, px), base = [.026 + .046 * droite, .021 + .033 * droite, .0075 + .026 * droite];
      return base.map((v, k) => v * f * (1 - .72 * fut) + or * couvert * [.62, .37, .020][k] * (.25 + .75 * bruit(px * .31, py * .35)));
    });
    const vallee01 = () => ecranAccueil(VALLEE_ACCUEIL, 108, 1060, 1900, 3, 60, 14, (px, py, t) => {
      const f = .82 + .34 * bruit(px * .06, py * .10) + .12 * bruit(px * .22, py * .3), brume = Math.exp(-(((px - 1290) / 170) ** 2)) * (1 - lisser(.0, .55, t));
      return [[.082, .045], [.066, .036], [.050, .027]].map((c, k) => (c[0] + (c[1] - c[0]) * lisser(0, .60, t)) * f + brume * [.085, .055, .026][k]);
    });
    const versant = () => ecranBoise(CRETE_CONDITIONS, 160, 880, 1720, 2.6, 16, 9, (px, py, t) => {
      const f = .88 + .24 * bruit(px * .09, py * .16), or = Math.exp(-(((px - 1505) / 95) ** 2)) * (1 - lisser(.05, .55, t));
      return [[92, 118, 92], [58, 76, 66], [44, 60, 54]].map((c, k) => (c[0] + (c[1] - c[0]) * lisser(0, .34, t) + (c[2] - c[1]) * lisser(.42, .95, t)) * f + or * [85, 45, 4][k]);
    });
    const rideau = () => ecranBoise(RIDEAU_CONDITIONS, 112, 880, 1720, 1.9, 44, 22, (px, py, t) => {
      const f = .78 + .30 * bruit(px * .05, py * .07) + .22 * bruit(px * .21, py * .26), or = lisser(.62, .80, bruit(px * .13 + 4, py * .17) * .6 + bruit(px * .33, py * .4) * .4) * (1 - .6 * t);
      return [[62, 92], [44, 70], [32, 57]].map((c, k) => (c[0] + (c[1] - c[0]) * lisser(.15, .95, t)) * f + or * [46, 24, 2][k]);
    });
    // Chaussée trempée de Conditions, peinte au pixel pour sa caméra fixe : le ciel, la voiture et les roues y sont renversés.
    const miroir = () => maille((px, py) => {
      const x = px + (bruit(px * .045, py * .21) - .5) * 24 + (bruit(px * .13 + 5, py * .6) - .5) * 9, y = py + (bruit(px * .028 + 7, py * .14) - .5) * 12;
      const u = Math.max(0, Math.min(17.999, (x - 940) / 40)), v = Math.max(0, Math.min(18.999, (y - 484) / 24)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
      const A = TEINTES_MOUILLE[j][i], B2 = TEINTES_MOUILLE[j][i + 1], C = TEINTES_MOUILLE[j + 1][i], D = TEINTES_MOUILLE[j + 1][i + 1];
      const c = [0, 1, 2, 3].map(k => (A[k] * (1 - fu) + B2[k] * fu) * (1 - fv) + (C[k] * (1 - fu) + D[k] * fu) * fv);
      // Bords nets de la maquette : capot rouge renversé, flanc rouge, soleils, filets d'or au ras des pneus.
      const oblique = py - .10 * (px - 1340), rouge = lisser(1262, 1318, x) * (1 - lisser(1378, 1402, x)) * lisser(722, 732, y - .10 * (x - 1340)) * (1 - lisser(758, 766, y)) * .75
        + lisser(1063, 1069, x) * (1 - lisser(1086, 1094, x)) * lisser(640, 656, y) * (1 - lisser(738, 752, y)) * .55;
      const soleil = 1.1 * bosse(1356, 24, x) * bosse(683, 13, y) + .95 * bosse(1483, 17, x) * bosse(711, 23, y) + .9 * bosse(1350, 25, x) * bosse(782, 18, y) + .40 * bosse(1347, 20, x) * bosse(838, 12, y)
        + .55 * bosse(1206, 4, x) * bosse(715, 34, y) + .40 * bosse(1123, 3, x) * bosse(690, 32, y) + .50 * bosse(1621, 5, x) * bosse(702, 34, y) + .60 * bosse(993, 9, x) * lisser(560, 600, y) * (1 - lisser(700, 790, y));
      for (let k = 0; k < 3; k++) c[k] += ([168, 42, 32][k] - c[k]) * Math.min(1, rouge);
      const strie = bruit(px * .021, oblique * .34), fin = bruit(px * .07 + 3, oblique * .9), grain = .80 + .26 * strie + .14 * fin, loin = lisser(660, 760, py), net = 1 - lisser(850, 905, py);
      const g = Math.max(goutte(px + py * .3, py, 6.2, 4.2, 3) * (1 - loin * .7), goutte(px - py * .2, py, 10.5, 7.2, 11) * loin) * (.45 + .55 * net);
      const raie = lisser(.70, .86, strie * .55 + bruit(px * .012 + 8, oblique * .55) * .45) * .55, e = c[3] * (.35 + .65 * lisser(25, 80, c[3])) * (1.5 * g + raie);
      const bas = 1 + .40 * lisser(800, 900, py) * lisser(1440, 1600, px);
      return ton([0, 1, 2].map(k => c[k] * grain * bas + e * [1.12, .92, .62][k] + soleil * (1.25 * lisser(.36, .70, strie * .5 + fin * .5) + .9 * g) * [50, 58, 40][k]));
    }, (px, py, p) => { if (px < 905 && py < 716 || px < 762 + 1.555 * (py - 731) && py < 846) return true; const q = versCamera(p[0], p[2]); return dansDroite(q) > -.02 || q[0] > profondeur(BORDURE, 836 + FOCALE * q[1] / q[0]) - .05; }, .0018, 690, 1790, 2.7, 500, 960, py => py < 560 ? 1 : 1.8);
    // Bord gauche de Conditions : ligne blanche, bitume, vibreur à bandes larges, terre et herbe, relevés sur la maquette 04.
    const bordConditions = () => maille((px, py) => {
      const t = py - 731, b = py - .04 * (px - 620) + (bruit(px * .11, 3.3) - .5) * 1.6, tr = (bruit(px * .16, py * .16) - .5) * 2.4;
      const strie = bruit(px * .035, py * .42), fin = bruit(px * .19 + 9, py * .33), fente = lisser(.66, .78, bruit(px * .048 + 2, py * .25 + 5) * .6 + fin * .4);
      const dans = (g, d) => lisser(g - 1.2, g + 1.2, px + tr) * (1 - lisser(d - 1.2, d + 1.2, px + tr));
      let c = [70, 53, 46].map(v => v * (.72 + .5 * strie));
      const poser = (teinte, f) => { for (let k = 0; k < 3; k++) c[k] += (teinte[k] - c[k]) * f; };
      poser([176, 141, 128].map(v => v * (.86 + .22 * strie) * (1 - .42 * fente)), dans(732 + 1.43 * t, 770 + 1.555 * t));
      const peint = dans(588 + t, 705 + 1.33 * t), blanc = lisser(732, 733, b) * (1 - lisser(758.4, 760, b)) + lisser(800, 801.6, b);
      poser(blanc > .5 ? [158, 122, 106].map(v => v * (.80 + .30 * strie) * (1 - .50 * fente) * (py < 760 ? .86 : 1)) : [122, 40, 24].map(v => v * (.72 + .42 * strie) * (1 - .30 * fente)), peint);
      poser([36, 26, 16], peint * Math.max(bosse(759.2, 1, b), bosse(800.8, 1, b)) * .55);
      const terre = 1 - lisser(584 + t, 592 + t, px + tr * 3); poser([70, 58, 20].map(v => v * (.55 + .8 * strie)), terre);
      const e = mouillee ? goutte(px, py, 10, 6.4, 5) * (1 - terre) * (peint > .5 ? .30 + .9 * bosse(26, 9, px - 705 - 1.33 * t + 40) : .5) : 0;
      return ton(c.map((v, k) => v + e * [150, 105, 66][k]));
    }, (px, py) => px > 782 + 1.555 * (py - 731), .0030, 330, 926, 1.75, 712, 842, () => 1.2);
    if (vallee && pieces) return [bord(-1), bord(1), versant(), rideau(), ouverte(), droite(), talusFond(), bordConditions(), ...(mouillee ? [miroir()] : [])];
    if (accueil && pieces) return [bord(-1), bord(1), ...(dore ? [futaie(), vallee01()] : []), colline(), ouverte(), ilot(), droite(), talusFond()];
    return [route, bord(-1), bord(1), ...(pieces ? [] : [vibreur(-1), vibreur(1)]), colline(), ...(vallee && mouillee ? [miroir()] : [])];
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
  B.ferroviewDecor = { construire, nappes, surChaussee, vueConditions: VUE_CONDITIONS, solConditions, branches, boiser, get affleurements() { return affleurements || []; }, get sapin() { return maillages?.sapin; }, maillage: nom => maillages?.[nom], enregistrer, teinte, ambiance, BUDGET };
})(globalThis.BITUME = globalThis.BITUME || {});
