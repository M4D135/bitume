/* BITUME — jour et nuit sur les circuits ; palette féerique réservée à Haut-Col.
   Cycle de six minutes (David, 28/11 : « lever soleil, jour, coucher soleil, nuit »). Le soleil quitte sa place de
   midi, descend vers l'horizon à l'ouest et s'y couche ; à la nuit, la lune prend la place de midi ; au matin, le
   soleil paraît à l'est et remonte jusqu'à midi. Le jour et la nuit gardent ainsi la direction de midi du décor,
   celle de sa carte d'ombre lointaine (src/ombres.js) : la carte ne se perd qu'au coucher et au lever, quand le
   soleil bouge. Aux heures bleues, la lumière passe d'un astre à l'autre presque éteinte : l'ombre ne saute pas. */
(function (B) {
  'use strict';
  const MODES = Object.freeze(['jour', 'crepuscule', 'nuit', 'cycle']);
  const DUREE_CYCLE = 360;
  const CHAMPS = ['skyTop', 'skyBottom', 'fog', 'sunColor', 'ambient'];
  const CREPUSCULE = Object.freeze({
    skyTop: [.095, .075, .22], skyBottom: [.62, .29, .28], fog: [.23, .24, .34],
    sunColor: [.69, .43, .32], ambient: [.24, .24, .34],
  });
  const NUIT = Object.freeze({
    skyTop: [.004, .008, .027], skyBottom: [.025, .047, .105], fog: [.035, .061, .115],
    sunColor: [.23, .32, .48], ambient: [.15, .20, .30],
  });
  const CREPUSCULE_NATURE = Object.freeze({
    skyTop: [.10, .115, .19], skyBottom: [.66, .35, .23], fog: [.24, .27, .32],
    sunColor: [.76, .49, .32], ambient: [.25, .26, .30],
  });
  const NUIT_NATURE = Object.freeze({
    skyTop: [.006, .012, .025], skyBottom: [.035, .055, .085], fog: [.045, .065, .095],
    sunColor: [.25, .31, .40], ambient: [.17, .20, .25],
  });
  // Palettes du cycle entre le jour du décor et la nuit. Soir : l'heure dorée (soleil à une vingtaine de degrés),
  // le couchant (soleil sur l'horizon, ciel orangé), l'heure bleue (horizon mauve). Matin : l'heure bleue (horizon
  // lavande), le levant (soleil sur l'horizon, ciel rose pêche), l'heure dorée, plus pâle que celle du soir.
  // Les teintes chaudes sont franches : AgX, le rendu par défaut, éteint les couleurs claires, et une heure dorée
  // beige sortait grise à l'écran (captures du 28/11).
  const OR_SOIR = Object.freeze({
    skyTop: [.12, .25, .50], skyBottom: [.94, .60, .27], fog: [.72, .54, .34],
    sunColor: [1.45, .88, .44], ambient: [.34, .30, .28],
  });
  const COUCHANT = Object.freeze({
    skyTop: [.11, .12, .30], skyBottom: [.98, .40, .14], fog: [.56, .34, .24],
    sunColor: [1.20, .50, .20], ambient: [.28, .21, .22],
  });
  const BLEUE_SOIR = Object.freeze({
    skyTop: [.022, .04, .16], skyBottom: [.24, .17, .35], fog: [.11, .12, .22],
    sunColor: [.20, .24, .34], ambient: [.12, .13, .24],
  });
  const BLEUE_MATIN = Object.freeze({
    skyTop: [.03, .065, .19], skyBottom: [.25, .25, .42], fog: [.14, .17, .28],
    sunColor: [.20, .24, .34], ambient: [.14, .16, .27],
  });
  const LEVANT = Object.freeze({
    skyTop: [.15, .19, .42], skyBottom: [.98, .53, .34], fog: [.62, .44, .36],
    sunColor: [1.15, .58, .30], ambient: [.28, .24, .29],
  });
  const OR_MATIN = Object.freeze({
    skyTop: [.10, .27, .56], skyBottom: [.90, .67, .40], fog: [.62, .54, .41],
    sunColor: [1.38, .98, .60], ambient: [.32, .31, .32],
  });

  // Le cycle, en secondes : t = 0 au départ, en plein jour. Entre deux repères, les couleurs vont droit de l'une à
  // l'autre ; elles quittent le jour et la nuit, et y arrivent, en douceur.
  const REPERES = Object.freeze([
    [0, 'jour'], [90, 'jour'], [115, 'orSoir'], [132, 'couchant'], [155, 'bleueSoir'], [172, 'nuit'],
    [282, 'nuit'], [296, 'bleueMatin'], [307, 'levant'], [326, 'orMatin'], [345, 'jour'], [DUREE_CYCLE, 'jour'],
  ]);
  const NUIT_DEBUT = 172, NUIT_FIN = 282;
  // Course du soleil : il part de midi à 90 s et touche l'horizon, à l'ouest, à 134 s (FERRO le tient à 7° au-dessus,
  // render-shared.js, environmentInfo) ; sa lumière s'éteint ; à 142 s, presque éteinte, la lune prend la place de
  // midi et s'allume. Au matin, la lune s'éteint ; à 305 s le soleil paraît à l'est, y reste quatre secondes, puis
  // remonte jusqu'à midi à 345 s.
  const COUCHER = Object.freeze([90, 134]), LEVER = Object.freeze([309, 345]);
  const BASCULE_SOIR = 142, BASCULE_MATIN = 305;
  // Force de l'astre (facteur de sunColor) : 3 % à chaque bascule.
  const ETEINTE = .03;
  const PHASES = Object.freeze(['jour', 'coucher', 'crepuscule', 'nuit', 'aube', 'lever']);

  const lisser = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  const normaliser = mode => MODES.includes(mode) ? mode : 'jour';
  const tempsCycle = temps => (Number.isFinite(temps) ? Math.max(0, temps) : 0) % DUREE_CYCLE;

  function phaseCycle(temps) {
    const t = tempsCycle(temps);
    return t < COUCHER[0] || t >= LEVER[1] ? 'jour' : t < BASCULE_SOIR ? 'coucher' : t < NUIT_DEBUT ? 'crepuscule'
      : t < NUIT_FIN ? 'nuit' : t < BASCULE_MATIN ? 'aube' : 'lever';
  }

  // Part de nuit (lampes, phares, étoiles, lune) : nulle tant que le soleil éclaire, pleine de 172 s à 282 s. Elle ne
  // monte qu'après la bascule du soir et retombe à zéro avant celle du matin : FERRO dessine la lune là où est
  // l'astre, et elle ne doit jamais paraître à la place du soleil couchant.
  function nuitCycle(temps) {
    const t = tempsCycle(temps);
    if (t < BASCULE_SOIR || t >= BASCULE_MATIN) return 0;
    if (t < NUIT_DEBUT) return lisser((t - BASCULE_SOIR) / (NUIT_DEBUT - BASCULE_SOIR));
    if (t < NUIT_FIN) return 1;
    return 1 - lisser((t - NUIT_FIN) / (BASCULE_MATIN - NUIT_FIN));
  }

  // Force de l'astre : elle tombe à 3 % juste avant chaque bascule, puis remonte.
  function forceAstre(t) {
    if (t >= 130 && t < BASCULE_SOIR) return 1 - (1 - ETEINTE) * lisser((t - 130) / (BASCULE_SOIR - 130));
    if (t >= BASCULE_SOIR && t < 162) return ETEINTE + (1 - ETEINTE) * lisser((t - BASCULE_SOIR) / (162 - BASCULE_SOIR));
    if (t >= 293 && t < BASCULE_MATIN) return 1 - (1 - ETEINTE) * lisser((t - 293) / (BASCULE_MATIN - 293));
    if (t >= BASCULE_MATIN && t < 318) return ETEINTE + (1 - ETEINTE) * lisser((t - BASCULE_MATIN) / (318 - BASCULE_MATIN));
    return 1;
  }

  // Angle du soleil sur sa course (radians) : 0 à midi, π/2 à l'horizon ouest, −π/2 à l'horizon est. Nul la nuit :
  // la lune est à la place de midi.
  function angleSoleil(t) {
    if (t >= COUCHER[0] && t < BASCULE_SOIR) return Math.PI / 2 * lisser((t - COUCHER[0]) / (COUCHER[1] - COUCHER[0]));
    if (t >= BASCULE_MATIN && t < LEVER[1]) return -Math.PI / 2 * (1 - lisser((t - LEVER[0]) / (LEVER[1] - LEVER[0])));
    return 0;
  }

  // Bascule de la Route sans fin : le nouveau tronçon arrive avec son propre ciel (son thème, sa brume). L'ambiance
  // qui prend le relais part des couleurs de l'ancienne et les rejoint en FONDU secondes. Les deux suivent le même
  // cycle pendant ce temps : la lumière, la nuit et la course du soleil restent celles de l'heure.
  const FONDU = 6;

  // course (src/soleil.js) : celle du soleil dans la saison et au lieu du circuit. Elle donne le crépuscule, le trajet du cycle
  // et, à l'horloge réelle, la position de l'heure. Sans elle, l'ancien arc entre le midi du décor et l'horizon reste en place.
  function creer(base, montagne, course = null) {
    const jour = {}, atmosphere = { ...base, night: 0 };
    for (const cle of CHAMPS) {
      jour[cle] = Array.from(base[cle]);
      atmosphere[cle] = Array.from(base[cle]);
    }
    // Direction de midi : gardée telle que le décor la donne, pour que FERRO retrouve exactement celle de sa carte
    // d'ombre lointaine. Axes de la course du soleil : midi normalisé, et l'horizontale qui lui est perpendiculaire.
    const s = base.sunDirection;
    let midi = null, axeMidi = null, axeOuest = null;
    if (Array.isArray(s) && s.length >= 3 && s.slice(0, 3).every(Number.isFinite) && Math.hypot(s[0], s[1], s[2]) > 1e-6) {
      midi = [s[0], s[1], s[2]];
      const n = Math.hypot(s[0], s[1], s[2]), h = Math.hypot(s[0], s[2]);
      axeMidi = [s[0] / n, s[1] / n, s[2] / n];
      axeOuest = h > 1e-6 ? [-s[2] / h, 0, s[0] / h] : [1, 0, 0];
      atmosphere.sunDirection = midi.slice();
    }
    const heure = { ...atmosphere };
    for (const cle of CHAMPS) heure[cle] = atmosphere[cle].slice();
    return { montagne: !!montagne, course: midi ? course : null, soleilSoir: midi && course ? course.soir : null, soleilReel: null, jour, atmosphere, heure, nuit: 0, revision: 0, revisionHeure: 0,
      heurePubliee: -1, nuagePublie: -1, valeur: -1, phase: 'jour', midi, axeMidi, axeOuest,
      brume: base.fogDensity, relais: null, soirCycle: null, force: 1 };
  }

  // etat prend la suite d'ancien : son premier passage dans appliquer fixe le départ du fondu. Une chaîne de relais
  // reste courte : l'ancien termine son propre fondu, mais celui qu'il remplaçait n'en a plus.
  function relayer(etat, ancien, duree = FONDU) {
    if (!etat || !ancien || ancien === etat || !(duree > 0)) return etat;
    if (ancien.relais) ancien.relais.ancien.relais = null;
    etat.relais = { ancien, debut: null, duree };
    return etat;
  }

  function poserSoleil(etat, angle) {
    const d = etat.heure.sunDirection, m = etat.midi;
    if (!m || !d) return;
    if (angle === 0) { d[0] = m[0]; d[1] = m[1]; d[2] = m[2]; return; }
    if (etat.course) { etat.course.trajet(d, angle / (Math.PI / 2)); return; }
    const N = etat.axeMidi, W = etat.axeOuest, c = Math.cos(angle), s = Math.sin(angle);
    d[0] = c * N[0] + s * W[0]; d[1] = c * N[1] + s * W[1]; d[2] = c * N[2] + s * W[2];
  }

  function appliquerSeul(etat, mode, temps, taux) {
    if (mode === 'reel') return appliquerTaux(etat, taux, true);
    if (mode === 'cycle') return appliquerCycle(etat, tempsCycle(temps));
    appliquerTaux(etat, mode === 'jour' ? 0 : mode === 'nuit' ? 1 : .5);
    if (mode === 'crepuscule' && etat.soleilSoir) for (let i = 0; i < 3; i++) etat.heure.sunDirection[i] = etat.soleilSoir[i];
    return etat;
  }

  // temps : l'horloge de la course. Pendant un relais, tout se recalcule à chaque image, sans allocation ; sans
  // horloge, le relais tombe et le nouveau ciel s'applique d'un coup.
  function appliquerMoment(etat, mode, temps, taux) {
    mode = mode === 'reel' ? 'reel' : normaliser(mode);
    const r = etat.relais;
    if (!r) return appliquerSeul(etat, mode, temps, taux);
    if (!Number.isFinite(temps)) { etat.relais = null; etat.heure.fogDensity = etat.brume; etat.valeur = NaN; return appliquerSeul(etat, mode, temps, taux); }
    if (r.debut === null) r.debut = temps;
    const u = (temps - r.debut) / r.duree, d = etat.heure;
    etat.valeur = NaN;
    appliquerSeul(etat, mode, temps, taux);
    if (!(u < 1)) { etat.relais = null; d.fogDensity = etat.brume; return etat; }
    const a = appliquerMoment(r.ancien, mode, temps, taux).heure, m = lisser(u);
    for (const cle of CHAMPS) for (let i = 0; i < 3; i++) d[cle][i] = a[cle][i] + (d[cle][i] - a[cle][i]) * m;
    if (Number.isFinite(a.fogDensity) && Number.isFinite(etat.brume)) d.fogDensity = a.fogDensity + (etat.brume - a.fogDensity) * m;
    return etat;
  }

  function palette(etat, cle) {
    switch (cle) {
      case 'jour': return etat.jour;
      case 'orSoir': return OR_SOIR;
      case 'couchant': return etat.montagne ? CREPUSCULE : COUCHANT;
      case 'bleueSoir': return BLEUE_SOIR;
      case 'nuit': return etat.montagne ? NUIT : NUIT_NATURE;
      case 'bleueMatin': return BLEUE_MATIN;
      case 'levant': return LEVANT;
      default: return OR_MATIN;
    }
  }

  function appliquerCycle(etat, t) {
    // Le jour et la nuit ne changent rien : une seule écriture en entrant. Ailleurs, une écriture par soixantième de
    // seconde de cycle au plus (le soleil bouge à chaque image, sans saut d'ombre).
    const valeur = t < COUCHER[0] || t >= LEVER[1] ? -2 : t >= NUIT_DEBUT && t < NUIT_FIN ? -3 : 1e6 + Math.round(t * 60);
    if (valeur === etat.valeur) return etat;
    etat.valeur = valeur;
    let k = 1;
    while (k < REPERES.length - 1 && REPERES[k][0] <= t) k++;
    const ta = REPERES[k - 1][0], tb = REPERES[k][0];
    const a = palette(etat, REPERES[k - 1][1]), b = palette(etat, REPERES[k][1]);
    const u = Math.max(0, Math.min(1, (t - ta) / (tb - ta)));
    const depart = ta === COUCHER[0] || ta === NUIT_FIN, arrivee = tb === NUIT_DEBUT || tb === LEVER[1];
    const m = depart && arrivee ? lisser(u) : depart ? u * u : arrivee ? 1 - (1 - u) * (1 - u) : u;
    for (const cle of CHAMPS) for (let i = 0; i < 3; i++)
      etat.heure[cle][i] = a[cle][i] + (b[cle][i] - a[cle][i]) * m;
    // De la bascule du soir à celle du matin, l'astre est la lune : sa lumière garde la couleur de la nuit, jamais
    // l'orangé du ciel qui l'entoure.
    if (t >= BASCULE_SOIR && t < BASCULE_MATIN) {
      const lune = palette(etat, 'nuit').sunColor;
      for (let i = 0; i < 3; i++) etat.heure.sunColor[i] = lune[i];
    }
    const force = forceAstre(t);
    if (force !== 1) for (let i = 0; i < 3; i++) etat.heure.sunColor[i] *= force;
    // Le soir photographique suit le soleil couchant et s'éteint avec lui : attaché à la part de nuit, qui ne monte qu'après
    // la bascule, il dorait la lune.
    etat.soirCycle = lisser((t - 96) / 32) * (1 - lisser((t - 130) / (BASCULE_SOIR - 130)));
    etat.force = force;
    const nuit = nuitCycle(t);
    etat.nuit = nuit; etat.heure.night = nuit;
    etat.phase = phaseCycle(t);
    poserSoleil(etat, angleSoleil(t));
    etat.revisionHeure++;
    return etat;
  }

  // Horloge réelle : le taux vient de la course (de l’hôte en ligne), sans accélération du temps. L'horloge de la
  // course (temps) ne sert qu'au fondu d'un relais.
  function appliquerReel(etat, taux, temps, nuage) {
    return appliquer(etat, 'reel', temps, taux, nuage);
  }

  function appliquerTaux(etat, taux, reel = false) {
    const nuit = Number.isFinite(taux) ? Math.max(0, Math.min(1, taux)) : 0;
    etat.nuit = nuit;
    // Pas de normalisation/allocation moteur à chaque image : un changement de 1/512 suffit pour la lumière.
    const valeur = Math.round(nuit * 512);
    if (valeur === etat.valeur) return etat;
    etat.valeur = valeur; etat.soirCycle = null; etat.force = 1;
    const crepuscule = etat.montagne ? CREPUSCULE : CREPUSCULE_NATURE, cielNuit = etat.montagne ? NUIT : NUIT_NATURE;
    const n = valeur / 512, debut = n <= .5 ? etat.jour : crepuscule, fin = n <= .5 ? crepuscule : cielNuit;
    const melange = lisser(n <= .5 ? n * 2 : (n - .5) * 2);
    for (const cle of CHAMPS) for (let i = 0; i < 3; i++)
      etat.heure[cle][i] = debut[cle][i] + (fin[cle][i] - debut[cle][i]) * melange;
    // Horloge réelle : le soleil est à la place de son heure ; il s'éteint à la bascule, où la lune prend celle du décor.
    if (reel && etat.soleilReel) {
      etat.force = ETEINTE + (1 - ETEINTE) * lisser(Math.abs(n - .5) / .12);
      for (let i = 0; i < 3; i++) etat.heure.sunColor[i] *= etat.force;
      const h = Math.asin(Math.max(-1, Math.min(1, etat.soleilReel[1]))) * 180 / Math.PI;
      etat.soirCycle = n < .5 ? lisser((20 - h) / 12) * lisser((.5 - n) / .12) : 0;
    }
    etat.heure.night = n;
    etat.phase = n < .15 ? 'jour' : n > .85 ? 'nuit' : 'crepuscule';
    poserSoleil(etat, 0);
    if (reel && etat.soleilReel && n < .5) for (let i = 0; i < 3; i++) etat.heure.sunDirection[i] = etat.soleilReel[i];
    etat.revisionHeure++;
    return etat;
  }

  // La couche nuageuse diffuse la lumière directe dans le ciel entier. FERRO atténue déjà le soleil
  // et applique la brume de pluie. Ici on règle leur couleur et la lumière diffuse reçue par la piste.
  // Le ciel de l'heure reste intact pour le fondu entre deux tronçons et pour les éclaircies.
  const ZENITH = [.52, .84, 1.16], HORIZON = [.94, 1.03, 1.08];
  const SOLEIL = [1.16, 1.07, .99], OMBRE = [.96, 1.06, 1.18];
  const CIEL_COUVERT = [.30, .37, .45], HORIZON_COUVERT = [.72, .76, .79];
  const DIFFUS = [.145, .168, .19], AIR = [.69, .73, .77];
  const OR_DIRECT = [.27, .045, -.10], BLEU_DIFFUS = [-.12, .035, .28];

  // Lumière photographique (David, 13/12/2026 : la qualité des maquettes FerroView en course). Le soleil ne valait que quatre
  // fois l'ambiance : ni ombre franche, ni matière lisible, et une brume claire par-dessus. On rétablit le rapport d'une
  // photo en plein soleil, plus chaud et plus bas en fin de journée ; un ciel couvert le réduit, la nuit n'y touche pas.
  const SOIR = { soleil: [5.0, 2.85, 1.20], ambiante: [.235, .226, .228], zenith: [.070, .070, .092], horizon: [.64, .32, .110], brume: [.098, .068, .042] };
  // Le ciel bas se reflète dans l'enrobé et la carrosserie. FERRO atténue encore
  // le direct et la voûte avec les précipitations. Sous les arbres, garder une
  // lumière diffuse légèrement froide pour détacher les ombres du contre-jour.
  const SOIR_COUVERT = { soleil: [6.25, 3.80, 1.80], ambiante: [.188, .180, .196], zenith: [.079, .072, .160], horizon: [.67, .338, .150], brume: [.139, .098, .072] };
  function photographier(a, etat, couvert) {
    const n = etat.heure.night || 0, jour = 1 - lisser(n * 2), part = n <= .5 ? 1 : 1 - lisser((n - .5) * 2), soir = etat.soirCycle ?? (1 - jour) * part;
    etat.soir = 0;
    if (part <= 0) return;
    // Fin de journée : le soleil bas passe sous la couverture, même après la pluie (maquette 05-pause).
    const gris = couvert; etat.soir = soir;
    couvert *= 1 - .70 * soir;
    const clair = 1 - couvert;
    // Plein jour : +40 % de direct suffit avec l'ambiante réduite ; à +95 %, murs clairs et plaques d'aileron brûlaient.
    for (let i = 0; i < 3; i++) {
      const direct = a.sunColor[i] * (1 + .40 * clair), diffus = a.ambient[i] * (1 - .34 * clair) * (1 + [.10, .02, -.24][i] * clair);
      const cibles = [direct, diffus, a.skyTop[i] * (1 - .18 * clair), a.skyBottom[i], a.fog[i] * (1 - .20 * clair)];
      const teinte = ['soleil', 'ambiante', 'zenith', 'horizon', 'brume'].map(q => SOIR[q][i] + (SOIR_COUVERT[q][i] - SOIR[q][i]) * gris);
      const crepuscule = [teinte[0] * etat.force * (1 - .55 * couvert), ...teinte.slice(1)];
      const [s, d, z, h, b] = cibles.map((v, k) => v + (crepuscule[k] - v) * soir);
      a.sunColor[i] += (s - a.sunColor[i]) * part; a.ambient[i] += (d - a.ambient[i]) * part;
      a.skyTop[i] += (z - a.skyTop[i]) * part; a.skyBottom[i] += (h - a.skyBottom[i]) * part; a.fog[i] += (b - a.fog[i]) * part;
    }
    if (Number.isFinite(a.fogDensity)) a.fogDensity *= 1 - (.45 + .25 * soir) * clair * part;
    // Soir de pluie : l'humidité tient entre les arbres et détache les troncs en plans successifs (maquette 05-pause).
    if (Number.isFinite(a.fogDensity)) a.fogDensity = Math.max(a.fogDensity, .00215 * soir * gris * part);
    if (soir > 0 && n <= .5) a.night = n * (1 - soir);
  }

  function appliquer(etat, mode, temps, taux, nuage) {
    appliquerMoment(etat, mode, temps, taux);
    const niveau = etat.nuit === 1 || !Number.isFinite(nuage) ? -1 : Math.round(lisser((nuage - .25) / .66) * 96);
    if (etat.heurePubliee === etat.revisionHeure && etat.nuagePublie === niveau) return etat;
    etat.heurePubliee = etat.revisionHeure; etat.nuagePublie = niveau;
    const h = etat.heure, a = etat.atmosphere;
    a.night = h.night; a.fogDensity = h.fogDensity;
    if (niveau < 0) {
      for (const cle of CHAMPS) for (let i = 0; i < 3; i++) a[cle][i] = h[cle][i];
    } else {
      const jour = 1 - etat.nuit, couvert = niveau / 96 * jour;
      // Les teintes de l'heure pilotent la transition au lever et au coucher, y compris aux deux bascules de l'astre.
      const midi = etat.jour.sunColor;
      const or = lisser((h.sunColor[0] * midi[2] - h.sunColor[2] * midi[0]) / .72) * (1 - couvert) * jour;
      if (Number.isFinite(h.fogDensity)) a.fogDensity = h.fogDensity * (1 - .34 * jour + .52 * couvert + .22 * or);
      const intensite = Math.min(1, .2126 * h.sunColor[0] + .7152 * h.sunColor[1] + .0722 * h.sunColor[2]);
      for (let i = 0; i < 3; i++) {
        const zenith = h.skyTop[i] * (1 + (ZENITH[i] - 1) * jour);
        const horizon = h.skyBottom[i] * (1 + (HORIZON[i] - 1) * jour);
        a.skyTop[i] = zenith + (CIEL_COUVERT[i] * intensite - zenith) * couvert * .88;
        a.skyBottom[i] = horizon + (HORIZON_COUVERT[i] * intensite - horizon) * couvert * .78;
        a.fog[i] = h.fog[i] + (AIR[i] * intensite - h.fog[i]) * couvert * .66;
        a.sunColor[i] = h.sunColor[i] * (1 + (SOLEIL[i] - 1) * jour + OR_DIRECT[i] * or) * (1 - .52 * couvert);
        a.ambient[i] = h.ambient[i] * (1 + (OMBRE[i] - 1) * jour + BLEU_DIFFUS[i] * or) + DIFFUS[i] * intensite * couvert;
      }
    }
    // Sans météo, les palettes brutes ; le jeu et les menus donnent toujours la couverture nuageuse.
    etat.soir = 0;
    if (niveau >= 0) photographier(a, etat, niveau / 96);
    etat.revision++;
    return etat;
  }

  // Séance à l'horloge réelle : part de la demi-journée (−1 lever, 0 midi solaire, 1 coucher) au départ. La course est courte au
  // regard du jour : le soleil y garde sa place, et la carte d'ombre lointaine avec lui.
  function poserHeure(etat, part) {
    etat.soleilReel = etat.course && Number.isFinite(part) ? etat.course.reel(part) : null; etat.valeur = NaN;
    return etat;
  }
  // Soleil fixe d'une séance, quand ce n'est pas celui du décor : carte des ombres lointaines (src/jeu.js, carteOmbre).
  const soleilSeance = (etat, moment, reelle) => reelle ? etat.soleilReel : moment === 'crepuscule' ? etat.soleilSoir : null;

  B.ambiance = { poserHeure, soleilSeance, MODES, DUREE_CYCLE, PHASES, REPERES, FONDU, normaliser, creer, relayer, appliquer, appliquerReel, phaseCycle, nuitCycle };
})(globalThis.BITUME = globalThis.BITUME || {});
