/* BITUME — roues avant du poste, entièrement procédurales, sans inscription.
   Géométrie LOCALE en mètres : origine = axe de roue, axe de rotation z.
   Poser roue-g à [1.35,.29,-.85], roue-d à [1.35,.29,.85] après rotation.
   Enveloppe immuable : rayon .29, largeur .28 ; aucun décalage caméra ici.
   Les reliefs sont compris dans cette enveloppe. Une pièce = une matière.
   La caméra imposée projette le sommet au mieux à 632.798 px, pas à 625.
   Les repères incompatibles sont mesurés explicitement dans le test associé. */
(function (B) {
  'use strict';

  const TAU = 2 * Math.PI, TOUR = 80;
  const GOMME = [.030, .027, .025], ALUMINIUM = [.48, .51, .54];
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
  const couronne = z => .29 - .0018 * (z / .1) ** 2;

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

  function coupeGomme() {
    const p = [
      [-.111, .162], [-.118, .168], [-.124, .175],
      [-.129, .194], [-.127, .207], [-.129, .220],
      [-.131, .226], [-.1322, .227], [-.132, .228],
      [-.137, .249], [-.14, .2697], [-.138, .2731],
      [-.134, .280, 'moulage-exterieur'], [-.132, .2828, 'moulage-exterieur'],
      [-.129, .2838, 'moulage-exterieur'], [-.126, .2838],
      [-.119, .286], [-.1, couronne(-.1), 'corps', [1, -.036]]
    ];
    const bande = [0];
    for (const z of [-.052, .006, .054]) for (const d of [-.0014, -.000925, -.00045, .00045, .000925, .0014]) bande.push(z + d);
    bande.sort((a, b) => a - b);
    for (const z of bande) {
      let creux = 0, pente = 0;
      for (const s of [-.052, .006, .054]) {
        const distance = Math.abs(z - s);
        if (distance < .0014) {
          const t = Math.min(1, (.0014 - distance) / .00095);
          creux = .00042 * t * t * (3 - 2 * t);
          pente = -.00042 * 6 * t * (1 - t) * Math.sign(z - s) / .00095;
        }
      }
      // Tangente exacte du sillon : la normale redevient celle de la bande
      // aux deux lèvres, au lieu d'étaler l'ombre sur toute sa largeur.
      p.push([z, couronne(z) - creux, 'corps', [1, .36 * z + pente]]);
    }
    p.push([.1, couronne(.1), 'corps', [1, .036]], [.113, .2848],
      [.123, .2790, 'moulage-interieur'], [.1245, .2791, 'moulage-interieur'],
      [.126, .2774, 'moulage-interieur'], [.127, .2755],
      [.134, .270], [.14, .2573], [.138, .247],
      [.136, .240], [.1369, .239], [.135, .238],
      [.129, .224], [.126, .210], [.127, .195],
      [.124, .175], [.118, .168], [.111, .162],
      [.091, .160], [-.091, .160]);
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

      // Le passage sur la piste polit le sommet du pneu. Les flancs et
      // les bourrelets conservent le grain et le lustre du caoutchouc brut.
      // Les anneaux partagent les mêmes positions et normales à la limite.
      const coupe = coupeGomme();
      for (let i=0; i<coupe.length-1; i++) {
        const a=coupe[i], b=coupe[i+1];
        if (a[1]>.28 && b[1]>.28 && a[0]>=-.126 && b[0]<=.123) a[2]='bande-contact';
      }
      const peau = revolution(coupe);
      for (const role of Object.keys(peau)) piece(role === 'corps' ? 'carcasse' : role, peau[role], role === 'bande-contact' ? 7 : 7.25, GOMME);

      // Fût, retour du talon et lèvres usinées : la gorge reste ouverte.
      const jante = revolution([
        [-.115, .156], [-.119, .165, 'rebords-polis'], [-.116, .169, 'rebords-polis'],
        [-.112, .171, 'rebords-polis'], [-.108, .169, 'rebords-polis'], [-.104, .164],
        [-.080, .159], [.080, .159], [.104, .164, 'rebords-polis'],
        [.108, .169, 'rebords-polis'], [.112, .171, 'rebords-polis'],
        [.116, .169, 'rebords-polis'], [.119, .165], [.115, .156], [.080, .152], [-.080, .152]
      ], 72);
      piece('jante', jante.corps, 1.125, ALUMINIUM);
      piece('rebords-polis', jante['rebords-polis'], 1.25, [.66, .69, .72]);
      // Voile en cuvette : centre à 169 mm sous la lèvre intérieure.
      piece('voile-profond', revolution([
        [-.063, .042], [-.061, .059], [-.025, .119], [.009, .151], [.013, .157],
        [.021, .153], [.017, .149], [-.018, .118], [-.055, .058], [-.057, .042]
      ], 72).corps, 1.125, [.36, .38, .40]);
      piece('moyeu', revolution([
        [-.065, .024], [-.065, .043], [-.061, .049], [.042, .049], [.048, .043], [.048, .024]
      ], 48).corps, 1.125, [.25, .27, .29]);
      piece('rondelle', revolution([
        [.047, .020], [.047, .034], [.049, .036], [.052, .034], [.052, .020]
      ], 48).corps, 1.25, [.52, .55, .58]);
      piece('ecrou-central', revolution([
        [.052, 0], [.052, .024], [.055, .028], [.070, .028], [.074, .023], [.074, 0]
      ], 6).corps, 1.125, [.42, .44, .46]);

      const grains = [], peluches = [];
      function support(z, a) {
        // Intersection avec la vraie peau polygonale, épaules comprises :
        // les aspérités ne flottent pas au-dessus d'un cercle analytique.
        let r = 0;
        for (let i = 0; i < coupe.length; i++) {
          const u = coupe[i], v = coupe[(i + 1) % coupe.length];
          if (z < Math.min(u[0], v[0]) || z > Math.max(u[0], v[0])) continue;
          const t = u[0] === v[0] ? 0 : (z - u[0]) / (v[0] - u[0]);
          r = Math.max(r, u[1] + t * (v[1] - u[1]));
        }
        const angle = a % (TAU / TOUR) - Math.PI / TOUR;
        return r * Math.cos(Math.PI / TOUR) / Math.cos(angle);
      }
      for (let i = 0; i < 440; i++) {
        const a = TAU * fraction(i, sel), z = (fraction(i, sel + 1) < .5 ? -1 : 1) * (.030 + .061 * fraction(i, sel + 2));
        let r = support(z, a);
        // Éviter les trois rainures : aucun caillou ne les bouche.
        if ([-.052, .006, .054].some(s => Math.abs(z - s) < .003)) continue;
        const relief = Math.min(.00065, (.29 - r) * .75);
        const n = [Math.cos(a), Math.sin(a), 0], t = [-Math.sin(a), Math.cos(a), 0];
        r += relief * .18;
        grain(grains, [r * n[0], r * n[1], z], [t, [0, 0, 1], n],
          [.0008 + .0013 * fraction(i, sel + 3), .00045 + .0007 * fraction(i, sel + 4), relief]);
      }
      // Petites peluches de gomme étirées sur les deux épaules : des reliefs
      // noyés dans le profil, de 0,3 à 0,8 mm, jamais des picots flottants.
      for (let i = 0; i < 62; i++) {
        const a = TAU * fraction(i, sel + 7), interieur = i % 2 === 0;
        const z = interieur ? .123 + .003 * fraction(i, sel + 8) : -.130 - .003 * fraction(i, sel + 8);
        const r = support(z, a);
        const n = [Math.cos(a) * .72, Math.sin(a) * .72, interieur ? .6939740629 : -.6939740629];
        const normal = unitaire(n), t = [-Math.sin(a), Math.cos(a), 0], l = croix(normal, t);
        const centre = [r * Math.cos(a), r * Math.sin(a), z];
        const longueur = .0028 + .0022 * fraction(i, sel + 9);
        grain(peluches, centre, [t, l, normal], [longueur, .0009, .0006]);
      }
      piece('grains-usure', grains, 7.25, GOMME);
      piece('peluches-epaule', peluches, 7.25, GOMME);
    }
    return pieces;
  }

  B.poste = B.poste || {};
  B.poste.pneus = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
