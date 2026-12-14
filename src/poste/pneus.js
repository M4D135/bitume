/* BITUME — roues avant du poste, entièrement procédurales, sans inscription.
   Géométrie LOCALE en mètres : origine = axe de roue, axe de rotation z.
   Poser roue-g à [1.35,.29,-.85], roue-d à [1.35,.29,.85] après rotation.
   Enveloppe immuable : rayon .29, largeur .28 ; aucun décalage caméra ici.
   Les reliefs sont compris dans cette enveloppe. Une pièce = une matière.
   12 000 triangles pour la paire, dont 6 000 par groupe articulable.
   La caméra imposée projette le sommet au mieux à 632.798 px, pas à 625.
   Les repères incompatibles sont mesurés explicitement dans le test associé. */
(function (B) {
  'use strict';

  const TAU = 2 * Math.PI, TOUR = 64;
  const GOMME = [.030, .027, .025], ALUMINIUM = [.18, .19, .20];
  const soustraire = (a, b) => a.map((v, i) => v - b[i]);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const fraction = (i, sel) => {
    let h = Math.imul(i + 1, 0x45d9f3b) ^ sel;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  function ajouter(tri, a, b, c, na, nb, nc) {
    const face = croix(soustraire(b, a), soustraire(c, a));
    if (Math.hypot(...face) > 1e-14) tri.push([a, b, c, na, nb, nc]);
  }

  // Révolution d'une coupe FERMÉE (z, rayon, rôle du segment suivant).
  // Ses normales sont les bissectrices de la coupe : un filet garde son relief,
  // sans facettes autour du tour ni lissage traversant une paroi opposée.
  function revolution(profil, tour = TOUR) {
    const m = profil.length, anneaux = [], normales = [], lots = {};
    for (let i = 0; i < m; i++) {
      const a = profil[(i + m - 1) % m], b = profil[i], c = profil[(i + 1) % m];
      let n;
      if (b[3]) n = unitaire(b[3]);
      else if (b[1] === 0) n = [0, -Math.sign(c[1] - a[1])];
      else {
        const avant = unitaire([b[0] - a[0], a[1] - b[1]]);
        const apres = unitaire([c[0] - b[0], b[1] - c[1]]);
        n = unitaire([avant[0] + apres[0], avant[1] + apres[1]]);
      }
      anneaux.push(Array.from({ length: tour }, (_, j) => {
        const t = TAU * j / tour;
        return [b[1] * Math.cos(t), b[1] * Math.sin(t), b[0]];
      }));
      normales.push(Array.from({ length: tour }, (_, j) => {
        const t = TAU * j / tour;
        return [n[0] * Math.cos(t), n[0] * Math.sin(t), n[1]];
      }));
    }
    for (let i = 0; i < m; i++) {
      const k = (i + 1) % m, role = profil[i][2] || 'corps';
      const tri = lots[role] || (lots[role] = []);
      for (let j = 0; j < tour; j++) {
        const q = (j + 1) % tour, a = anneaux[i], b = anneaux[k], na = normales[i], nb = normales[k];
        ajouter(tri, a[j], a[q], b[q], na[j], na[q], nb[q]);
        ajouter(tri, a[j], b[q], b[j], na[j], nb[q], nb[j]);
      }
    }
    return lots;
  }

  // Les sommets d'un petit octaèdre arrondi portent les normales de
  // l'ellipsoïde, et non une normale constante par facette.
  function grain(tri, centre, axes, tailles) {
    const points = [], normes = [];
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
      points.push(centre.map((v, k) => v + s * tailles[i] * axes[i][k]));
      normes.push(axes[i].map(v => s * v));
    }
    for (let a = 0; a < 2; a++) for (let b = 2; b < 4; b++) for (let c = 4; c < 6; c++) {
      const face = croix(soustraire(points[b], points[a]), soustraire(points[c], points[a]));
      if (produit(face, soustraire(points[a], centre)) > 0)
        ajouter(tri, points[a], points[b], points[c], normes[a], normes[b], normes[c]);
      else ajouter(tri, points[a], points[c], points[b], normes[a], normes[c], normes[b]);
    }
  }

  function coupeGomme(cote) {
    // Coupes gauche et droite relevées séparément : mêmes axe, rayon et largeur.
    // La couronne reste lisse ; les deux lignes de moulage sont submillimétriques.
    const p = cote === 'g' ? [
      [-0.111, 0.162],
      [-0.121, 0.175048],
      [-0.133, 0.209449],
      [-0.14, 0.256897],
      [-0.14, 0.28418],
      [-0.137, 0.286973],
      [-0.132, 0.288371],
      [-0.1308, 0.288499],
      [-0.1303, 0.288592],
      [-0.1298, 0.288615],
      [-0.115, 0.289371],
      [-0.07245, 0.2897],
      [0, 0.29],
      [0.061643, 0.289],
      [0.097846, 0.282172],
      [0.109306, 0.272386],
      [0.113335, 0.272191],
      [0.113687, 0.272484],
      [0.114128, 0.271604],
      [0.117239, 0.258687],
      [0.14, 0.225417],
      [0.139, 0.210731],
      [0.133, 0.193375],
      [0.128, 0.179356],
      [0.121, 0.168675],
      [0.111, 0.162],
      [0.091, 0.16],
      [-0.091, 0.16]
    ] : [
      [-0.111, 0.162],
      [-0.121, 0.170542],
      [-0.133, 0.193061],
      [-0.14, 0.224122],
      [-0.14, 0.241983],
      [-0.124904, 0.265031],
      [-0.120346, 0.276555],
      [-0.119252, 0.278331],
      [-0.118796, 0.279687],
      [-0.11834, 0.279748],
      [-0.104847, 0.285337],
      [-0.066053, 0.289],
      [0, 0.29],
      [0.065245, 0.289],
      [0.103563, 0.287532],
      [0.115692, 0.284447],
      [0.116251, 0.284386],
      [0.116625, 0.284478],
      [0.117091, 0.284201],
      [0.124089, 0.280129],
      [0.14, 0.271516],
      [0.139, 0.244713],
      [0.133, 0.215254],
      [0.128, 0.191459],
      [0.121, 0.173331],
      [0.111, 0.162],
      [0.091, 0.16],
      [-0.091, 0.16]
    ];
    p[7][2] = p[8][2] = 'moulage-exterieur';
    p[16][2] = p[17][2] = 'moulage-interieur';
    return p;
  }

  function creer(options) {
    // Les options d'assemblage ne changent ni les cotes, ni le repère local.
    // La rotation et la translation appartiennent à l'instance du groupe.
    const pieces = [];
    for (const cote of ['g', 'd']) {
      const miroir = cote === 'g' ? 1 : -1;
      const sel = cote === 'g' ? 0x419a53 : 0x730d91;
      function piece(nom, tri, mat, couleur) {
        if (!tri.length) return;
        // Réflexion de la roue droite : inverser aussi l'ordre des coins.
        if (miroir < 0) tri = tri.map(t => [t[0], t[2], t[1], t[3], t[5], t[4]].map(v => [v[0], v[1], -v[2]]));
        pieces.push({ nom: 'pneu-' + cote + '-' + nom, tri, mat, couleur: couleur.slice(), groupe: 'roue-' + cote });
      }

      const coupe = coupeGomme(cote), peau = revolution(coupe);
      for (const role of Object.keys(peau)) piece(role === 'corps' ? 'carcasse' : role, peau[role], 7.25, GOMME);

      // Fût, retour du talon et lèvres usinées : la gorge reste ouverte.
      const jante = revolution([
        [-.115, .156], [-.119, .165, 'rebords-polis'], [-.116, .169, 'rebords-polis'],
        [-.112, .171, 'rebords-polis'], [-.108, .169, 'rebords-polis'], [-.104, .164],
        [-.080, .159], [.080, .159], [.104, .164, 'rebords-polis'],
        [.108, .169, 'rebords-polis'], [.112, .171, 'rebords-polis'],
        [.116, .169, 'rebords-polis'], [.119, .165], [.115, .156], [.080, .152], [-.080, .152]
      ], 40);
      piece('jante', jante.corps, 1.125, ALUMINIUM);
      piece('rebords-polis', jante['rebords-polis'], 1.25, [.66, .69, .72]);
      // Voile peint mat, en cuvette : centre à 169 mm sous la lèvre intérieure.
      // Le rebord reste poli ; l'intérieur sombre ne remplit pas la roue de chrome.
      piece('voile-profond', revolution([
        [-.063, .042], [-.061, .059], [-.025, .119], [.009, .151], [.013, .157],
        [.021, .153], [.017, .149], [-.018, .118], [-.055, .058], [-.057, .042]
      ], 24).corps, 7, [.018, .019, .020]);
      piece('moyeu', revolution([
        [-.065, .024], [-.065, .043], [-.061, .049], [.042, .049], [.048, .043], [.048, .024]
      ], 20).corps, 1.125, [.12, .13, .14]);
      piece('rondelle', revolution([
        [.047, .020], [.047, .034], [.049, .036], [.052, .034], [.052, .020]
      ], 20).corps, 1.25, [.28, .30, .32]);
      piece('ecrou-central', revolution([
        [.052, 0], [.052, .024], [.055, .028], [.070, .028], [.074, .023], [.074, 0]
      ], 6).corps, 1.125, [.42, .44, .46]);

      const grains = [], peluches = [];
      function support(z, a) {
        // Intersection avec la peau polygonale : les aspérités y sont ancrées,
        // sans flotter au-dessus du cercle analytique ni remplir la couronne.
        let r = 0, pente = 0;
        for (let i = 0; i < coupe.length; i++) {
          const u = coupe[i], v = coupe[(i + 1) % coupe.length];
          if (z < Math.min(u[0], v[0]) || z > Math.max(u[0], v[0])) continue;
          const t = u[0] === v[0] ? 0 : (z - u[0]) / (v[0] - u[0]);
          const rayon = u[1] + t * (v[1] - u[1]);
          if (rayon > r) {
            r = rayon;
            pente = u[0] === v[0] ? 0 : (v[1] - u[1]) / (v[0] - u[0]);
          }
        }
        const angle = a % (TAU / TOUR) - Math.PI / TOUR;
        const facteur = Math.cos(Math.PI / TOUR) / Math.cos(angle);
        return { r: r * facteur, pente: pente * facteur };
      }
      for (let i = 0; i < 14; i++) {
        const a = TAU * fraction(i, sel);
        const bord = coupe[fraction(i, sel + 1) < .5 ? 7 : 16][0];
        const z = bord * (.80 + .14 * fraction(i, sel + 2));
        const { r, pente } = support(z, a);
        const relief = Math.min(.00035, (.29 - r) * .45);
        const n = unitaire([Math.cos(a), Math.sin(a), -pente]);
        const t = [-Math.sin(a), Math.cos(a), 0], l = croix(n, t);
        const centre = [r * Math.cos(a), r * Math.sin(a), z].map((v, k) => v + .1 * relief * n[k]);
        grain(grains, centre, [t, l, n],
          [.0012 + .0015 * fraction(i, sel + 3), .0003 + .0003 * fraction(i, sel + 4), relief]);
      }
      // Quelques peluches seulement, tangentes à la vraie épaule de chaque
      // coupe, et noyées dans sa surface : relief de 0,25 mm, sans picots.
      for (let i = 0; i < 7; i++) {
        const a = TAU * fraction(i, sel + 7);
        const bord = coupe[i % 2 === 0 ? 16 : 7][0];
        const z = bord - Math.sign(bord) * (.0004 + .0006 * fraction(i, sel + 8));
        const { r, pente } = support(z, a);
        const n = unitaire([Math.cos(a), Math.sin(a), -pente]);
        const t = [-Math.sin(a), Math.cos(a), 0], l = croix(n, t);
        grain(peluches, [r * Math.cos(a), r * Math.sin(a), z], [t, l, n],
          [.0017 + .0015 * fraction(i, sel + 9), .0005, .00025]);
      }
      piece('grains-usure', grains, 7.25, GOMME);
      piece('peluches-epaule', peluches, 7.25, GOMME);
    }
    return pieces;
  }

  B.poste = B.poste || {};
  B.poste.pneus = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
