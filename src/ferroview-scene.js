/* BITUME — présentation FerroView sur le renderer FERRO principal, réservée à l'essai URL. */
(function (B) {
  'use strict';
  // Pigments réservés aux pneus exposés dans le menu : flancs, trois zones
  // du sommet, puis fond des rainures. Ni émission, ni lumière ajoutée à la course.
  const TEINTES_PNEUS = Object.freeze([.06, .15, .175, .20, .012].map(v => Object.freeze([v, v, v])));
  const G = () => B.ferroviewGeometrie;
  const COULEURS = Object.freeze({ graphite: [.285, .188, .132], graphiteMenu: [.270, .170, .110], clair: [.235, .132, .070], ambre: [1, .30, .026], bord: [.90, .60, .36], chant: [.060, .045, .036], dessous: [.200, .130, .088], dessousClair: [.240, .140, .075], pneu: [.033, .030, .025] });
  const AMBIANCE = Object.freeze({ sunDirection: [-.75, .22, -.65], sunColor: [3.0, 1.70, .72], ambient: [.16, .145, .12],
    skyTop: [.07, .10, .12], skyBottom: [.52, .38, .20], fog: [.22, .19, .12], fogDensity: .0014, wind: 0,
    outdoorZones: [{ x: 0, z: 0, w: 320, d: 320 }] });
  // Lumière des maquettes : soleil bas et doré derrière les arbres, ombres ouvertes par un fond chaud. Accueil, Circuit et
  // Réglages la gardent toujours ; Conditions la reprend au crépuscule et suit sinon le moment choisi.
  // Soleil de la maquette 01 : posé dans les feuilles à (1555, 50) pour la caméra fixe de l'Accueil.
  const LUMIERE = Object.freeze({ sunDirection: [-.8632, .2146, -.6437], sunColor: [4.34, 2.48, 1.18], ambient: [.240, .230, .254],
    skyTop: [.34, .36, .43], skyBottom: [1.55, .97, .59], fog: [.23, .172, .118], fogDensity: .00015, night: 0 });
  // Sur l'accueil, la voûte filtre le soleil. Le ciel débouche la gomme et les creux du capot.
  const LUMIERE_ACCUEIL = Object.freeze({ ...LUMIERE, sunColor: [3.7324, 2.1672, 1.0836], ambient: [.2688, .2677, .3035] });
  // Objectif des maquettes : la voiture est nette de la dérive avant à l'aileron arrière, la forêt part en disques dorés derrière
  // elle, les creux se ferment en noir et la lumière vive déborde un peu. Distances en mètres, flous en fraction de hauteur.
  const OPTIQUE = Object.freeze({
    accueil: Object.freeze({ net: [3.2, 9.2], lointain: .0036, avant: .0018, contact: { force: 1.12, court: .075, ample: .44, limite: 60 }, halo: .0095, courbe: .128, saturation: 1.05, grain: .014 }),
    titre: Object.freeze({ net: [3.2, 9.2], lointain: .0036, avant: .0018, contact: { force: .75, court: .075, ample: .44, limite: 60 }, halo: .011, courbe: .105, saturation: 1.04, grain: .014 }),
    pilotage: Object.freeze({ net: [4.0, 10.6], lointain: .0032, avant: .0030, contact: { force: 1, court: .06, ample: .42, limite: 60 }, halo: .012, courbe: .15, saturation: 1.03, grain: .012 }),
    conditions: Object.freeze({ net: [3.6, 10.2], lointain: .0019, avant: .004, contact: { force: 1, court: .064, ample: .45, limite: 14 }, halo: .024, courbe: .085, saturation: 1.06, grain: .015 }),
    // Circuit : la maquette du tracé est posée devant une forêt entièrement hors de la mise au point.
    ile: Object.freeze({ net: [.4, .8], lointain: .0040, avant: 0, contact: { force: .8, court: .06, ample: .42, limite: 40 }, halo: .01, courbe: .15, saturation: 1.03, grain: .010 }) });
  // Étalonnage des menus. La courbe AgX du moteur est volontairement douce, pour la course ; les maquettes ont des noirs
  // francs et des ors saturés. Le filtre vit sur le canvas tant que le menu tient le rendu, et disparaît avec lui.
  const FILTRE_MENU = Object.freeze([1.25, 1.075, .96]);
  const ETALONNAGE = `brightness(${FILTRE_MENU[0]}) contrast(${FILTRE_MENU[1]}) saturate(${FILTRE_MENU[2]})`;
  // Le moteur borne la hauteur du soleil avant de normaliser : un vecteur long le pose sur la crête.
  // Crépuscule couvert des maquettes Conditions et Pause : horizon orange sous des nuages mauves, sol mouillé.
  const LUMIERE_PLUIE = Object.freeze({ sunDirection: [-1.44, .12, -.852], sunColor: [3.4, 1.30, .34], ambient: [.270, .262, .285],
    skyTop: [.105, .078, .105], skyBottom: [.62, .225, .085], fog: [.120, .082, .070], fogDensity: .0019, night: 0 });
  // Conditions : soleil posé sur la crête à (1505, 272) dans la maquette 04, nuages mauves au-dessus d'un horizon abricot.
  const LUMIERE_CONDITIONS = Object.freeze({ ...LUMIERE_PLUIE, sunDirection: [-1.4419, .176, -.8207], skyTop: [.105, .080, .140], skyBottom: [1.40, .43, .17], fog: [.084, .052, .040], fogDensity: .0018 });
  // Île de l'écran Circuit : soleil du fond à droite et ombres denses, qui détachent chaque houppier comme sur la maquette.
  const LUMIERE_ILE = Object.freeze({ ...LUMIERE, sunDirection: [-.36, .44, -.80], sunColor: [4.1, 2.81, 1.75], ambient: [.212, .197, .195] });
  const CONDITIONS_FIXES = Object.freeze({ saison: 'automne', moment: 'crepuscule', meteo: 'soleil' });
  // Même extraction locale que route-sans-fin-flux : uniquement les modules
  // procéduraux déjà présents dans le HTML. Ni renderer, ni PhysX, ni réseau.
  const MODULES_ILE = new Set(['circuit.js', 'couverts.js', 'circuit-raccords-data.js', 'circuit-raccords.js', 'route-des-cimes.js', 'route-des-cimes-decor.js',
    'coniferes-alpins.js', 
    'marseille.js', 'marseille-decor.js', 'destinations.js', 'virages.js', 'chaussee.js', 'world/ferro-botany.js', 'botanique.js', 'ecologie.js', 'saisons.js', 'bords.js', 'baikal.js',
    'lieux.js', 'lagon.js', 'ovale-forges-decor.js', 'carene.js', 'decor.js', 'menu-arcade.js', 'ferroview-geometrie.js']);
  function programmeIle(doc) {
    const morceaux = ['globalThis.BITUME = {};\n'], presents = new Set();
    for (const script of doc?.scripts || []) {
      const texte = script.textContent || '', nom = texte.match(/^\s*\/\/ ---- ([^\n]+) ----\s*\n/)?.[1];
      if (MODULES_ILE.has(nom)) { morceaux.push(texte, '\n'); presents.add(nom); }
    }
    for (const nom of ['circuit.js', 'carene.js', 'decor.js', 'menu-arcade.js', 'ferroview-geometrie.js']) if (!presents.has(nom)) return null;
    morceaux.push(`self.onmessage = function(e) {
      try {
        const debut = performance.now(), B = globalThis.BITUME;
        const decor = B.decor.construire(e.data.circuit, { qualite:'low', organique:true, arbres:2600, vegetation:false,
          batiments:false, public:false, herbierWasm:false, matieres:false, decorCinema:true, horizon:'couloir', saison:'ete' });
        const ile = B.ferroviewGeometrie.ileCircuit(e.data.circuit, decor);
        ile.presentation = B.ferroviewGeometrie.presentationCircuit(e.data.circuit, ile, decor);
        ile.stats.preparationMs = performance.now() - debut;
        self.postMessage({ ile }, [ile.sol.buffer, ile.tranche.buffer, ...['sol','tranche','route','bordures','socle'].map(n => ile.presentation[n].buffer)]);
      } catch (e) { self.postMessage({ erreur: String(e && e.message || e) }); }
    };`);
    return morceaux.join('');
  }
  const matriceFois = (a, b) => b.map(v => v.map((_, k) => a[0][k] * v[0] + a[1][k] * v[1] + a[2][k] * v[2]));
  const appliquer = (m, p) => p.map((_, k) => m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2]);
  function euler(x, y, z) {
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx], [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx]];
  }
  // Ajustement sur la projection réelle. La précédente majoration du recul
  // diminuait deux fois la miniature et la laissait au milieu d'un grand vide.
  function cadrerMiniature(points, cadre, rect) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of points) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
    const centre = min.map((v, k) => (v + max[k]) / 2), locaux = points.map(p => p.map((v, k) => v - centre[k]));
    const focal = cadre.profondeur / cadre.unite;
    const [origineX, origineY] = cadre.decalageProjection || [0, 0];
    const mesurer = echelle => {
      let dx = 0, dy = 0, limites;
      for (let iteration = 0; iteration < 4; iteration++) {
        limites = [Infinity, Infinity, -Infinity, -Infinity];
        for (const p of locaux) {
          const z = cadre.profondeur - p[2] * echelle;
          if (z < cadre.profondeur * .16) return { largeur: Infinity, hauteur: Infinity, dx, dy };
          const x = (p[0] * echelle + dx + origineX) * focal / z - origineX / cadre.unite;
          const y = (p[1] * echelle + dy + origineY) * focal / z - origineY / cadre.unite;
          limites[0] = Math.min(limites[0], x); limites[1] = Math.min(limites[1], y);
          limites[2] = Math.max(limites[2], x); limites[3] = Math.max(limites[3], y);
        }
        if (iteration < 3) { dx -= (limites[0] + limites[2]) * .5 * cadre.unite; dy -= (limites[1] + limites[3]) * .5 * cadre.unite; }
      }
      return { largeur: limites[2] - limites[0], hauteur: limites[3] - limites[1], dx, dy };
    };
    let bas = 0, haut = Math.min(cadre.s[0] / Math.max(.001, max[0] - min[0]), cadre.s[1] / Math.max(.001, max[1] - min[1])) * 3;
    for (let i = 0; i < 24; i++) {
      const milieu = (bas + haut) / 2, mesure = mesurer(milieu);
      if (mesure.largeur <= rect.width * .965 && mesure.hauteur <= rect.height * .965) bas = milieu; else haut = milieu;
    }
    const mesure = mesurer(bas), decalage = appliquer(cadre.matrice, centre.map((v, k) => -v * bas + (k === 0 ? mesure.dx : k === 1 ? mesure.dy : 0)));
    return { echelle: bas, position: cadre.p.map((v, k) => v + decalage[k]), largeurPixels: mesure.largeur, hauteurPixels: mesure.hauteur };
  }
  function hasardFixe(graine) {
    let n = graine >>> 0;
    return () => { n = n + 0x6D2B79F5 >>> 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function decorPresentation() {
    if (B.ferroviewDecor) return B.ferroviewDecor.construire();
    const objets = [], r = hasardFixe(0xFE22013);
    const objet = (shape, p, s, color, mat = 18, rotation) => objets.push({ shape, p, s, r: rotation || [0, 0, 0], color, mat, outdoor: true, surface: 'object' });
    objet('box', [0, -.22, 0], [220, .36, 220], [.075, .087, .034], 25);
    // Courbe bornée du décor privé, avec position et tangente conservées en x = 0.
    // Route, vibreurs et glissières utilisent tous cet axe ; aucun circuit de course ne change.
    const axe = x => x < 0 ? -55 * (1 - Math.exp(-((x / 27) ** 2))) : 9 * (Math.sin(x * .025) - x * .025);
    // Une petite scène de présentation autonome ; elle ne crée ni séance, ni circuit de course.
    for (let i = 0; i < 72; i++) {
      const x0 = -90 + i * 2.5, x1 = x0 + 2.5, z0 = axe(x0), z1 = axe(x1), cap = Math.atan2(z1 - z0, x1 - x0);
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, longueur = Math.hypot(x1 - x0, z1 - z0);
      objet('box', [x, -.025, z], [longueur + .08, .05, 10.6], [.095, .088, .076], 21, [0, -cap, 0]);
      for (const cote of [-1, 1]) {
        const nx = -Math.sin(cap) * cote, nz = Math.cos(cap) * cote;
        objet('box', [x + nx * 5.42, .015, z + nz * 5.42], [longueur + .02, .065, .4], i % 2 ? [.59, .11, .065] : [.67, .61, .48], 22, [0, -cap, 0]);
        if (i % 2 === 0) {
          objet('box', [x + nx * 7.0, .49, z + nz * 7.0], [longueur * 2 + .1, .26, .075], [.25, .25, .21], 0, [0, -cap, 0]);
          objet('box', [x + nx * 7.0, .27, z + nz * 7.0], [.11, .7, .14], [.16, .17, .14], 0);
        }
      }
    }
    for (let i = 0; i < 96; i++) {
      const x = -65 + r() * 105, cote = i % 2 ? -1 : 1, z = axe(x) + cote * (9.5 + r() * 24);
      const h = 8 + r() * 10, diametre = 8.0 + r() * 7.0;
      const pose = { p: [x, h / 2 - .08, z], s: [diametre, h, diametre], r: [0, r() * Math.PI * 2, 0], outdoor: true, surface: 'object' };
      if (B.botanique?.modeles) {
        const modeles = B.botanique.modeles(i % 5 ? 'feuillu' : 'conifere', Math.hypot(x, z) < 24 ? 'high' : 'medium', pose,
          { variante: i % 3, couleur: [.13 + r() * .12, .14 + r() * .12, .032 + r() * .03], ecorce: [.17, .12, .071] });
        objets.push(...modeles.proche);
      } else {
        objet('cylinder', [x, h * .36, z], [.35, h * .72, .35], [.16, .11, .065], 26);
        objet('foliage', [x, h * .72, z], [diametre, h * .68, diametre], [.16, .22, .065], 27);
      }
    }
    return objets;
  }
  // Même carrosserie dans tous les menus. Le vernis humide est indépendant
  // des teintes sèches pour que le retour de Conditions ne modifie pas l'accueil.
  function monoplaceExposition(voiture, pluie) {
    const volumeDisponible = G().pieceAccueil?.('avant-lames');
    return voiture.flatMap(source => {
      if (source.sousCapot || /^bitume-(bague-pneu|pilote-|siege-(stries|coutures)|harnais)/.test(source.shape) ||
          pluie && /poussiere/.test(source.shape)) return [];
      const o = { ...source, p: source.p.slice(), s: source.s.slice() };
      if (o.vernisFerroview) {
        const rouge = o.color[0] > 3 * o.color[1];
        o.mat = rouge ? 17.125 : 16.125;
        o.color = o.color.map((v, k) => rouge ? v * (pluie ? .71 : .84) * (k ? .45 : 1)
          : v * (pluie ? 1.50 * [1, 1.16, 1.10][k] : 1.04));
      }
      if (!volumeDisponible) return o;
      const nom = String(o.shape).replace(/^bitume-/, '');
      const piece = nom.replace(/^(robe-|ferroview-accueil-)/, '');
      const roue = /^pneu-(av|ar)$/.exec(nom);
      if (roue) {
        // La gomme neuve réutilise la partition native. Les nervures latérales
        // se distinguent du roulement sans poussière rapportée ni face doublée.
        const bandes = [0, 1, 2, 3].map(i => B.voiture.FORMES?.['matiere-pneu-' + roue[1] + '-slicks-' + i + '-0']);
        if (bandes.every(Boolean)) return bandes.map((f, i) => ({
          ...o, shape: f.nom, mat: 7.25,
          color: (pluie ? [.36, .34, .33] : [.99, .98, 1.03]).map(v => v * [.48, .33, .35, .37][i])
        }));
      }
      if (/^jante-(av|ar)/.test(nom)) { o.mat = 7; o.color = [.157, .139, .136]; }
      if (/^rayons-/.test(nom)) { o.mat = 7; o.color = [.089, .079, .074]; }
      if (/^moyeu-roue/.test(nom)) o.color = [.27, .165, .093];
      if (piece === 'bras' || piece === 'rotules') { o.mat = 17; o.color = [.013, .013, .018]; }
      if (piece === 'goutte-vive') { o.mat = pluie ? 17.125 : 17.25; o.color = pluie ? [.62, .010, .006] : [.716, .014, .009]; }
      if (piece === 'goutte-claire') { o.mat = 15.875; o.color = [.51, .413, .436]; }
      if (piece === 'jonc-bulle') o.mat = 17.375;
      if (piece === 'avant-lames') {
        o.mat = 16.125; o.color = [.396, .331, .33];
      }
      if (piece === 'avant-levres') { o.mat = 17.375; o.color = [.486, .391, .338]; }
      if (piece === 'avant-fente') { o.mat = 7; o.color = [.092, .081, .070]; }
      if (piece === 'avant-derives') { o.mat = 7; o.color = [.564, .471, .443]; }
      if (piece === 'caisson-claire') { o.mat = 17; o.color = [.81, .684, .613]; }
      if (piece === 'aile-claire') { o.mat = 7; o.color = [.865, .712, .657]; }
      if (piece === 'caisson-vive' || piece === 'aile-vive') { o.mat = 7; o.color = [.933, .044, .014]; }
      if (piece === 'joints') o.color = [.285, .23, .216];
      if (piece === 'bulle') { o.mat = 17.125; o.color = [.048, .052, .071]; }
      if (piece === 'arceau') o.color = [.063, .056, .049];
      if (piece === 'retro') { o.mat = 17; o.color = [.95, .045, .022]; }
      return o;
    });
  }

  // En contre-jour sur l'accueil, la lèvre métallique reçoit directement
  // le soleil. Réserver son éclat au chant et garder la peinture satinée.
  // Les pièces inchangées restent celles de la voiture d'exposition.
  function finitionsAccueil(objets) {
    return objets.map(o => {
      switch (o.shape) {
        case 'bitume-ferroview-accueil-avant-lames':
          return { ...o, mat: 7, color: [.912, .861, .94] };
        case 'bitume-ferroview-accueil-avant-levres':
          return { ...o, mat: 17.375, color: [.32, .254, .246] };
        case 'bitume-ferroview-accueil-avant-fente':
          return { ...o, color: [.074, .059, .053] };
        case 'bitume-robe-bulle':
          // Le verre fumé laisse deviner l'appuie-tête sans refléter la
          // clairière une deuxième fois sur la surface transparente.
          return { ...o, mat: 7, alpha: .77, color: [.223, .223, .282] };
        default: return o;
      }
    });
  }

  function cameraPresentation(ecran, largeur, hauteur) {
    // Cadre de la maquette Conditions : caméra résolue par moindres carrés sur les roues, les ailerons, le nez et l'arceau de la
    // maquette 04 (sept pixels d'écart moyen).
    if (ecran === 'conditions') return {
      pos: [7.1934, .8791, 2.6501], yaw: -1.5107, pitch: -.0219, roll: 0,
      fov: Math.min(78, 38.18 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
    // Cadrages établis sur les sommets de la vraie monoplace. Le précédent
    // accueil projetait son nez jusqu'à x=1 919 dans une image de 1 672 pixels.
    // La pose du véhicule reste commune ; seuls l'œil et le regard changent.
    // Accueil : caméra calculée sur les trois pneus et l'horizon de la maquette 01 (focale 1 800 pixels, plus longue et plus haute).
    if (ecran !== 'circuit' && ecran !== 'reglages') return {
      pos: [6.262, ecran === 'titre' ? .787 : .788, 2.342],
      yaw: ecran === 'titre' ? -1.3114 : -1.310, pitch: ecran === 'titre' ? -.020 : -.019, roll: 0,
      fov: Math.min(78, 29.31 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
    // Pilotage : la voiture occupe le tiers droit de la maquette 03 sans être vue de côté. L'objectif y est décentré, comme à la
    // chambre photographique ; l'œil et la focale sont résolus sur les pneus, les ailerons, l'arceau et le museau (4,7 pixels d'écart).
    if (ecran === 'reglages') return {
      pos: [7.2633, .9183, 2.7019], yaw: -1.310, pitch: -.019, roll: 0, decentrement: [.451, .0448],
      fov: Math.min(78, 38.90 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
    const pos = [5.6, 1.55, -1.6], yaw = -1.30062185, pitch = -.085;
    // Le portrait élargit le champ sans déplacer la voiture ni inventer une deuxième pose.
    return { pos, yaw, pitch, roll: 0,
      fov: Math.min(78, 35 * Math.max(1, 1.3 / (largeur / hauteur))), near: .04, overlayNear: .008, far: 230, allStatic: true };
  }
  function installer(options = {}) {
    const racine = options.racine, doc = options.document || globalThis.document;
    const actif = options.actif === true;
    const geometrie = G();
    const mouvementReduit = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const slots = new Map(), libres = Array.from({ length: geometrie.PANNEAUX }, (_, i) => i);
    const sorties = [], voiture = [];
    const exposition = [];
    const teintesInitiales = new WeakMap(), posesPneus = new Map(), gouttes = [], grainesPluie = hasardFixe(0xA6B2E);
    let detruit = false, proprietaire = false, moteur = null, decor = null, modele = null, dernierTrace = null, trace = null;
    let framesMenu = 0, framesOverlay = 0, largeur = 0, hauteur = 0, pixelsLargeur = 0, pixelsHauteur = 0, meshes = 0, panneaux = 0, ecran = null, cameraVue = null;
    let erreur = null, enAttente = false, compteUploads = 0, fauteSignalee = false, cleImage = null;
    let rameaux = null, talusCharge = null;
    let cleConditions = null, saisonPresentee = null, conditionsPresentees = null, environnement = AMBIANCE, meteo = null, effetMeteo = null;
    const ANGLE_ILE = .66, autoIle = [];
    let rotationTrace = ANGLE_ILE, tempsRotationTrace = null, prochaineRotationTrace = 0, traceFigee = false, traceAnimee = false;
    const cacheIles = new Map();
    let cartes, carteActive = false, vueCarte = null, cleFond = null, dessinsFond = 0;
    function masquerCartes() {
      if (!carteActive) return;
      cartes.masquer(); carteActive = false; vueCarte = null; trace = dernierTrace = null;
    }
    let travailIle = null, circuitIle = null, ile = null, ileChargee = null, ileEnAttente = null, ileDessinee = null, revisionIle = 0, codeIle;
    let etatIle = { statut: 'attente', cache: 0 };
    // Fusée du jeu, avec la pose assise fournie par le modèle natif. Cet état
    // immobile appartient uniquement au décor ; aucune pose n'est reconstruite ici.
    // La voiture repose sur la route : posée 2,2 cm plus haut, ses pneus et leur ombre de contact flottaient (David, 14/12/2026 :
    // « la roue ne touche pas le sol »).
    const contacts = B.ombres?.contactFixe?.({ x: 0, y: 0, z: 0 });
    const etatVoiture = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: -.05, roule: 0, v: 0, pilote: { dehors: false } };
    function suspendreRotationTrace() { tempsRotationTrace = null; prochaineRotationTrace = 0; traceAnimee = false; }
    function visibilite() { suspendreRotationTrace(); if (doc?.hidden) annulerIle(); }
    doc?.addEventListener?.('visibilitychange', visibilite);
    function tenirRotationTrace(temps, visible, figee) {
      traceFigee = !!figee || !!mouvementReduit?.matches;
      if (!visible || traceFigee || doc?.hidden) { suspendreRotationTrace(); return; }
      traceAnimee = true;
      if (tempsRotationTrace === null || temps < tempsRotationTrace || temps - tempsRotationTrace > 250) {
        tempsRotationTrace = temps; prochaineRotationTrace = temps + (carteActive ? 15 : 1000 / 24); return;
      }
      if (temps < prochaineRotationTrace) return;
      rotationTrace = (rotationTrace + (temps - tempsRotationTrace) / 1000 * .19) % (2 * Math.PI);
      tempsRotationTrace = temps; prochaineRotationTrace = temps + (carteActive ? 15 : 1000 / 24);
    }
    function vue(toile = options.canvas) {
      const r = toile?.getBoundingClientRect?.() || racine?.getBoundingClientRect?.();
      return { x: r?.left || 0, y: r?.top || 0, width: r?.width || globalThis.innerWidth || 1672, height: r?.height || globalThis.innerHeight || 941 };
    }
    function annulerIle() {
      if (!travailIle) return;
      const travail = travailIle; travailIle = null;
      clearTimeout(travail.delai);
      try { travail.worker.terminate(); } catch (_) {}
      try { globalThis.URL.revokeObjectURL(travail.url); } catch (_) {}
      if (etatIle.statut === 'construction') { circuitIle = null; etatIle = { statut: 'suspendue', cache: cacheIles.size }; }
    }
    function demanderIle(c) {
      if (circuitIle === c || detruit) return;
      annulerIle(); circuitIle = c; ile = null;
      if (cacheIles.has(c)) {
        ile = cacheIles.get(c); cacheIles.delete(c); cacheIles.set(c, ile);
        etatIle = { statut: 'prete', mode: 'cache', cache: cacheIles.size, ...ile.stats }; revisionIle++; return;
      }
      // Les générateurs spécialisés peuvent avoir une étape > 1 s : sans
      // Worker autorisé, conserver le vrai tracé plutôt que bloquer le menu.
      if (typeof globalThis.Worker !== 'function' || typeof globalThis.Blob !== 'function' || typeof globalThis.URL?.createObjectURL !== 'function') {
        etatIle = { statut: 'indisponible', raison: 'Worker local indisponible', cache: cacheIles.size }; return;
      }
      codeIle ??= programmeIle(doc);
      if (!codeIle) { etatIle = { statut: 'indisponible', raison: 'Modules locaux incomplets', cache: cacheIles.size }; return; }
      let url = null;
      try {
        url = globalThis.URL.createObjectURL(new Blob([codeIle], { type: 'text/javascript' }));
        const worker = new Worker(url, { name: 'bitume-ferroview-terrain' }), travail = { worker, url, delai: null };
        travailIle = travail; etatIle = { statut: 'construction', mode: 'worker', cache: cacheIles.size };
        const terminer = (resultat, erreur) => {
          if (travailIle !== travail || detruit) return;
          etatIle = erreur ? { statut: 'indisponible', raison: String(erreur), cache: cacheIles.size } : { statut: 'prete' };
          annulerIle();
          if (erreur) return;
          ile = resultat; cacheIles.set(c, ile);
          while (cacheIles.size > 3) cacheIles.delete(cacheIles.keys().next().value);
          etatIle = { statut: 'prete', mode: 'worker', cache: cacheIles.size, ...ile.stats }; revisionIle++; cleImage = null;
        };
        worker.onmessage = e => terminer(e.data?.ile, e.data?.erreur || (!e.data?.ile && 'Miniature vide'));
        worker.onerror = e => { e.preventDefault?.(); terminer(null, e.message || 'Préparation du terrain interrompue'); };
        travail.delai = setTimeout(() => terminer(null, 'Budget de préparation du terrain dépassé'), 10000);
        worker.postMessage({ circuit: c });
      } catch (e) {
        etatIle = { statut: 'indisponible', raison: String(e?.message || e), cache: cacheIles.size };
        annulerIle(); if (url) globalThis.URL.revokeObjectURL(url);
      }
    }
    function contours() {
      if (typeof options.contours === 'function') return options.contours() || [];
      return Array.from(racine?.querySelectorAll?.('[data-fv-volume]') || [], (element, i) => {
        const r = element.getBoundingClientRect();
        return { id: element.id || 'fv-' + i, x: r.left, y: r.top, width: r.width, height: r.height, type: element.dataset.fvVolume, element, tyre: element.dataset.fvPneu };
      });
    }
    function descriptor(p, i) {
      const r = p.rect || p;
      const x = Number(p.x ?? r.x ?? r.left), y = Number(p.y ?? r.y ?? r.top), width = Number(p.width ?? r.width), height = Number(p.height ?? r.height);
      if (![x, y, width, height].every(Number.isFinite) || width <= 1 || height <= 1 || p.hidden) return null;
      return { ...p, id: p.id || p.element?.id || 'fv-' + i, x, y, width, height };
    }
    function support(p) {
      const e = p.element;
      return p.type === 'panel' || p.type === 'panneau' || e?.tagName === 'FIELDSET' || e?.classList?.contains('fv-decoration') ||
        e?.getAttribute?.('aria-hidden') === 'true' && !p.etatDelegue;
    }
    function selection(p) {
      if (support(p)) return false;
      const e = p.element, s = p.state;
      return p.actif || p.selected || s === 'selected' || s === 'active' || s?.selected || s?.active ||
        e?.getAttribute?.('aria-selected') === 'true' || e?.getAttribute?.('aria-checked') === 'true' || e?.matches?.(':checked') ||
        e?.tagName === 'LABEL' && !!e.querySelector?.('input:checked');
    }
    function survol(p) {
      if (support(p)) return false;
      const e = p.element, s = p.state;
      return !!(s === 'hover' || s === 'focus' || s?.hover || s?.focus || e &&
        (e === doc?.activeElement || e.tagName === 'LABEL' && e.contains?.(doc?.activeElement) || e.matches?.(':hover')));
    }
    // Avance de chaque commande, de 0 à 1 : choisie, elle vient devant ; survolée ou visée au clavier, elle fait la moitié du chemin.
    // Le verre (ferroview-verre.js) et la feuille de style lisent la même valeur, pour que le texte suive sa pièce.
    const avancees = new Map(); let tourAvance = 0;
    const avance = p => avancees.get(p.element)?.valeur || 0;
    function poserAvance(e, a) {
      const texte = Math.abs(a.valeur) > .004 ? a.valeur.toFixed(2) : ''; if (a.ecrit === texte) return; a.ecrit = texte;
      if (texte) { e.setAttribute?.('data-fv-avance', a.genre); e.style?.setProperty?.('--fv-avance', texte); } else { e.removeAttribute?.('data-fv-avance'); e.style?.removeProperty?.('--fv-avance'); }
    }
    function avancer(elements) {
      const t = globalThis.performance?.now?.() || 0; tourAvance++;
      // Une commande que la maquette dessine déjà en avant (Solo, Course…) se retire quand on en survole une voisine, qui prend sa
      // place devant (David, 14/12/2026 : « le bouton Solo ne bouge pas si on survole un autre, il devrait réduire »).
      const famille = p => p.lame ? 'lame' : p.groupe || p.element?.parentElement || p.id, survolees = new Set();
      for (const p of elements) if (p.element && !support(p) && !p.state?.disabled && survol(p)) survolees.add(famille(p));
      for (const p of elements) {
        const e = p.element; if (!e || support(p) || p.allume || ['slider', 'curseur', 'tyre', 'pneu', 'circuit'].includes(p.type)) continue;
        const deja = B.ferroviewReleves?.dejaDevant?.(e), but = p.state?.disabled ? 0 : deja ? (survolees.has(famille(p)) && !survol(p) ? -1.6 : 0) : selection(p) ? 1 : survol(p) ? (p.lame ? 1 : .5) : 0; let a = avancees.get(e);
        if (!a) avancees.set(e, a = { de: but, vers: but, debut: -1e9, valeur: but, genre: p.lame ? 'lame' : 'bouton' });
        if (a.vers !== but) { a.de = a.valeur; a.vers = but; a.debut = t; }
        const u = mouvementReduit?.matches ? 1 : Math.max(0, Math.min(1, (t - a.debut) / 170));
        a.valeur = u >= 1 ? but : a.de + (but - a.de) * (1 - (1 - u) ** 3); a.tour = tourAvance; poserAvance(e, a);
      }
      for (const [e, a] of avancees) if (a.tour !== tourAvance) { a.valeur = 0; poserAvance(e, a); avancees.delete(e); }
    }
    function profondeurPanneau(p, pause, camera, v) {
      // Chaque couche garde sa projection CSS, mais les commandes passent
      // réellement devant les supports, eux-mêmes devant les grands fonds.
      const decoratif = p.element?.getAttribute?.('aria-hidden') === 'true';
      const conteneur = p.element?.tagName === 'FIELDSET' || p.type === 'panel' || p.type === 'panneau';
      const couche = Number.isFinite(p.layer) ? Math.max(0, Math.min(5, p.layer)) : decoratif ? 0 : conteneur ? 1 : 3;
      const relief = couche >= 3 && survol(p) ? .35 : 0, base = pause ? .115 : 1.8;
      const focale = v.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360)), q = 28 / focale;
      const devant = 1 - q / 2, derriere = (1 + q / 2) * (1 + .52 * q) / devant;
      // Le liseré entier reste derrière son dos ; les couches gardent 0,5 mm en pause, 5 mm en menu, survol compris.
      const intervalle = Math.min(3 * devant - 2 * derriere, derriere - .35 * devant);
      const pas = Math.max(pause ? .005 : .065, (base * (derriere - devant) + (pause ? .0005 : .005)) / Math.max(.2, intervalle));
      return base + (3 - couche - relief) * pas;
    }
    function mettreEnForme(p, renderer, epaisseur, projection) {
      let slot = slots.get(p.id);
      if (!slot) {
        if (!libres.length) throw new RangeError('Budget de volumes FerroView dépassé');
        slot = { numero: libres.shift(), cle: null, forme: null }; slots.set(p.id, slot);
      }
      const points = p.points?.map(q => [q[0] - p.x, q[1] - p.y]);
      const cle = JSON.stringify([p.width, p.height, p.radius || 0, points || null, epaisseur, projection, p.dessous || 0]);
      if (cle !== slot.cle) {
        slot.forme = geometrie.ruban({ width: p.width, height: p.height, radius: p.radius, points, depth: epaisseur, projection });
        renderer.updateShape(geometrie.PREFIXE + 'panneau-' + slot.numero, geometrie.aplatir(slot.forme));
        if (p.dessous > 0) {
          slot.jupe = geometrie.jupe({ width: p.width, height: p.height, radius: p.radius, points, depth: epaisseur, projection, dessous: p.dessous });
          renderer.updateShape(geometrie.PREFIXE + 'dessous-' + slot.numero, geometrie.aplatir(slot.jupe)); compteUploads++;
        } else slot.jupe = null;
        slot.cle = cle; compteUploads++;
      }
      return slot;
    }
    function ajouterPanneau(p, renderer, camera, v, liste, pause) {
      const choisi = selection(p), survole = survol(p), lumineux = choisi || survole;
      const profondeur = profondeurPanneau(p, pause, camera, v);
      const f = geometrie.cadre(p, camera, v, profondeur);
      const pixelsEpaisseur = Math.max(3, Math.min(28, Number(p.depth || p.profondeur) || (p.type === 'ribbon' ? 28 : 24)));
      const epaisseur = pixelsEpaisseur * f.unite;
      const projection = { ratio: pixelsEpaisseur * 2 * Math.tan((camera.fov || 60) * Math.PI / 360) / v.height,
        x: (p.x + p.width / 2 - (v.x || 0) - v.width / 2) / p.width,
        y: (v.height / 2 - p.y - p.height / 2 + (v.y || 0)) / p.height };
      const slot = mettreEnForme(p, renderer, pixelsEpaisseur, projection), forme = geometrie.PREFIXE + 'panneau-' + slot.numero;
      const cadre = slot.forme.cadre;
      const poser = (dimensions, distance, color, emissive, partie, effet = null) => {
        const decalage = appliquer(f.matrice, cadre.centre.map((x, k) => x * dimensions[k]));
        liste.push({ shape: forme, p: camera.pos.map((x, k) => x + (f.p[k] - x) * distance + decalage[k]),
          s: dimensions.map((x, k) => x * cadre.taille[k]), r: f.r, mat: 17, color, emissive,
          overlay: true, outdoor: false, surface: 'object', fvVolume: p.id, fvPartie: partie, ...effet });
      };
      // Le contour opaque reste derrière la coque. Chaque recul multiplie
      // également les dimensions : aucun déplacement de sa silhouette écran.
      const recul = (1 + .52 * projection.ratio) / (1 - .5 * projection.ratio);
      const contour = (lumineux ? 2.5 : 2) * f.unite;
      if (lumineux) {
        // Deux enveloppes transparentes portent un halo borné, y compris si
        // la qualité de course coupe le bloom. Le test de profondeur les
        // masque sous la face et sous les commandes situées devant.
        for (const [pixels, alpha] of [[10, .035], [5, .075]]) {
          const distance = recul * 1.008, marge = pixels * f.unite;
          poser([(f.s[0] + marge * 2) * distance, (f.s[1] + marge * 2) * distance, epaisseur * distance], distance,
            COULEURS.ambre, 1.1, 'halo', { fx: true, alpha, fog: 0 });
        }
      }
      poser([(f.s[0] + contour * 2) * recul, (f.s[1] + contour * 2) * recul, epaisseur * recul], recul,
        lumineux ? COULEURS.ambre : COULEURS.chant, lumineux ? 1.75 : .02, 'bord');
      // Au repos, le liseré sombre garde ses deux pixels tout autour ; derrière lui, une enveloppe claire remontée
      // ne dépasse qu'en haut et dessine le fil de lumière des maquettes.
      if (!lumineux) {
        const distance = recul * 1.004, debut = liste.length;
        poser([(f.s[0] + contour * 2) * distance, (f.s[1] + contour * 2) * distance, epaisseur * distance], distance, COULEURS.bord, .22, 'filet');
        const monte = appliquer(f.matrice, [-.5 * f.unite, 1.4 * f.unite, 0]), o = liste[debut];
        o.p = o.p.map((x, k) => x + monte[k]);
      }
      if (lumineux) {
        const distance = (1 + recul) / 2, coeur = .75 * f.unite;
        poser([(f.s[0] + coeur * 2) * distance, (f.s[1] + coeur * 2) * distance, epaisseur * distance], distance,
          [1, .44, .075], 1.6, 'coeur');
      }
      // Le grain métrique du cuir devenait des taches à la très petite échelle
      // de l'overlay. Le satin conserve le pigment et laisse le vrai biseau
      // dessiner la lumière, sans modifier un shader ni le matériau de course.
      // Ombre portée : trois enveloppes noires derrière la pièce, décalées vers le bas, sur ce qui se trouve dessous.
      if (slot.jupe) {
        // La paroi du dessous se place entre le liseré et l'ombre ; elle suit la même projection que la face.
        const distance = recul * 1.007, c = slot.jupe.cadre, d = [f.s[0] * distance, f.s[1] * distance, epaisseur * distance];
        const decalage = appliquer(f.matrice, c.centre.map((x, k) => x * d[k]));
        liste.push({ shape: geometrie.PREFIXE + 'dessous-' + slot.numero, p: camera.pos.map((x, k) => x + (f.p[k] - x) * distance + decalage[k]),
          s: d.map((x, k) => x * c.taille[k]), r: f.r, mat: 17, color: lumineux ? COULEURS.dessousClair : COULEURS.dessous, emissive: lumineux ? .05 : .02,
          overlay: true, outdoor: false, surface: 'object', fvVolume: p.id, fvPartie: 'dessous' });
      }
      const plus = slot.jupe ? p.dessous : 0;
      for (const [pixels, bas, alpha] of [[16, 15 + plus, .13], [9, 10 + plus, .17], [3, 6 + plus, .22]]) {
        const distance = recul * 1.014, marge = pixels * f.unite, debut = liste.length;
        poser([(f.s[0] + marge) * distance, (f.s[1] + marge) * distance, epaisseur * distance], distance, [0, 0, 0], 0, 'ombre', { fx: true, alpha, fog: 0 });
        const chute = appliquer(f.matrice, [bas * .35 * f.unite, -bas * f.unite, 0]), o = liste[debut];
        o.p = o.p.map((x, k) => x + chute[k]);
      }
      poser([f.s[0], f.s[1], epaisseur], 1, lumineux ? COULEURS.clair : ecran === 'titre' || ecran === 'accueil' ? COULEURS.graphite : COULEURS.graphiteMenu, lumineux ? .10 : .05, 'face');
    }
    function ajouterCurseur(p, renderer, camera, v, liste, pause) {
      ajouterPanneau(p, renderer, camera, v, liste, pause);
      const el = p.element, minimum = Number(el?.min) || 0, maximum = Number(el?.max) || 100;
      const valeur = Number(el?.value ?? p.value ?? minimum);
      const fraction = Math.max(0, Math.min(1, (valeur - minimum) / Math.max(.000001, maximum - minimum)));
      const largeurPoignee = Math.min(p.width, p.height * 62 / 35);
      const x = p.x + largeurPoignee / 2 + fraction * (p.width - largeurPoignee);
      const profondeur = profondeurPanneau(p, pause, camera, v) - (pause ? .002 : .025);
      if (fraction > 0) {
        const rail = { x: p.x + largeurPoignee / 2, y: p.y + p.height * .39, width: x - p.x - largeurPoignee / 2, height: Math.max(3, p.height * .22) };
        const f = geometrie.cadre(rail, camera, v, profondeur);
        liste.push({ shape: 'bevel', p: f.p, s: [f.s[0], f.s[1], f.unite * 2], r: f.r, mat: 0, color: COULEURS.ambre, emissive: .8, overlay: true, outdoor: true, surface: 'object' });
      }
      const rect = { x: x - largeurPoignee / 2, y: p.y - p.height * .035, width: largeurPoignee, height: p.height * 1.07 };
      const f = geometrie.cadre(rect, camera, v, profondeur - (pause ? .001 : .012));
      // Bloc arrondi des maquettes : un socle lumineux qui déborde en liseré, et la poignée de graphite chaud devant.
      const epaisseur = f.unite * 10, r = f.r;
      liste.push({ shape: 'bevel', p: f.p, s: [f.s[0] + f.unite * 3, f.s[1] + f.unite * 3, epaisseur], r,
        mat: 0, color: COULEURS.ambre, emissive: survol(p) ? 1.2 : .7, overlay: true, outdoor: true, surface: 'object' });
      liste.push({ shape: 'bevel', p: f.p.map((x, k) => x + f.matrice[2][k] * epaisseur * .22), s: [f.s[0], f.s[1], epaisseur], r,
        mat: 18, color: [.36, .25, .165], emissive: .03, overlay: true, outdoor: true, surface: 'object' });
    }
    function ajouterPneu(p, camera, v, liste, pause) {
      const type = ['slicks', 'inter', 'pluie', 'neige'].includes(p.tyre) ? p.tyre : 'slicks';
      const presentation = B.ferroviewPneus?.obtenir(type);
      const forme = presentation || B.voiture?.ROUES_FORMES?.ar?.[type]?.[0];
      if (!forme) return;
      const profondeur = pause ? .105 : 1.7, choisi = !!selection(p);
      const f = geometrie.cadre(p, camera, v, profondeur);
      const cle = JSON.stringify([p.x - v.x, p.y - v.y, p.width, p.height, v.width, v.height, camera.fov, profondeur, choisi, !!presentation]);
      let pose = posesPneus.get(type);
      if (pose?.cle !== cle) {
        const focale = v.height / (2 * Math.tan((camera.fov || 60) * Math.PI / 360));
        const cx = (v.x || 0) + v.width / 2, cy = (v.y || 0) + v.height / 2;
        const largeur = p.width * (choisi ? 1.1 : 1.02), hauteur = p.height * (choisi ? .98 : .86);
        const gauche = (p.x + (p.width - largeur) / 2 - cx) / focale, droite = gauche + largeur / focale;
        const bas = (cy - p.y - p.height + 2) / focale, haut = bas + hauteur / focale;
        const sx = (p.x + p.width / 2 - cx) / focale, sy = (bas + haut) / 2;
        // Trois quarts vers le rayon de vue : la bande reste lisible même au bord de l'écran.
        const angle = Math.max(.12, Math.min(.48, .5 - .4 * Math.abs(sx)));
        const rotation = matriceFois(euler(Math.atan2(sy, Math.hypot(1, sx)), -Math.atan(sx), 0),
          matriceFois(euler(0, -angle, 0), euler(0, 0, -Math.PI / 2)));
        let g = Infinity, d = -Infinity, b = Infinity, h = -Infinity, z = -Infinity;
        // Les quatre plans du cadre bornent les vrais sommets ; même échelle sur les trois axes.
        for (const face of forme.tri) for (let i = 0; i < 3; i++) {
          const q = appliquer(rotation, face[i].map((x, k) => x * forme.taille[k]));
          g = Math.min(g, q[0] + gauche * q[2]); d = Math.max(d, q[0] + droite * q[2]);
          b = Math.min(b, q[1] + bas * q[2]); h = Math.max(h, q[1] + haut * q[2]); z = Math.max(z, q[2]);
        }
        const taille = Math.min(profondeur * (droite - gauche) / (d - g), profondeur * (haut - bas) / (h - b), (profondeur - .012) / Math.max(.000001, z));
        pose = { cle, rotation, taille, x: ((gauche + droite) * profondeur - taille * (g + d)) / 2, y: bas * profondeur - taille * b };
        posesPneus.set(type, pose);
      }
      const position = camera.pos.map((x, k) => x - f.matrice[2][k] * profondeur + f.matrice[0][k] * pose.x + f.matrice[1][k] * pose.y);
      const rendu = { p: position, s: forme.taille.map(x => x * pose.taille), r: geometrie.angles(matriceFois(f.matrice, pose.rotation)), mat: 7,
        emissive: 0, overlay: true, outdoor: !(pause && presentation), surface: 'object' };   // à la Pause, le soleil du lieu ne doit pas changer la gomme
      if (presentation) {
        const pigments = { flanc: [.260, .185, .145], talon: [.300, .210, .165],
          roulement: [.560, .400, .310], paroi: [.230, .165, .130], fond: [.060, .043, .034] };
        if (type === 'neige') Object.assign(pigments, { roulement: [.91, .78, .68], paroi: [.36, .31, .27] });   // pavés poudrés de neige, comme sur la maquette
        // gomme chaude et grise des maquettes, éclairée comme un objet de vitrine
        for (const partie of presentation.parties) liste.push({ ...rendu, shape: partie.nom,
          color: pigments[partie.role], fvPneu: type, fvPartie: partie.role });
        liste.push({ ...rendu, shape: B.ferroviewPneus.jante().nom, mat: 18, color: [.22, .17, .14], fvJante: type });
        if (choisi) {
          const anneau = B.ferroviewPneus.anneau(), echelle = p.width / 177;
          const pied = { x: p.x - 12 * echelle, y: p.y + p.height - 32 * echelle,
            width: p.width + 24 * echelle, height: 32 * echelle };
          const cercle = geometrie.cadre(pied, camera, v, profondeur * 1.045);
          liste.push({ shape: anneau.nom, p: cercle.p, s: [cercle.s[0], cercle.s[1], cercle.unite * 1.8], r: cercle.r,
            mat: 17, color: COULEURS.ambre, emissive: 3, overlay: true, outdoor: false, surface: 'object', fvPneuSelection: type });
        }
        return;
      }
      const parties = Array.from({ length: type === 'slicks' ? 4 : 5 }, (_, j) =>
        B.voiture?.FORMES?.[(j === 4 ? 'fond-sculpture-' : 'matiere-pneu-') + 'ar-' + type + '-' + j + '-0']);
      // Ces formes déjà enregistrées sont une partition du pneu complet : même
      // repère, mêmes sommets et normales, sans peau supplémentaire ni décalage.
      // Un catalogue partiel conserve le modèle entier, jamais un pneu troué.
      if (parties.every(partie => partie?.nom && partie.tri?.length)) {
        // Sur le slick neuf, les zones du roulement gardent un même pigment :
        // leurs grandes facettes de couleur ne doivent pas imiter une sculpture.
        for (let j = 0; j < parties.length; j++) liste.push({ ...rendu, shape: parties[j].nom,
          color: TEINTES_PNEUS[type === 'slicks' && j > 0 ? 2 : j] });
      } else liste.push({ ...rendu, shape: forme.nom, color: COULEURS.pneu });
    }
    const voisins = new Map();
    function ajouterVoisins(renderer, camera, v, liste, etat) {
      const nombre = etat.catalogue?.length;
      if (!options.circuit || !(nombre > 1)) return;
      for (const cote of [-1, 1]) {
        const index = (Number(etat.circuitIndex) + nombre + cote) % nombre;
        const prefixe = geometrie.PREFIXE + 'voisin-' + cote + '-';
        let voisin = voisins.get(cote);
        if (voisin?.index !== index) {
          const apercu = geometrie.apercuVoisin(options.circuit(index));
          for (const nom of ['route', 'bordures', 'sol']) { renderer.updateShape(prefixe + nom, apercu[nom]); compteUploads++; }
          voisins.set(cote, voisin = { index, arbres: apercu.arbres, cap: apercu.cap + (cote === 1 ? Math.PI : 0) });
        }
        // Les plateaux dépassent du cadre, derrière les flèches du carrousel.
        const d = v.width * .375, f = geometrie.cadre({ x: (v.x || 0) + v.width * (.5 + cote * .556) - d / 2,
          y: (v.y || 0) + v.height * .486 - d / 2, width: d, height: d }, camera, v, 9);
        const rot = matriceFois(f.matrice, matriceFois(euler(.31, 0, 0), euler(0, voisin.cap, 0))), r = geometrie.angles(rot);
        const poser = (shape, local, taille, mat, color) => {
          const a = appliquer(rot, local);
          liste.push({ shape, p: f.p.map((x, i) => x + a[i] * f.s[0]), s: taille.map(x => x * f.s[0]), r,
            mat, color, emissive: mat === 7 ? .16 : mat === 17 ? .40 : .095, overlay: true, outdoor: true, surface: 'object' });
        };
        poser('cylinder', [0, -.057, 0], [1, .026, 1], 7, [.049, .036, .026]);
        poser(prefixe + 'sol', [0, 0, 0], [1, 1, 1], 25, [.125, .097, .049]);
        poser(prefixe + 'bordures', [0, 0, 0], [1, 1, 1], 17, [.50, .235, .086]);
        poser(prefixe + 'route', [0, 0, 0], [1, 1, 1], 7, [.235, .179, .129]);
        const m = B.ferroviewDecor?.maillage?.('arbre-ile');
        if (m) for (const { x, y, z, h } of voisin.arbres) {
          poser('ferroview-decor-arbre-ile', [x + h * m.p[0], y + h * m.p[1], z + h * m.p[2]], m.s.map(s => s * h),
            27, h > .06 ? [.043, .035, .010] : [.079, .053, .016]);
        }
      }
    }
    function ajouterTrace(p, renderer, camera, v, liste, circuit) {
      if (!circuit) return;
      if (dernierTrace !== circuit) {
        trace = geometrie.traceCircuit(circuit);
        for (const partie of ['route', 'bordures', 'socle']) {
          renderer.updateShape(geometrie.PREFIXE + 'trace-' + partie, geometrie.aplatir(trace[partie])); compteUploads++;
        }
        dernierTrace = circuit;
      }
      const sourceMiniature = circuitIle === circuit ? ile : null;
      const miniature = sourceMiniature?.presentation || sourceMiniature;
      ileEnAttente = sourceMiniature;
      if (miniature && ileChargee !== sourceMiniature) {
        renderer.updateShape(geometrie.PREFIXE + 'ile-sol', miniature.sol);
        renderer.updateShape(geometrie.PREFIXE + 'ile-tranche', miniature.tranche);
        if (sourceMiniature.presentation) for (const partie of ['route', 'bordures', 'socle']) {
          renderer.updateShape(geometrie.PREFIXE + 'trace-' + partie, miniature[partie]); compteUploads++;
        }
        if (sourceMiniature.presentation) {
          renderer.updateShape(geometrie.PREFIXE + 'glissieres', geometrie.glissieresIle(miniature.points, miniature.stats.largeurChaussee * .5));
          compteUploads++;
        }
        ileChargee = sourceMiniature; compteUploads += 2;
      }
      // Six mètres et non deux : à cette échelle, la carte d'ombre du soleil dessine chaque arbre sans rayer la route.
      p = { ...p, y: p.y + p.height * .081, height: p.height * .902 };
      // D’abord le lacet dans le plan du plateau, ensuite l’inclinaison de la
      // vue. Inverser les deux couchait les arbres lors de la rotation.
      const inclinaison = .303, f = geometrie.cadre(p, camera, v, 6.5), local = matriceFois(euler(inclinaison, 0, .038), euler(0, rotationTrace, 0)), rotation = matriceFois(f.matrice, local);
      const reduction = sourceMiniature?.presentation ? 1 : sourceMiniature?.reductionTrace || 1;
      const points = (miniature?.pointsCadrage || miniature?.points || trace.points).map(pt => appliquer(local, pt.map(v => v * reduction)));
      if (miniature && !miniature.pointsCadrage) {
        for (let i = 0; i < 8; i++) points.push(appliquer(local, [miniature.bornes[i & 1][0], miniature.bornes[(i >> 1) & 1][1], miniature.bornes[(i >> 2) & 1][2]]));
        for (const arbre of miniature.arbres) points.push(appliquer(local, arbre.p.map((x, k) => x + (k === 1 ? arbre.s[1] * .5 : 0))));
      }
      if (miniature && B.ferroviewDecor?.sapin && B.ferroviewDecor.boiser) {
        const l = Math.max(miniature.bornes[1][0] - miniature.bornes[0][0], miniature.bornes[1][2] - miniature.bornes[0][2]);
        const foret = sourceMiniature.foretFerroview ??= B.ferroviewDecor.boiser(miniature.sol, miniature.points || trace.points, l);
        if (foret.socle !== null && foret.socle !== undefined) {
          for (const q of foret.plateau) points.push(appliquer(local, [q[0], foret.socle, q[1]]));
          for (const a of foret.arbres) points.push(appliquer(local, [a.p[0], a.p[1] + a.s[1], a.p[2]]));
        }
      }
      const { echelle, position, largeurPixels, hauteurPixels } = cadrerMiniature(points, f, p);
      if (sourceMiniature) sourceMiniature.cadragePresentation = { largeurPixels, hauteurPixels, inclinaison };
      const axesVoile = geometrie.axes(camera);
      // Ombre de contact sur le fond, sous le bord du plateau. Les ellipses
      // se resserrent au pied de la maquette et suivent le cadrage projeté.
      if (miniature) for (let i = 0; i < 7; i++) {
        const largeur = largeurPixels * (.89 + .032 * i), hauteur = hauteurPixels * (.29 + .052 * i);
        const plan = geometrie.cadre({ x: p.x + (p.width - largeur) * .5, y: p.y + p.height * .996 - hauteur * .72,
          width: largeur, height: hauteur }, camera, v, .85 + i * .003);
        liste.push({ shape: 'sphere', p: plan.p, s: [plan.s[0], plan.s[1], .001], r: plan.r, fx: true,
          alpha: .19 - i * .022, color: [.002, .001, .001], emissive: 0, fog: 0, outdoor: true });
      }
      liste.push({ shape: 'box', p: camera.pos.map((v, k) => v + axesVoile.forward[k] * .9), s: [3, 2, .01], r: geometrie.angles([axesVoile.right, axesVoile.up, axesVoile.forward.map(v => -v)]),
        fx: true, alpha: .965, color: [.044, .033, .025], emissive: .4, fog: 0, outdoor: true });
      if (miniature) {
        for (const [partie, mat, color] of [['sol', 25, [.061, .050, .015]], ...(B.ferroviewDecor?.sapin && B.ferroviewDecor.boiser ? [] : [['tranche', 23, [.205, .172, .130]]])])
          liste.push({ shape: geometrie.PREFIXE + 'ile-' + partie, p: position, s: [echelle, echelle, echelle], r: geometrie.angles(rotation), mat, color, emissive: .105, overlay: true, outdoor: true, surface: 'object' });
        const sapin = B.ferroviewDecor?.sapin;
        if (sapin && B.ferroviewDecor.boiser) {
          const l = Math.max(miniature.bornes[1][0] - miniature.bornes[0][0], miniature.bornes[1][2] - miniature.bornes[0][2]);
          const foret = sourceMiniature.foretFerroview ??= B.ferroviewDecor.boiser(miniature.sol, miniature.points || trace.points, l);
          const angles = geometrie.angles(rotation), place = q => { const d = appliquer(rotation, q); return position.map((x, k) => x + d[k] * echelle); };
          if (foret.talus && talusCharge !== foret) { renderer.updateShape('ferroview-decor-talus', foret.talus); talusCharge = foret; }
          liste.push(foret.talus ? { shape: 'ferroview-decor-talus', p: position, s: [echelle, echelle, echelle], r: angles, mat: 25, color: [.061, .050, .015], emissive: .105, overlay: true, outdoor: true, surface: 'object' }
            : { shape: geometrie.PREFIXE + 'ile-tranche', p: position, s: [echelle, echelle, echelle], r: angles, mat: 23, color: [.205, .172, .130], overlay: true, outdoor: true, surface: 'object' });
          const poser = (nom, a, taille, mat, color) => {
            const m = B.ferroviewDecor.maillage?.(nom); if (!m) return;
            const tourne = euler(0, a.cap || 0, 0), c = appliquer(tourne, m.p.map((v, k) => v * taille[k]));
            liste.push({ shape: 'ferroview-decor-' + nom, p: place(a.p.map((v, k) => v + c[k])), s: m.s.map((v, k) => v * taille[k] * echelle),
              r: geometrie.angles(matriceFois(rotation, tourne)), mat, color, overlay: true, outdoor: true, surface: 'object' });
          };
          for (const a of foret.arbres) poser(a.pin ? 'pin-' + a.variante : 'arbre-ile', a, a.s, 27, a.color);
          for (const a of foret.buissons || []) poser('buisson', a, a.s, 27, a.color);
          for (const a of foret.rochers || []) poser('rocher', a, a.s, 23, a.color);
          for (const a of foret.pierres || []) for (const p of B.ferroviewDecor.affleurements[a.type] || []) poser(p.nom, a, [a.e * p.echelle, a.e * p.echelle, a.e * p.echelle], p.mat, p.mat > 26 ? [.085, .085, .026] : [.118, .104, .088].map(v => v * a.f));
          // Vibreurs rouge et blanc à l'extérieur des virages, et la monoplace rouge en piste, comme sur la maquette.
          const trajet = miniature.points || trace.points, demi = (sourceMiniature.presentation?.stats?.largeurChaussee || l * .033) / 2;
          if (sourceMiniature.presentation) liste.push({ shape: geometrie.PREFIXE + 'glissieres', p: position,
            s: [echelle, echelle, echelle], r: angles, mat: .25, color: [.125, .095, .070], overlay: true, outdoor: true, surface: 'object' });
          const bloc = (centre, axe, taille, color, mat = 17, shape = 'box') => {
            const n = Math.hypot(...axe) || 1, x = axe.map(v => v / n), m = Math.hypot(x[2], x[0]) || 1, z = [x[2] / m, 0, -x[0] / m];
            const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
            liste.push({ shape, p: place(centre), s: taille.map(v => v * echelle), r: geometrie.angles((shape === 'cylinder' ? [x, z, y.map(v => -v)] : [x, y, z]).map(q => appliquer(rotation, q))),
              mat, color, overlay: true, outdoor: true, surface: 'object' });
          };
          for (let i = 1; i < trajet.length - 1; i++) {
            const a = trajet[i - 1], b = trajet[i], c = trajet[i + 1], u = [b[0] - a[0], b[2] - a[2]], w = [c[0] - b[0], c[2] - b[2]];
            const virage = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]), longueur = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
            if (Math.abs(virage) < .045 || !(longueur > 0)) continue;
            const dehors = Math.sign(virage), axe = c.map((v, k) => v - b[k]), h = Math.hypot(axe[0], axe[2]) || 1, morceaux = Math.max(2, Math.round(longueur / (l * .011)));
            for (let j = 0; j < morceaux; j++) {
              const t = (j + .5) / morceaux, o = demi * .90 * dehors;
              bloc([b[0] + axe[0] * t + axe[2] / h * o, b[1] + axe[1] * t + l * .0012, b[2] + axe[2] * t - axe[0] / h * o], axe,
                [longueur / morceaux, l * .0016, demi * .26], (i + j) % 2 ? [.50, .045, .028] : [.62, .56, .48]);
            }
          }
          // Le même modèle que sur la piste, dans son niveau de détail lointain.
          // L'emplacement est choisi une fois dans le repère du circuit pour que
          // la voiture reste immobile sur le bitume quand la maquette pivote.
          if (B.voiture?.modele && B.voiture.poser && trajet.length >= 3) {
            if (!autoIle.length) {
              const miniature = B.voiture.modele({ couleur: [.86, .034, .012], seconde: [.73, .67, .57],
                casque: [.98, .93, .78], combinaison: [.85, .042, .021], pneus: 'slicks', robe: 'exposition' });
              B.voiture.poser(miniature, { ...etatVoiture, braquage: 0 }, autoIle, { detail: 'simple', rouesDetail: 2 });
            }
            if (!foret.voiture) {
              const vue = euler(0, ANGLE_ILE, 0);
              let score = -Infinity;
              for (let i = 1; i < trajet.length - 1; i++) {
                const a = trajet[i - 1], b = trajet[i], c = trajet[i + 1], sens = c.map((v, k) => v - a[k]);
                const n = Math.hypot(...sens), m = Math.hypot(sens[0], sens[2]);
                if (m < 1e-8) continue;
                const x = sens.map(v => v / n), z = [-sens[2] / m, 0, sens[0] / m];
                const y = [-x[1] * z[2], m / n, x[1] * z[0]];
                const q = appliquer(vue, b), note = q[2] - 1.15 * Math.abs(q[0] + .035 * l) + .11 * l * Math.abs(appliquer(vue, x)[0]);
                if (note > score) { score = note; foret.voiture = { axe: [x, y, z], centre: [b[0], b[1] + .0009, b[2]] }; }
              }
            }
            if (foret.voiture) {
              const { axe, centre } = foret.voiture, pose = matriceFois(rotation, axe), taille = demi * .51;
              const appui = appliquer(axe, [.20 * taille, .0001, 0]);
              liste.push({ shape: 'sphere', mat: 7, color: [.015, .009, .005], overlay: true, outdoor: true, surface: 'object',
                p: place(centre.map((v, k) => v + appui[k])), s: [4.1, .06, 1.93].map(v => v * taille * echelle), r: geometrie.angles(pose) });
              for (const o of autoIle) {
                const d = appliquer(axe, o.p);
                liste.push({ shape: o.shape, mat: o.mat, color: o.color, overlay: true, outdoor: true, surface: 'object',
                  p: place(centre.map((v, k) => v + d[k] * taille)), s: o.s.map(v => v * taille * echelle),
                  r: geometrie.angles(matriceFois(pose, euler(...o.r))) });
              }
            }
          }
          // Plateau de métal sombre, lisse, sous la falaise ; un filet doré en souligne l'arête haute.
          const socleY = foret.socle !== null && foret.socle !== undefined ? foret.socle - l * .006 : miniature.bornes[0][1], bord = foret.plateau || [], centreBord = [0, 1].map(k => bord.reduce((s, p) => s + p[k], 0) / (bord.length || 1));
          for (let i = 0; i < bord.length; i++) {
            const a = bord[i], b = bord[(i + 1) % bord.length], axe = [b[0] - a[0], 0, b[1] - a[1]], n = Math.hypot(...axe) || 1, milieu = [(a[0] + b[0]) / 2, socleY, (a[1] + b[1]) / 2];
            bloc(milieu, axe, [n * 1.16, l * .022, l * .011], [.035, .028, .023], 7);
            const dehors = [axe[2] / n, -axe[0] / n], cote = Math.sign((milieu[0] - centreBord[0]) * dehors[0] + (milieu[2] - centreBord[1]) * dehors[1]) || 1;
            bloc([milieu[0] + dehors[0] * cote * l * .0052, socleY + l * .0111, milieu[2] + dehors[1] * cote * l * .0052], axe, [n * 1.12, l * .0016, l * .0016], [.62, .36, .16]);
          }
          if (!foret.talus) for (const [a, b] of foret.pourtour) {
            const d = b.map((v, k) => v - a[k]), n = Math.hypot(...d) || 1, x = d.map(v => v / n), m = Math.hypot(x[2], x[0]) || 1, z = [x[2] / m, 0, -x[0] / m];
            const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
            liste.push({ shape: 'box', p: place(a.map((v, k) => (v + b[k]) / 2)), s: [n * 1.04 * echelle, l * .0032 * echelle, l * .0042 * echelle],
              r: geometrie.angles([x, y, z].map(q => appliquer(rotation, q))), mat: 17, color: [.235, .150, .085], emissive: .10, overlay: true, outdoor: true, surface: 'object' });
          }
        } else for (const arbre of miniature.arbres) {
          const offset = appliquer(rotation, arbre.p), matrice = matriceFois(rotation, euler(...arbre.r));
          liste.push({ shape: arbre.shape, p: position.map((x, k) => x + offset[k] * echelle), s: arbre.s.map(x => x * echelle), r: geometrie.angles(matrice),
            mat: arbre.mat, color: arbre.color, overlay: true, outdoor: true, surface: 'object' });
        }
      }
      for (const [partie, mat, color] of [['socle', 23, [.18, .13, .067]], ['bordures', 0, COULEURS.ambre], ['route', 21, [.097, .088, .078]]]) {
        liste.push({ shape: geometrie.PREFIXE + 'trace-' + partie, p: position, s: [echelle * reduction, echelle * reduction, echelle * reduction], r: geometrie.angles(rotation), mat, color,
          emissive: partie === 'bordures' ? .8 : 0, overlay: true, outdoor: true, surface: 'object' });   // fil de lumière au bord de la route
      }
    }
    // Verre liquide : créé au premier dessin, dans la page réelle seulement. Sans lui, les panneaux restent des volumes.
    let verre, aVitrer = null;
    function verreDe(toile) {
      if (verre === undefined) {
        verre = null;
        try { verre = B.ferroviewVerre?.creer({ document: doc, gpu: options.renderer?.gpu, source: toile || options.canvas }) || null; }
        catch (e) { console.warn('FerroView : panneaux en volume,', String(e?.message || e)); }
        if (racine?.dataset) racine.dataset.fvVerre = verre ? 'oui' : 'non';
      }
      return verre;
    }
    function vitrer(etat) {
      if (!verre || !aVitrer) return;
      const a = aVitrer; aVitrer = null;
      const releve = B.ferroviewReleves?.ECRANS[a.cle] || null;
      verre.dessiner(a.elements, a.v, { releve, repere: releve && B.ferroviewReleves.reperer(a.v), rapide: a.rapide, fondConserve: a.fondConserve, selection, survol, avance, jauge: choix => (parseFloat(doc?.querySelector?.(choix)?.style?.getPropertyValue?.('--val')) || 0) / 100, fenetres: a.fenetres, echelle: Math.min(a.v.width / 1672, a.v.height / 941), filtre: etat.mode === 'overlay' ? [1.05, 1.05, 1.02] : FILTRE_MENU });
    }
    function volumes(renderer, camera, v, liste, etat, pause, elements) {
      const presents = new Set(elements.map(p => p.id));
      for (const [id, slot] of slots) if (!presents.has(id)) { libres.push(slot.numero); slots.delete(id); }
      panneaux = elements.length;
      for (const p of elements) {
        if (p.x + p.width < v.x || p.x > v.x + v.width || p.y + p.height < v.y || p.y > v.y + v.height) continue;
        if (verre && !['tyre', 'pneu', 'circuit'].includes(p.type)) continue;
        if (p.type === 'slider' || p.type === 'curseur') ajouterCurseur(p, renderer, camera, v, liste, pause);
        else if (p.type === 'tyre' || p.type === 'pneu') ajouterPneu(p, camera, v, liste, pause);
        else if (p.type === 'circuit') {
          if (carteActive) continue;
          ajouterTrace(p, renderer, camera, v, liste, etat.circuit);
          if (etat.circuit) ajouterVoisins(renderer, camera, v, liste, etat);
        }
        else ajouterPanneau(p, renderer, camera, v, liste, pause);
      }
    }
    // Les pneus de la Pause sont de vrais volumes devant leur support : le verre laisse voir leur silhouette.
    const silhouettesPneus = new Map();
    function silhouettes(elements, liste, depart, camera, v) {
      if (!elements.some(p => p.type === 'tyre' || p.type === 'pneu')) return [];
      const parType = new Map();
      for (let i = depart; i < liste.length; i++) { const o = liste[i]; if (o.fvPneu) (parType.get(o.fvPneu) || parType.set(o.fvPneu, []).get(o.fvPneu)).push(o); }
      const sortie = [];
      for (const [type, objets] of parType) {
        const cle = JSON.stringify([camera.pos, camera.yaw, camera.pitch, camera.fov, v, objets[0].p, objets[0].s]), avant = silhouettesPneus.get(type);
        if (avant?.cle === cle) { sortie.push(avant.contour); continue; }
        const points = [];
        for (const o of objets) {
          const forme = B.ferroviewPneus?.obtenir(type)?.parties.find(x => x.nom === o.shape); if (!forme?.tri) continue;
          const m = euler(...o.r), pas = Math.max(1, Math.floor(forme.tri.length / 900));
          for (let k = 0; k < forme.tri.length; k += pas) { const q = appliquer(m, forme.tri[k][0].map((x, j) => x * o.s[j])), e = geometrie.projeter(q.map((x, j) => x + o.p[j]), camera, v); points.push([e[0], e[1]]); }
        }
        if (points.length < 3) continue;
        const contour = geometrie.enveloppeConvexe(points); contour.neige = type === 'neige'; silhouettesPneus.set(type, { cle, contour }); sortie.push(contour);
      }
      return sortie;
    }
    function conditions(etat) {
      const fixes = !(etat.ecran === 'preparation' && Number(etat.etape) === 1);
      const k = fixes ? CONDITIONS_FIXES : etat.conditions || etat.reglages || {}, saison = B.saisons?.normaliser(k.saison) || k.saison || 'ete';
      const moment = B.ambiance?.normaliser(k.moment) || k.moment || 'jour';
      const accueil = etat.ecran === 'titre';
      const surIle = etat.ecran === 'preparation' && Number(etat.etape) === 0, cle = [fixes, accueil, surIle, saison, moment, k.meteo || 'soleil', k.forcePluie || 'forte', k.vent || 'naturel', k.mReelle?.pluie, k.mReelle?.nuage, k.mReelle?.mouille, k.mReelle?.neige].join('|');
      if (cle === cleConditions) return false;
      cleConditions = cle;
      const profil = B.saisons?.profil(saison, 'foret');
      meteo = B.meteo?.depuisReel(k.mReelle) || B.meteo?.pour(k.meteo) || B.meteo?.initial(0xFE22013, saison) || { pluie: 0, nuage: .12, mouille: 0, eclair: 0 };
      if (!k.mReelle && k.meteo === 'pluie') meteo.pluie = B.conditionsCourse?.FORCES_PLUIE?.[k.forcePluie] ?? .75;
      const vitesseVent = B.conditionsCourse?.VENTS?.[k.vent]; if (!k.mReelle && Number.isFinite(vitesseVent)) meteo.ventChoisi = vitesseVent;
      // Le menu présente l'état déjà humide annoncé par la météo choisie ; il
      // n'avance aucune horloge de course pour obtenir cette chaussée.
      meteo.mouille = k.mReelle ? meteo.mouille : meteo.pluie > 0 ? Math.min(1, .55 + meteo.pluie) : 0;
      meteo.precipitationsNeige = !!(profil?.neige || k.mReelle?.neige);
      effetMeteo = B.meteo?.ambiance(meteo) || { pluie: meteo.pluie, nuage: meteo.nuage, mouille: meteo.mouille, eclair: 0 };
      // Crépuscule des maquettes : une couverture rompue, que le soleil colore par-dessous.
      if (moment === 'crepuscule' && meteo.pluie > 0) effetMeteo = { ...effetMeteo, nuage: Math.min(effetMeteo.nuage, .46), pluie: 1 };
      const base = profil && B.saisons?.atmosphere ? B.saisons.atmosphere(profil, AMBIANCE) : { ...AMBIANCE };
      if (B.ambiance?.creer && B.ambiance?.appliquer) {
        const ambiance = B.ambiance.creer(base, false);
        B.ambiance.appliquer(ambiance, moment, moment === 'cycle' ? 115 : 0, undefined, meteo.nuage);
        environnement = ambiance.atmosphere;
      } else environnement = base;
      if (fixes || moment === 'crepuscule') environnement = { ...environnement, ...(surIle ? LUMIERE_ILE : meteo.pluie > 0 ? (etat.ecran === 'preparation' ? LUMIERE_CONDITIONS : LUMIERE_PLUIE) : accueil ? LUMIERE_ACCUEIL : LUMIERE) };
      if (saison !== saisonPresentee && decor && profil && B.saisons?.teinte) {
        for (const objet of decor) {
          const famille = objet.mat === 25 ? 'sol' : objet.mat === 27 ? (objet.shape.includes('conifere') ? 'feuillage-persistant' : 'feuillage-caduque') : null;
          if (!famille) continue;
          if (!teintesInitiales.has(objet)) teintesInitiales.set(objet, objet.color.slice());
          const couleur = B.saisons.teinte(profil, famille, teintesInitiales.get(objet), objet.p[0], objet.p[2]);
          objet.color = B.ferroviewDecor?.teinte(objet, couleur, saison) || couleur;
        }
      }
      saisonPresentee = saison;
      conditionsPresentees = { saison, moment, meteo: k.meteo || 'aleatoire', forcePluie: k.forcePluie || 'forte', vent: k.vent || 'naturel', pluie: meteo.pluie, mouille: meteo.mouille, neige: meteo.precipitationsNeige };
      return true;
    }
    // Les forêts peintes de l'Accueil et de Conditions (ferroview-decor.js, foret01 et foret04) remplacent les arbres modelés au couchant.
    const foretPeinte = (vallee, accueil, pilotage) => (vallee || accueil && !pilotage) && conditionsPresentees?.moment === 'crepuscule';
    const mondeDe = (vallee, accueil, pilotage) => decor.filter(o => !(o.foretFerroview && foretPeinte(vallee, accueil, pilotage)) && (pilotage ? !/ilot-(vibreur|joint)/.test(o.shape) : !o.pilotageSeul) && (vallee ? !o.horsAccueil && !o.horsConditions : !o.conditionsSeul && (accueil ? !o.horsAccueil : !o.accueilSeul)))
      .map(o => {
        // Accueil : la futaie de la maquette est dense, verte et à l'ombre ; seule la cime prend l'or. Les feuillages du décor, réglés
        // pour la lumière rasante de la course, y perdent un tiers de leur clarté et leur dominante brune.
        if (accueil && !o.pilotageSeul && o.mat >= 27 && o.mat < 28) {
          // L'herbe du premier plan, elle, est rase et claire au bord du vibreur.
          const teinte = /touffe|gazon|bosquet-(bord|haute)/.test(o.shape) ? [1.35, 1.28, 2.1] : /^lisiere|arbre/.test(o.shape.replace('ferroview-', '')) ? [.42, .52, .47] : [.49, .62, .51];
          return { ...o, color: o.color.map((c, k) => c * teinte[k]) };
        }
        if (!vallee || !(o.voileConditions || o.pivotConditions)) return o;
        const v = { ...o }; if (o.voileConditions) v.color = o.color.map((c, k) => c * o.voileConditions[k]);
        // Arbres de la trouée : rabaissés sous le rideau de la maquette, autour de leur pied.
        if (o.pivotConditions) { const [x, z, f] = o.pivotConditions; v.p = [x + (o.p[0] - x) * f, o.p[1] * f, z + (o.p[2] - z) * f]; v.s = o.s.map(c => c * f); }
        return v; });
    // Une entrée contient uniquement les tableaux immuables utilisés par
    // setNappes. Le GPU ne reçoit que le décor courant. Évacuer le moins
    // récemment visité en premier, y compris si plusieurs météos se succèdent.
    const sols = new Map(), limiteSols = 96 * 1024 * 1024;
    let octetsSols = 0, reprisesSols = 0, constructionsSols = 0, preparationSol = null;
    const cleSol = (vallee, mouillee, dore, accueil, pilotage) =>
      (vallee ? 1 : 0) | (mouillee ? 2 : 0) | (dore ? 4 : 0) | (accueil ? 8 : 0) | (pilotage ? 16 : 0);
    function memoriserSol(cle, nappes) {
      const taille = nappes.reduce((n, p) => n + p.sommets.byteLength + p.indices.byteLength, 0);
      if (!taille || taille > limiteSols || sols.has(cle)) return;
      while (octetsSols + taille > limiteSols) {
        const premier = sols.keys().next().value;
        octetsSols -= sols.get(premier).taille;
        sols.delete(premier);
      }
      sols.set(cle, { nappes, taille }); octetsSols += taille;
    }
    function arreterSol() {
      if (!preparationSol) return;
      preparationSol.worker.terminate();
      URL.revokeObjectURL(preparationSol.url);
      preparationSol = null;
    }
    function viderSols() {
      arreterSol(); sols.clear(); octetsSols = 0; solPresente = null;
    }
    function chargerSol(cle, vallee, mouillee, dore, accueil, pilotage) {
      arreterSol();
      const ancien = sols.get(cle);
      if (ancien) {
        sols.delete(cle); sols.set(cle, ancien); reprisesSols++;
        return ancien.nappes;
      }
      const nappes = B.ferroviewDecor?.nappes?.(vallee, mouillee, dore, accueil, pilotage) || [];
      constructionsSols++;
      memoriserSol(cle, nappes);
      return nappes;
    }
    // Pendant le choix du tracé, préparer en arrière-plan le sol de
    // l'étape suivante. Transfert des tampons sans copie. Si le départ a
    // changé entre-temps, la clé inclut aussi le ciel sur chaussée sèche.
    function anticiperConditions(k) {
      if (!k || !globalThis.Worker || !globalThis.URL?.createObjectURL || !doc?.scripts) return;
      const humide = k.mReelle ? k.mReelle.pluie > 0 && !k.mReelle.neige : k.meteo === 'pluie' && k.saison !== 'hiver';
      const dore = k.moment === 'crepuscule', cle = cleSol(true, humide, dore, false, false);
      if (sols.has(cle) || preparationSol) return;
      let url;
      try {
        const script = Array.from(doc.scripts).find(el => /^\s*\/\/ ---- ferroview-decor\.js ----/.test(el.textContent || ''));
        if (!script) return;
        const code = `\nself.onmessage = ({data}) => {
          const nappes = self.BITUME.ferroviewDecor.nappes(true, data.humide, data.dore, false, false, true);
          self.postMessage(nappes, nappes.flatMap(n => [n.sommets.buffer, n.indices.buffer]));
        };`;
        url = URL.createObjectURL(new Blob([script.textContent, code], {type:'text/javascript'}));
        const worker = new Worker(url, {name:'bitume-conditions'});
        preparationSol = {worker, url};
        worker.onmessage = e => {
          if (worker !== preparationSol?.worker) return;
          memoriserSol(cle, e.data); arreterSol();
        };
        worker.onerror = () => { if (worker === preparationSol?.worker) arreterSol(); };
        worker.postMessage({humide, dore});
      } catch {
        if (preparationSol) arreterSol();
        else if (url) URL.revokeObjectURL(url);
      }
    }
    function prendre(renderer, etat) {
      if (!decor) decor = decorPresentation();
      const vallee = etat.ecran === 'preparation' && Number(etat.etape) === 1, accueil = !vallee && !(etat.ecran === 'preparation' && Number(etat.etape) === 0), pilotage = etat.ecran === 'reglages';
      const change = conditions(etat);
      const mouillee = vallee && meteo.pluie > 0 && !meteo.precipitationsNeige;
      const dore = conditionsPresentees?.moment === 'crepuscule';
      const sol = cleSol(vallee, mouillee, dore, accueil, pilotage);
      const entree = !proprietaire || moteur !== renderer;
      if (entree || solPresente !== sol) {
        const nappes = chargerSol(sol, vallee, mouillee, dore, accueil, pilotage);
        renderer.setNappes(nappes, { staticBounds: true, immutable: true });
        if (entree) renderer.setLots([], { immutable: true });
        renderer.setWorld(mondeDe(vallee, accueil, pilotage), [], environnement, { staticBounds: true, immutable: true });
        solPresente = sol; cleImage = null;
        if (!accueil && !vallee && carteActive) anticiperConditions(etat.conditions);
      } else if (change) renderer.setWorld(mondeDe(vallee, accueil, pilotage), [], environnement, { staticBounds: true, immutable: true });
      if (!entree) return;
      finesseReglee = null; reglerFinesse(renderer, etat, true);
      moteur = renderer; proprietaire = true;
    }
    function precipitations(camera, temps, liste) {
      if (!(meteo?.pluie > 0)) return;
      const neige = meteo.precipitationsNeige, nombre = neige ? Math.min(192, Math.ceil(40 + meteo.pluie * 152)) : Math.min(640, Math.ceil(260 + meteo.pluie * 900));
      const axes = geometrie.axes(camera), tan = Math.tan(camera.fov * Math.PI / 360), aspect = largeur / hauteur;
      for (let i = 0; i < nombre; i++) {
        let goutte = gouttes[i];
        if (!goutte) {
          goutte = { u: grainesPluie(), v: grainesPluie(), distance: 3 + grainesPluie() * 20,
            objet: { shape: 'box', p: [0, 0, 0], s: [1, 1, 1], r: [.03, 0, -.035], fx: true, alpha: .23, color: [.72, .77, .78], emissive: .1, outdoor: true } };
          gouttes.push(goutte);
        }
        const profondeur = goutte.distance, champ = profondeur * tan;
        const x = (goutte.u * 2 - 1) * champ * aspect;
        const phase = ((goutte.v + temps * (neige ? .055 : .48) / (1 + profondeur * .08)) % 1 + 1) % 1;
        const y = (1 - phase * 2) * champ;
        const o = goutte.objet;
        for (let k = 0; k < 3; k++) o.p[k] = camera.pos[k] + axes.forward[k] * profondeur + axes.right[k] * x + axes.up[k] * y;
        o.shape = neige ? 'sphere' : 'box';
        o.s[0] = o.s[2] = neige ? .018 : .0011 + profondeur * .00022;
        o.s[1] = neige ? .018 : .10 + profondeur * .016;
        const couchant = !neige && conditionsPresentees?.moment === 'crepuscule';
        if (couchant) { o.s[0] = o.s[2] = .0007 + profondeur * .00015; o.s[1] = .07 + profondeur * .013; }
        o.color = couchant ? [1.0, .80, .62] : [.72, .77, .78]; o.emissive = couchant ? .28 : .1;
        o.alpha = neige ? .54 : (couchant ? .10 : .13) + meteo.pluie * .18;
        liste.push(o);
      }
    }
    // Rayons de soleil : des lames translucides parallèles à la lumière. Comme le soleil est dans le champ, la perspective
    // les fait rayonner depuis lui ; la profondeur les coupe derrière les troncs et la voiture.
    function rayons(camera, liste) {
      const axes = geometrie.axes(camera), soleil = ecran === 'reglages' ? [-.8836, .2358, -.5675] : LUMIERE.sunDirection, l = Math.hypot(...soleil), d = soleil.map(v => v / l);
      const cote = [axes.up[1] * d[2] - axes.up[2] * d[1], axes.up[2] * d[0] - axes.up[0] * d[2], axes.up[0] * d[1] - axes.up[1] * d[0]];
      const n = Math.hypot(...cote) || 1, u = cote.map(v => v / n), w = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]];
      // Le soleil lui-même, derrière les feuilles des trois grands arbres : un disque vif que l'éblouissement étoile.
      liste.push({ shape: 'sphere', p: camera.pos.map((v, k) => v + d[k] * 17.6), s: [.10, .10, .10], r: [0, 0, 0], fx: true, alpha: 1, color: [1, .80, .50], emissive: 16, fog: 0, outdoor: true });
      // La diffusion est maximale sur l’axe d’une trouée. Cinq lames
      // imbriquées à chaque ouverture atténuent les bords et les extrémités.
      // Six ouvertures gardent les trente instances de la scène initiale.
      const intensite = ecran === 'titre' ? .037 : .066;
      for (const [a,b,largeur,debut,gain] of [
        [-2.7,-1.34,.73,15,.53], [-2.8,-1.76,.39,15,.78], [-2.4,-1.85,.94,12,1],
        [-2.1,-1.95,.35,14,.62], [-1.77,-2.14,.68,13,.83], [-.91,-2.6,.57,16,.47],
      ]) {
        const angle = Math.atan2(b, a), c = Math.cos(angle), si = Math.sin(angle);
        const travers = u.map((v, k) => -v * si + w[k] * c), normale = u.map((v, k) => v * c + w[k] * si);
        const r = geometrie.angles([travers, d, normale]);
        for (let j = 0; j < 5; j++) {
          const longueur = 51 - j * 3.8, axe = debut + j * 1.12 + longueur / 2;
          const alpha = intensite * gain * [.085, .19, .29, .265, .17][j];
          liste.push({ shape: 'box', p: camera.pos.map((v, k) => v + axes.right[k] * a + axes.up[k] * b + d[k] * axe),
            s: [largeur * (1.45 - j * .29), longueur, .01], r, fx: true, alpha, color: [1, .72, .46], emissive: 1.9, fog: 0, outdoor: true });
        }
      }
    }
    function liberer(renderer, restaurer) {
      annulerIle(); masquerCartes(); viderSols(); cleFond = null; ileEnAttente = ileDessinee = null;
      if (!proprietaire) return false;
      proprietaire = false; cleImage = null; suspendreRotationTrace(); etalonner(null); verre?.effacer();
      if (typeof restaurer === 'function') restaurer(renderer || moteur);
      moteur = null;
      return true;
    }
    let toileEtalonnee = null, solPresente = null;
    // Fluidité (David, 14/12/2026 : « l'interface rame énormément »). Le suréchantillonnage ×2 coûtait une image entière à la
    // définition Retina à chaque survol, à chaque pas de l'île et à chaque image de pluie. Tant que l'écran change, le menu se
    // dessine à la définition courante du jeu ; il ne reprend le ×2 qu'une fois immobile depuis 300 ms, pour une image nette.
    let dernierDessin = -1e9, dessinFin = true, finesseReglee = null;
    function reglerFinesse(renderer, etat, fin) {
      const finesse = etat.profil?.rendu?.resolution || 'high', double = fin && (finesse === 'high' || finesse === 'auto' && etat.profil?.rendu?.msaa === 4), cle = finesse + '|' + double;
      if (finesseReglee !== cle) { finesseReglee = cle; renderer.resize(finesse, double ? { minimum: 2 } : undefined); }
    }
    function etalonner(toile) {
      if (toileEtalonnee && toileEtalonnee !== toile) toileEtalonnee.style.filter = '';
      if (toile?.style && toile.style.filter !== ETALONNAGE) toile.style.filter = ETALONNAGE;
      toileEtalonnee = toile?.style ? toile : null;
    }
    function confirmer(renderer, etat = {}) {
      if (!enAttente || detruit) return;
      enAttente = false; vitrer(etat);
      ileDessinee = ileEnAttente; ileEnAttente = null;
      if (etat.mode === 'overlay') framesOverlay++; else framesMenu++;
      erreur = null;
      if (racine?.dataset) racine.dataset.fvRendu = 'pret';
    }
    function frame(etat = {}) {
      if (!actif || detruit || !etat.renderer || etat.renderer.stats?.contextLost || etat.renderer.stats?.deviceLost) return false;
      const renderer = etat.renderer, pause = etat.mode === 'overlay';
      const v = vue(etat.canvas);
      largeur = v.width; hauteur = v.height; ecran = etat.ecran;
      pixelsLargeur = etat.canvas?.width || options.canvas?.width || 0; pixelsHauteur = etat.canvas?.height || options.canvas?.height || 0;
      const circuitVisible = etat.ecran === 'preparation' && Number(etat.etape) === 0;
      const conditionsVisibles = etat.ecran === 'preparation' && Number(etat.etape) === 1;
      const camera = pause ? etat.camera : cameraPresentation(circuitVisible ? 'circuit' : conditionsVisibles ? 'conditions' : etat.ecran, largeur, hauteur);
      if (!camera) return false;
      cameraVue = { pos: camera.pos.slice(), yaw: camera.yaw, pitch: camera.pitch, fov: camera.fov };
      try {
        if (typeof renderer.updateShape !== 'function') throw new Error('Mise à jour des volumes FERRO indisponible');
        const liste = pause ? etat.objets : sorties;
        if (!liste) return false;
        const elements = contours().map(descriptor).filter(Boolean); avancer(elements);
        const traceVisible = !pause && !doc?.hidden && circuitVisible && elements.some(p => p.type === 'circuit');
        if (traceVisible && etat.circuit && renderer.gpu?.device && verreDe(etat.canvas) && cartes === undefined) {
          try { cartes = B.ferroviewCarte?.creer(renderer.gpu, etat.canvas || options.canvas, doc) || null; }
          catch (e) { cartes = null; console.warn('Maquette WebGPU indisponible', e); }
        }
        if (traceVisible && etat.circuit && cartes) carteActive = true; else masquerCartes();
        tenirRotationTrace(Number(etat.temps) || 0, traceVisible, etat.traceFigee);
        let carteDessinee = false;
        if (carteActive) {
          try {
            const vue = cartes.dessiner(etat, elements.find(p => p.type === 'circuit'), v, rotationTrace, options.circuit);
            if (vue) { vueCarte = vue; trace = { source: vue.source }; carteDessinee = true; }
          } catch (e) {
            masquerCartes(); cartes.detruire(); cartes = null;
            console.warn('Retour à la miniature FERRO', e);
          }
        }
        if (!carteActive && traceVisible && etat.circuit) demanderIle(etat.circuit); else annulerIle();
        const temps = mouvementReduit?.matches ? 0 : Math.max(0, Number(etat.temps) || 0) / 1000 % 360;
        const depart = pause ? liste.length : 0;
        let cle = null, fin = true, fond = null, fondConserve = false;
        if (!pause) {
          prendre(renderer, etat);
          // Le fond FERRO, le verre et la carte ont trois rythmes distincts.
          // Un survol ne recharge ni la piste ni la forêt derrière les menus.
          const pluieAnimee = meteo?.pluie > 0 && !mouvementReduit?.matches;
          const fixe = verreDe(etat.canvas) && !pluieAnimee && (!circuitVisible || carteActive) &&
            !elements.some(p => ['tyre', 'pneu'].includes(p.type));
          fond = JSON.stringify([ecran, conditionsVisibles, circuitVisible, cleConditions, v, globalThis.devicePixelRatio,
            etat.profil?.rendu, etat.profil?.effets, pluieAnimee ? Math.floor(temps * 24) : 0]);
          fondConserve = !!fixe && cleFond === fond && cleImage !== null;
          cle = JSON.stringify([fond, etat.etape, etat.circuitIndex, circuitVisible && !carteActive ? rotationTrace : null, revisionIle, etat.pageTitre, etat.ongletReglages,
            elements.map(p => [p.id, p.x, p.y, p.width, p.height, p.layer, p.points, !!selection(p), !!survol(p), avance(p), p.element?.value])]);
          // Une scène sèche immobile ne repasse pas sur le GPU au repos. Les
          // précipitations sont bornées à 24 images/s et figées en mouvement réduit.
          const maintenant = globalThis.performance?.now?.() || 0, immobile = cleImage === cle && (!circuitVisible || carteActive || dernierTrace === etat.circuit);
          // Immobile : rien à redessiner, sauf une dernière image nette 300 ms après une image rapide.
          if (immobile && (dessinFin || maintenant - dernierDessin < 300)) {
            if (carteDessinee) framesMenu++;
            return carteDessinee;
          }
          const anime = traceVisible && !etat.traceFigee || meteo?.pluie > 0 && !mouvementReduit?.matches || elements.some(p => { const a = avancees.get(p.element); return a && a.valeur !== a.vers; });
          fin = !!fixe || immobile || !anime && maintenant - dernierDessin > 300;
          reglerFinesse(renderer, etat, fin); dernierDessin = maintenant; dessinFin = fin;
          // Seules les commandes changent : leurs textures de réfraction
          // restent valides jusqu'au prochain dessin de la scène.
          if (fondConserve) {
            aVitrer = { elements, v, rapide: false, fondConserve, cle: B.ferroviewReleves?.cle(etat), fenetres: [] };
            panneaux = elements.length; enAttente = true; confirmer(renderer, { mode: 'menu' });
            cleImage = cle; return true;
          }
          liste.length = 0;
          if (!circuitVisible) {
            const cadre = conditionsVisibles ? 'conditions' : etat.ecran === 'reglages' ? 'reglages' : 'accueil', cleBranches = cadre + '|' + saisonPresentee;
            if (rameaux?.cle !== cleBranches) rameaux = { cle: cleBranches, objets: cadre === 'accueil' && conditionsPresentees?.moment === 'crepuscule' ? [] : B.ferroviewDecor?.branches?.(cadre, saisonPresentee || 'automne') || [] };
            liste.push(...rameaux.objets);
          }
          if (!circuitVisible) {
            if (!modele && B.voiture) {
              // La carrosserie et ses matériaux restent ceux de Fusée. La
              // livrée ne demande que les pigments : coque claire, plaques rouges.
              modele = B.voiture.modele({ couleur: [.84, .055, .030], seconde: [.66, .625, .575], casque: [.90, .91, .92], combinaison: [.84, .075, .025], pneus: 'slicks', robe: 'exposition' }, { peintureSRVB: true });
              B.voiture.poser(modele, etatVoiture, voiture, { detail: 'complet', rouesDetail: 0, contactSol: contacts ? 1 : 0 });
              B.ferroviewVoiture?.appliquer(voiture);
              // La robe porte ses propres rétroviseurs. Retirer le boîtier,
              // la patte et le miroir d’origine ensemble de chaque côté.
              for (const cote of [-1, 1]) {
                const loin = o => cote * (o.p[2] - etatVoiture.p[2]), avance = o => o.p[0] - etatVoiture.p[0];
                const pieces = voiture.filter(o => /^(bitume-retro-boitier|cylinder|box)$/.test(String(o.shape)) && loin(o) > .28 && loin(o) < .48 && avance(o) > 1.09 && avance(o) < 1.24 && o.p[1] > .60 && o.p[1] < .80);
                if (pieces.length !== 3) continue;
                for (const o of pieces) o.sousCapot = true;
              }
              // Le train garde les quatre mêmes appuis que la voiture en
              // mouvement. Seules les pièces cachées sous la tôle sont omises.
              for (const o of voiture) {
                if (/bitume-(quille|fleche|echappements-(hauts|interieurs|levres))$/.test(o.shape)) o.sousCapot = true;
              }
              // Le vernis (17,125) étale le soleil rasant sur tout le flanc et délave la livrée ; la peinture garde le reflet net.
              for (const o of voiture) {
                const nom = String(o.shape), avance = o.p[0] - etatVoiture.p[0], haut = o.p[1] - etatVoiture.p[1];
                // Le volant et la planche de bord se trouvent sous le capot prolongé de la robe : on ne les pose pas.
                if (!/robe-|ferroview-accueil-|retro/.test(nom) && avance > .85 && avance < 1.36 && o.s[0] < 1 && haut + o.s[1] / 2 > .55 && Math.abs(o.p[2] - etatVoiture.p[2]) < .26) o.sousCapot = true;
                if (o.mat === 17.125) { o.mat = 17; o.vernisFerroview = true; }
                // Jante de magnésium poli : le fond du barillet renvoie le sol, le jonc et l'écrou accrochent la lumière.
                if (/^bitume-jante-(av|ar)/.test(nom)) { o.mat = 17.375; o.color = [.056, .044, .032]; }
                if (/^bitume-rayons-/.test(nom)) { o.mat = 17.375; o.color = [.081, .074, .067]; }
                if (/^bitume-moyeu-roue/.test(nom)) { o.mat = 17.375; o.color = [.106, .090, .072]; }
                if (/bitume-robe-arceau/.test(nom)) { o.mat = 17; o.color = [.040, .035, .031]; }   // chrome sombre
                if (/fond-plat/.test(nom)) { o.mat = 7; o.color = [.060, .054, .050]; }   // plancher sombre
                if (/robe-(aile-vive|capot-vif)/.test(nom)) o.color = [.97, .050, .022];
                if (/robe-aile-claire/.test(nom)) { o.mat = 7; o.vernisFerroview = false; o.color = [.88, .75, .70]; }   // volets inclinés vers la caméra : le blanc de caisse y brûlait
                if (/robe-caisson-claire/.test(nom)) { o.mat = 7; o.vernisFerroview = false; o.color = [1.19, 1.14, 1.14]; }   // dessus de ponton à plat sous le soleil : même raison
                if (/robe-appui$/.test(nom)) o.color = [.175, .155, .145];
                if (/robe-(deflecteur|caisson-bouche|fonds|goutte-dedans)$|^bitume-pontons-conduits/.test(nom)) { o.mat = 7; o.color = [.085, .068, .056]; }   // l'intérieur des pontons se lit dans l'ombre
                if (/robe-bras$/.test(nom)) o.color = [.017, .014, .012];   // tubes noirs : seul le reflet les dessine
                if (/robe-rotules$/.test(nom)) o.color = [.024, .022, .021];
                if (/robe-(goutte-claire|capot-clair)$/.test(nom)) o.color = o.color.map((v, k) => v * [1.13, 1.04, 1.31][k]);   // blanc crème rosé de la maquette
                if (/robe-trappes$/.test(nom)) o.color = [.48, .49, .47];
                  // face au soleil rasant, le rouge de caisse virait au rose
                // Saute-vent bas et tendu de la maquette : le verre et son jonc s'abaissent ensemble, le pied reste posé sur la coque.
                if (/jonc-bulle$/.test(nom)) { o.mat = 17; o.color = [.19, .15, .12]; }
                if (/robe-retro$/.test(nom)) { o.mat = 17; o.vernisFerroview = false; o.color = [.62, .030, .016]; }
                // Pare-brise fumé de la maquette : on voit le poste de pilotage au travers.
                if (/robe-bulle$/.test(nom)) { o.surfaceVerre = undefined; o.fx = true; o.alpha = .56; o.color = [.075, .079, .092]; }
              }
            }
            const pluie = !!(conditionsVisibles && meteo?.pluie > 0 && !meteo.precipitationsNeige);
            // Les précipitations animent le décor. La partition des roues et des
            // pigments reste fixe, sans allocations par image sous la pluie.
            if (modele) {
              const auto = exposition[+pluie] ||= monoplaceExposition(voiture, pluie);
              liste.push(...(ecran === 'titre' ? (exposition[2] ||= finitionsAccueil(auto)) : auto));
            }
          }
        } else camera.overlayNear = Math.min(camera.overlayNear || camera.near || .04, .008);
        ileEnAttente = null;
        if (!pause) precipitations(camera, temps, liste);
        verreDe(etat.canvas);
        volumes(renderer, camera, v, liste, etat, pause, elements);
        aVitrer = verre ? { elements, v, rapide: !pause && !fin, cle: B.ferroviewReleves?.cle(etat), fenetres: silhouettes(elements, liste, depart, camera, v) } : null;
        meshes = liste.length - depart;
        enAttente = meshes > 0 || carteActive;
        if (!pause && !(meteo?.pluie > 0) && environnement?.night === 0 && environnement.skyBottom === LUMIERE.skyBottom && !circuitVisible && (ecran === 'reglages' || ecran === 'titre')) rayons(camera, liste);
        if (!pause) {
          renderer.draw(camera, liste, { time: temps, weather: effetMeteo, contacts: circuitVisible ? null : contacts,
            shadows: etat.profil?.effets?.ombres ?? true, sunOnly: true, msaa: etat.profil?.rendu?.msaa === undefined || etat.profil.rendu.msaa === 4,
            reflections: !!meteo?.mouille && (etat.profil?.effets?.reflets ?? !['non', 'off'].includes(etat.reglages?.reflets)),
            torch: false, bloom: etat.profil?.effets?.halo ?? true, brightness: 1, adaptive: false,
            // Voûte d'arbres : au sec, les vernis renvoient la lisière et ses trouées, pas un ciel uni. Mouillée, la route garde son horizon dégagé.
            photo: meteo?.mouille || meteo?.pluie > 0 ? 1.5 : 1.94,
            optique: pause ? null : OPTIQUE[circuitVisible ? 'ile' : conditionsVisibles ? 'conditions' : etat.ecran === 'reglages' ? 'pilotage' : ecran === 'titre' ? 'titre' : 'accueil'] });
          etalonner(etat.canvas || options.canvas); confirmer(renderer, { mode: 'menu' });
          cleImage = cle; cleFond = fond; dessinsFond++;
        }
        return enAttente || !pause && (meshes > 0 || carteActive);
      } catch (e) {
        enAttente = false; ileEnAttente = ileDessinee = null; erreur = String(e?.message || e);
        if (racine?.dataset) delete racine.dataset.fvRendu;
        if (!fauteSignalee) { console.warn('FerroView : le menu garde son rendu DOM.', erreur); fauteSignalee = true; }
        return false;
      }
    }
    function invalider() { for (const slot of slots.values()) slot.cle = null; voisins.clear(); dernierTrace = ileChargee = null; cleImage = null; }
    function detruire() {
      detruit = true; exposition.length = 0; viderSols(); cartes?.detruire(); cartes = null; vueCarte = null; verre?.detruire(); verre = null; avancer([]); sorties.length = voiture.length = 0; slots.clear(); voisins.clear(); posesPneus.clear(); decor = modele = trace = null;
      doc?.removeEventListener?.('visibilitychange', visibilite); annulerIle(); cacheIles.clear(); ile = ileChargee = ileEnAttente = ileDessinee = codeIle = null;
      etatIle = { statut: 'detruite', cache: 0 };
      if (racine?.dataset) delete racine.dataset.fvRendu;
    }
    function stats() {
      return { actif: actif && !detruit, proprietaire, framesMenu, framesOverlay, backend: moteur?.stats?.backend || options.renderer?.stats?.backend || null,
        width: largeur, height: hauteur, renderWidth: pixelsLargeur, renderHeight: pixelsHauteur, meshes, panneaux, formesReservees: actif ? geometrie.PANNEAUX * 2 + 9 + (B.ferroviewPneus?.compter().formes || 0) + (B.ferroviewDecor?.BUDGET.formesPrivees || 0) + (B.ferroviewVoiture?.compter?.().formes || 0) : 0, uploads: compteUploads,
        dessinsFond, sols: { octets: octetsSols, nombre: sols.size, reprises: reprisesSols, constructions: constructionsSols, enCours: !!preparationSol }, ile: vueCarte ? { statut: 'prete', mode: 'webgpu', dessinee: true, cache: vueCarte.cache,
          images: vueCarte.images, uploads: vueCarte.uploads, presentation: vueCarte.presentation, cadragePresentation: vueCarte.cadragePresentation } : { ...etatIle, dessinee: !!ile && ileDessinee === ile, presentation: ile?.presentation?.stats || null, cadragePresentation: ile?.cadragePresentation || null },
        ecran, camera: cameraVue, mouvementReduit: !!mouvementReduit?.matches, conditions: conditionsPresentees && { ...conditionsPresentees }, erreur, trace: trace ? { points: vueCarte?.presentation.points || trace.source.n, reliefMetres: trace.source.altitudeMax - trace.source.altitudeMin,
          diametreMetres: trace.source.diametre, echelleAltitude: 1, rotation: rotationTrace, pause: traceFigee, animee: traceAnimee } : null };
    }
    return { frame, confirmer, liberer, invalider, detruire, stats };
  }
  B.ferroviewScene = { installer, programmeIle, cadrerMiniature, cameraPresentation };
})(globalThis.BITUME = globalThis.BITUME || {});
