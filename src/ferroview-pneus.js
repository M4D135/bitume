/* BITUME — pneus procéduraux réservés à la présentation FerroView.
   Aucune roue de course n'est lue ou modifiée. Le module reste inerte au chargement.
   Appeler enregistrer(FRender) avant FRender.create(), puis obtenir(type).
   Le modèle complet fournit les sommets du cadrage ; seules ses parties sont
   enregistrées et doivent être dessinées, dans leur repère commun. */
(function (B) {
  'use strict';

  const TYPES = Object.freeze(['slicks', 'inter', 'pluie', 'neige']);
  const ROLES = Object.freeze(['flanc', 'talon', 'roulement', 'paroi', 'fond']);
  const PREFIXE = 'bitume-ferroview-pneu-';
  const TAU = 2 * Math.PI, RAYON = .335, DEMI_BANDE = .168, DEMI_LARGEUR = .226;
  const modeles = Object.create(null), registres = new WeakMap();
  let formeAnneau = null, formeJante = null;
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  const doux = (a, b, x) => { const t = borner((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const entier = x => x - Math.floor(x);
  const unique = valeurs => [...new Set(valeurs.map(v => Math.round(v * 1e10) / 1e10))].sort((a, b) => a - b);
  const rayonBande = y => RAYON - .0075 * (y / DEMI_BANDE) ** 2;

  // La coupe se poursuit jusqu'à la paroi intérieure : ni disque qui bouche le
  // trou, ni cylindre plat aux épaules. Les deux lèvres sont faites de gomme.
  const COTE = [
    [.182, .325, 'roulement', .8], [.200, .311, 'flanc', .3],
    [.218, .285, 'flanc', 0], [.226, .252, 'flanc', 0],
    [.222, .222, 'flanc', 0], [.213, .193, 'flanc', 0],
    [.211, .181, 'talon', 0], [.213, .175, 'talon', 0],
    [.207, .169, 'talon', 0], [.194, .172, 'flanc', 0]
  ];
  const RAINURES_INTER = Object.freeze([-.112, -.056, 0, .056, .112]);

  function abscisses(type) {
    const n = type === 'slicks' ? 12 : type === 'inter' ? 8 : 12;
    const y = Array.from({ length: n + 1 }, (_, j) => -DEMI_BANDE + 2 * DEMI_BANDE * j / n);
    if (type === 'inter') for (const centre of RAINURES_INTER)
      for (const f of [-1, -.65, -.35, 0, .35, .65, 1]) y.push(centre + .0055 * f);
    if (type === 'pluie') y.push(-.010, -.0065, -.0025, .0025, .0065, .010);
    if (type === 'neige') {
      y.length = 0;
      for (let j = 0; j < 6; j++) for (const f of [0, .15, .27, .5, .73, .85])
        y.push(-DEMI_BANDE + 2 * DEMI_BANDE * (j + f) / 6);
      y.push(DEMI_BANDE);
    }
    return unique(y);
  }

  function angles(type) {
    if (type === 'slicks' || type === 'inter') return Array.from({ length: 128 }, (_, j) => TAU * j / 128);
    const n = type === 'pluie' ? 22 : 32;
    const phases = type === 'pluie' ? [0, .035, .075, .11, .5, .89, .925, .965]
      : [0, .12, .20, .35, .5, .65, .80, .88];
    return Array.from({ length: n }, (_, j) => phases.map(p => TAU * (j + p) / n)).flat();
  }

  // Les angles sont déformés dans la largeur, pas les seuls pigments. Les
  // chevrons Pluie dessinent des courbes et leurs moitiés se décalent légèrement.
  function decalage(type, y) {
    const u = borner(y / DEMI_BANDE, -1, 1);
    if (type === 'pluie') return (.180 * (Math.sqrt(u * u + .12) - Math.sqrt(.12))
      + .036 * u * u - .029 * u ** 4 + .005 * Math.sign(u) * doux(0, .16, Math.abs(u))) / RAYON;
    if (type === 'neige') {
      const q = borner((u + 1) * 3, 0, 6 - 1e-9), j = Math.floor(q), t = q - j;
      const centre = (j % 2) * .5;
      const phase = t < .2 && j > 0 ? .25 + (centre - .25) * doux(0, .2, t)
        : t > .8 && j < 5 ? centre + (.25 - centre) * doux(.8, 1, t) : centre;
      return TAU / 32 * phase;
    }
    return 0;
  }

  // Profondeur réelle de la sculpture. La surface reste une seule peau fermée :
  // aucun fond caché sous un second cylindre et aucun pavé coplanaire superposé.
  function sculpture(type, y, angle) {
    if (type === 'slicks') return { creux: 0, profondeur: 0 };
    if (type === 'inter') {
      let creux = 0;
      for (const centre of RAINURES_INTER) creux = Math.max(creux, 1 - doux(.35, 1, Math.abs(y - centre) / .0055));
      return { creux, profondeur: .010 * creux };
    }
    if (type === 'pluie') {
      const phase = entier(angle * 22 / TAU), distance = Math.min(phase, 1 - phase);
      const v = 1 - doux(.035, .11, distance), central = 1 - doux(.0025, .0065, Math.abs(y));
      const profondeur = Math.max(.017 * v, .012 * central);
      return { creux: profondeur / .017, profondeur };
    }
    const largeur = 2 * DEMI_BANDE / 6, longueur = TAU * RAYON / 32;
    const cellule = borner((y + DEMI_BANDE) / largeur, 0, 6 - 1e-9), colonne = Math.floor(cellule);
    // Les deux colonnes extérieures se prolongent sur l'épaule. Leur bord est
    // arrondi par le profil et l'atténuation, pas coupé par un joint annulaire.
    const minimum = colonne === 0 ? -largeur : -(largeur - .014) / 2,
      maximum = colonne === 5 ? largeur : (largeur - .014) / 2;
    const x = Math.abs((entier(cellule) - .5) * largeur - (minimum + maximum) / 2);
    const z = Math.abs((entier(angle * 32 / TAU) - .5) * longueur);
    // Distance à un rectangle aux coins arrondis dans la bande déroulée. Le
    // biseau rejoint réellement le fond : les arêtes prennent la lumière.
    const coin = .0055, qx = x - (maximum - minimum) / 2 + coin,
      qz = z - (longueur - .016) / 2 + coin;
    const distance = Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - coin;
    const creux = doux(-.0045, 0, distance);
    return { creux, profondeur: .020 * creux };
  }

  function construire(type) {
    const C = B.carene;
    if (!C?.lisser || !C?.normaliser) throw new Error('FerroView pneus : charger carene.js avant de créer les formes.');
    const lignes = abscisses(type).map(y => ({ y, r: rayonBande(y), role: 'roulement', sculpture: 1 }));
    const cote = (p, signe) => ({ y: p[0] * signe, r: p[1], role: p[2], sculpture: p[3] });
    lignes.push(...COTE.map(p => cote(p, 1)), { y: .07, r: .171, role: 'flanc', sculpture: 0 },
      { y: -.07, r: .171, role: 'flanc', sculpture: 0 }, ...COTE.slice().reverse().map(p => cote(p, -1)));
    const tour = angles(type), grille = lignes.map(ligne => tour.map(a => {
      const s = sculpture(type, borner(ligne.y, -DEMI_BANDE, DEMI_BANDE), a);
      const r = ligne.r - s.profondeur * ligne.sculpture, t = a + decalage(type, ligne.y);
      return { p: [r * Math.cos(t), ligne.y, r * Math.sin(t)], creux: s.creux * ligne.sculpture };
    }));
    const faces = [], roles = [];
    function triangle(a, b, c, debut, fin) {
      faces.push([a.p, b.p, c.p]);
      let role = debut.role === 'talon' || fin.role === 'talon' ? 'talon' : 'flanc';
      if (debut.sculpture > 0 && fin.sculpture > 0) {
        const creux = (a.creux + b.creux + c.creux) / 3;
        role = creux > .72 ? 'fond' : creux > .035 ? 'paroi' : 'roulement';
      }
      roles.push(role);
    }
    for (let i = 0; i < lignes.length; i++) for (let j = 0; j < tour.length; j++) {
      const k = (i + 1) % lignes.length, q = (j + 1) % tour.length;
      const a = grille[i][j], b = grille[k][j], c = grille[k][q], d = grille[i][q];
      triangle(a, b, c, lignes[i], lignes[k]); triangle(a, c, d, lignes[i], lignes[k]);
    }
    // La normale suit le vrai relief. Un grain d'un pixel demanderait un
    // matériau à fréquence locale contrôlée ; on ne le remplace pas ici par
    // des facettes de pigment ou des normales aléatoires de grande amplitude.
    const lisses = C.lisser(faces, 75);
    if (lisses.length !== faces.length) throw new Error('FerroView pneus : triangle dégénéré dans ' + type + '.');
    const n = C.normaliser(lisses, { lo: [-RAYON, -DEMI_LARGEUR, -RAYON], hi: [RAYON, DEMI_LARGEUR, RAYON] });
    const centre = Object.freeze(n.centre), taille = Object.freeze(n.taille), groupes = Object.fromEntries(ROLES.map(r => [r, []]));
    n.triangles.forEach((tri, i) => groupes[roles[i]].push(tri));
    const parties = Object.freeze(ROLES.filter(role => groupes[role].length).map(role => Object.freeze({
      nom: PREFIXE + type + '-' + role, role, centre, taille, tri: groupes[role], triangles: groupes[role].length
    })));
    return Object.freeze({ type, centre, taille, tri: n.triangles, triangles: n.triangles.length, parties });
  }

  function obtenir(type) {
    if (!TYPES.includes(type)) return null;
    return modeles[type] || (modeles[type] = construire(type));
  }

  // Tore continu dans XY, normale d'ensemble +Z. Le modèle garde un diamètre
  // nominal de 1 et une section de .014 ; la scène choisit l'ellipse et son
  // épaisseur. Un même maillage peut servir au cœur et au halo transparent.
  function anneau() {
    if (formeAnneau) return formeAnneau;
    if (!B.carene?.normaliser) throw new Error('FerroView pneus : charger carene.js avant l’anneau.');
    const rayon = .493, tube = .007, tour = 128, section = 6, triangles = [];
    const grille = Array.from({ length: tour }, (_, i) => Array.from({ length: section }, (_, j) => {
      const a = TAU * i / tour, b = TAU * j / section, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      return { p: [(rayon + tube * cb) * ca, (rayon + tube * cb) * sa, tube * sb], n: [cb * ca, cb * sa, sb] };
    }));
    for (let i = 0; i < tour; i++) for (let j = 0; j < section; j++) {
      const k = (i + 1) % tour, q = (j + 1) % section, a = grille[i][j], b = grille[k][j], c = grille[k][q], d = grille[i][q];
      triangles.push([a.p, b.p, c.p, a.n, b.n, c.n], [a.p, c.p, d.p, a.n, c.n, d.n]);
    }
    const n = B.carene.normaliser(triangles, { lo: [-.5, -.5, -.007], hi: [.5, .5, .007] });
    return (formeAnneau = Object.freeze({ nom: PREFIXE + 'selection', role: 'selection',
      centre: Object.freeze(n.centre), taille: Object.freeze(n.taille), tri: n.triangles, triangles: n.triangles.length }));
  }

  // Jante de présentation, commune aux quatre gommes : lèvre polie, puits sombre
  // à deux gradins, voile et moyeu. Elle vit dans le repère du pneu (axe Y) et
  // reste sous la lèvre de gomme ; seul le côté montré (+Y) est construit.
  const COUPE_JANTE = Object.freeze([[.206, .1705], [.211, .1765], [.215, .1745], [.2135, .1660], [.206, .1590], [.194, .1560],
    [.150, .1510], [.146, .1430], [.096, .1390], [.092, .1290], [.056, .1230], [.048, .1120], [.052, .0700], [.064, .0520],
    [.090, .0500], [.096, .0440], [.096, .0220], [.104, .0180], [.104, .0012]].map(Object.freeze));
  function jante() {
    if (formeJante) return formeJante;
    if (!B.carene?.lisser || !B.carene?.normaliser) throw new Error('FerroView pneus : charger carene.js avant la jante.');
    const tour = 80, faces = [], point = ([y, r], j) => [r * Math.cos(TAU * j / tour), y, r * Math.sin(TAU * j / tour)];
    for (let i = 0; i + 1 < COUPE_JANTE.length; i++) for (let j = 0; j < tour; j++) {
      const a = point(COUPE_JANTE[i], j), b = point(COUPE_JANTE[i + 1], j), c = point(COUPE_JANTE[i + 1], (j + 1) % tour), d = point(COUPE_JANTE[i], (j + 1) % tour);
      faces.push([a, b, c], [a, c, d]);
    }
    const n = B.carene.normaliser(B.carene.lisser(faces, 38), { lo: [-RAYON, -DEMI_LARGEUR, -RAYON], hi: [RAYON, DEMI_LARGEUR, RAYON] });
    return (formeJante = Object.freeze({ nom: PREFIXE + 'jante', role: 'jante', centre: Object.freeze(n.centre), taille: Object.freeze(n.taille),
      tri: n.triangles, triangles: n.triangles.length }));
  }

  function enregistrer(registre = globalThis.FRender || globalThis.window?.FRender) {
    if (!registre || typeof registre.forme !== 'function') return null;
    let connus = registres.get(registre);
    if (!connus) { connus = new Set(); registres.set(registre, connus); }
    const catalogue = {};
    for (const type of TYPES) {
      const modele = catalogue[type] = obtenir(type);
      for (const partie of modele.parties) if (!connus.has(partie.nom)) {
        registre.forme(partie.nom, partie.tri); connus.add(partie.nom);
      }
    }
    const cercle = anneau();
    if (!connus.has(cercle.nom)) { registre.forme(cercle.nom, cercle.tri); connus.add(cercle.nom); }
    const roue = jante();
    if (!connus.has(roue.nom)) { registre.forme(roue.nom, roue.tri); connus.add(roue.nom); }
    return Object.freeze(catalogue);
  }

  function compter() {
    const parType = Object.fromEntries(TYPES.map(type => {
      const m = obtenir(type);
      return [type, { triangles: m.triangles, formes: m.parties.length,
        parRole: Object.fromEntries(m.parties.map(p => [p.role, p.triangles])) }];
    }));
    const pneus = { triangles: Object.values(parType).reduce((n, m) => n + m.triangles, 0),
      formes: Object.values(parType).reduce((n, m) => n + m.formes, 0) };
    const cercle = anneau();
    const roue = { triangles: jante().triangles, formes: 1 };
    return { parType, pneus, anneau: { triangles: cercle.triangles, formes: 1 }, jante: roue,
      triangles: pneus.triangles + cercle.triangles + roue.triangles, formes: pneus.formes + 1 + roue.formes };
  }

  B.ferroviewPneus = Object.freeze({ TYPES, ROLES, PREFIXE, obtenir, anneau, jante, enregistrer, compter });
})(globalThis.BITUME = globalThis.BITUME || {});
