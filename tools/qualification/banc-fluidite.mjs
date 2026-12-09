#!/usr/bin/env node
// Banc de régularité de BITUME : mesures PAR CIRCUIT × MÉTÉO × PALIER DE QUALITÉ × VUE.
//
//   node tools/qualification/banc-fluidite.mjs --url file:///chemin/dist/bitume.html --sortie rapport.json
//
// Ce que chaque scénario mesure, dans la page, sur le rendu principal :
// - les intervalles entre images (p50, p95, p99, pire) et les gels (intervalles au-delà de --gel ms),
//   avec leur contexte : abscisse, entrée/sortie de tunnel, bascule de fenêtre de la Route sans fin ;
// - le démarrage à froid (--froid : chauffe nulle, les premières images sont signalées « froid ») ;
// - les créations tardives par image (objets GPU créés pendant la course, lus dans BITUME.mesures) ;
// - le temps GPU quand le moteur offre un chronomètre (timestamp-query), sinon null — jamais estimé.
//
// La Route sans fin (--sans-fin) court en temps réel jusqu'à --distance mètres ou --limite secondes et
// relève les bascules de fenêtre (changement de circuit ou de sOrigine) avec les intervalles voisins :
// c'est le mode endurance du banc, à distinguer du mode « endurance-larche » de tools/banc-navigateur.mjs.
//
// Réutilise les outils existants sans dépendance : les arguments Chrome de tools/diagnostic-webgpu.mjs,
// le passage de la détection de tools/qualification/banc-detection.mjs et l'API BITUME_JEU de la page
// (reference, preparer, avancer, mesures, session, CATALOGUE). Node 22 et plus (WebSocket global).
//
// Le banc tourne sur n'importe quelle machine (Mac, PC, Xbox via navigateur) : --url peut pointer une page
// locale (file://) comme le site publié, --angle native pour le GPU matériel de la machine, --chrome pour
// le binaire. Un rendu logiciel (SwiftShader) ne qualifie AUCUNE performance matérielle : le rapport le dit.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { argumentsWebGPU } from '../diagnostic-webgpu.mjs';
import { installerPassageDetectionBanc, releverProfilBanc } from './banc-detection.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const usage = 'usage : banc-fluidite.mjs --url <page> [--circuits ids] [--meteo sec|pluie|variable] [--qualites low|medium|high] '
  + '[--vues cockpit|poursuite|…] [--duree 10] [--chauffe 2] [--graine 17017] [--depart 800] [--vitesse 44] [--saison ete] '
  + '[--tunnel oui|non] [--circuit-tunnel route-des-cimes] [--froid oui|non] [--froid-images 240] [--sans-fin oui|non] '
  + '[--distance 3500] [--limite 240] [--gel 50] [--gpu oui|non] [--serie fichier.json] [--angle swiftshader|native] '
  + '[--chrome binaire] [--taille 1390,1295] [--cpu facteur] [--attendre 20000] [--sortie rapport.json]';
if (!args.url) { console.error(usage); process.exit(2); }
const bool = (v, defaut = true) => {
  if (v === undefined) return defaut;
  if (!['oui', 'non'].includes(v)) { console.error(usage); process.exit(2); }
  return v === 'oui';
};
const liste = (v, defaut) => v ? v.split(',').map(s => s.trim()).filter(Boolean) : defaut;

const duree = Number(args.duree ?? 10), chauffe = Number(args.chauffe ?? 2);
const gel = Number(args.gel ?? 50);
if (!Number.isFinite(duree) || duree < 1 || duree > 3600) { console.error('--duree invalide'); process.exit(2); }
if (!Number.isFinite(gel) || gel < 17) { console.error('--gel invalide (au moins une image à 60 i/s : 17 ms)'); process.exit(2); }
const ralentissementCPU = Number(args.cpu ?? 1);
if (!Number.isFinite(ralentissementCPU) || ralentissementCPU < 1 || ralentissementCPU > 20) { console.error('--cpu invalide (1 à 20)'); process.exit(2); }
const taille = (args.taille || '1390,1295').split(/[x,]/).map(Number);
if (taille.length !== 2 || taille.some(n => !Number.isInteger(n) || n < 240 || n > 4096)) { console.error('--taille invalide'); process.exit(2); }
const attendre = Number(args.attendre ?? 20000);
const chrome = args.chrome || process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const angle = args.angle || 'swiftshader';
if (!['native', 'swiftshader', 'vulkan-mesa'].includes(angle)) { console.error('--angle attendu : native, swiftshader ou vulkan-mesa'); process.exit(2); }

// ---------------------------------------------------------------- la série de scénarios
// Sous rendu logiciel (SwiftShader), une image peut prendre plusieurs secondes : la simulation est alors
// avancée par BITUME_JEU.avancer pendant la mesure, pour que la course progresse et que les compteurs
// restent plausibles. Les intervalles mesurés restent ceux du rendu réel, aussi lents soient-ils.
const avancer = bool(args.avancer, angle === 'swiftshader');
const baseJeu = {
  saison: args.saison || 'ete', meteo: 'sec', moment: 'jour', graine: Number(args.graine ?? 17017),
  depart: Number(args.depart ?? 800), vitesse: Number(args.vitesse ?? 44), duree, chauffe, gel, avancer,
  gpu: bool(args.gpu), froidImages: Number(args['froid-images'] ?? 240)
};
let serie;
if (args.serie) {
  serie = JSON.parse(readFileSync(args.serie, 'utf8'));
  if (!Array.isArray(serie) || !serie.length) { console.error('--serie : tableau de scénarios vide'); process.exit(2); }
} else {
  const circuits = liste(args.circuits, ['forets-du-pacifique']);
  const meteos = liste(args.meteo, ['sec']);
  const qualites = liste(args.qualites, ['medium']);
  const vues = liste(args.vues, ['cockpit']);
  serie = [];
  for (const circuit of circuits) for (const meteo of meteos) for (const qualite of qualites) for (const vue of vues)
    serie.push({ genre: 'course', circuit, ...baseJeu, meteo, qualite, vue });
  // vitesse réduite, durée allongée et avance de simulation par petits pas pour le tunnel : la traversée
  // doit être échantillonnée par les images, même quand le rendu logiciel n'en produit que quelques-unes
  // par seconde (sinon la voiture franchit 300 m entre deux images et l'entrée manquée)
  if (bool(args.tunnel)) serie.push({ genre: 'tunnel', circuit: args['circuit-tunnel'] || 'route-des-cimes', ...baseJeu, depart: 'tunnel', vitesse: 20, pasAvance: 0.25, duree: Math.max(duree, 45) });
  if (bool(args.froid)) serie.push({ genre: 'froid', circuit: circuits[0], ...baseJeu, chauffe: 0, duree: Math.min(duree, 10) });
  if (bool(args['sans-fin'])) serie.push({ genre: 'sans-fin', distance: Number(args.distance ?? 3500), limite: Number(args.limite ?? 240), gel, avancer,
    attentePreparation: Number(args.preparation ?? 60) * 1000,
    gpu: bool(args.gpu), meteo: 'sec', qualite: qualites[0], vue: vues[0], saison: baseJeu.saison, chauffe, graine: baseJeu.graine });
}

// ---------------------------------------------------------------- mesures exécutées dans la page
// Chaque fonction ci-dessous est sérialisée (toString) et évaluée dans Chrome : elles doivent être
// auto-suffisantes, sans référence aux variables de ce module.

// Mesure d'une séance de course, de tunnel ou de démarrage à froid.
async function mesurerScenario(sc) {
  const stats = valeurs => {
    if (!valeurs || !valeurs.length) return null;
    const a = [...valeurs].sort((x, y) => x - y), q = p => +a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)].toFixed(3);
    return { n: a.length, p50: q(.5), p95: q(.95), p99: q(.99), max: q(1), plus50: a.filter(v => v > 50).length,
      plus100: a.filter(v => v > 100).length, auDela: a.filter(v => v > sc.gel).length };
  };
  const J = globalThis.BITUME_JEU, B = globalThis.BITUME, moteur = J.rendu;
  const attente = ms => new Promise(r => setTimeout(r, ms));
  const index = J.CATALOGUE.findIndex(c => c.id === sc.circuit);
  if (index < 0) throw new Error('circuit inconnu : ' + sc.circuit);
  const options = { circuit: index, saison: sc.saison, meteo: sc.meteo, moment: sc.moment, qualite: sc.qualite,
    vue: sc.vue, retro: 'oui', graine: sc.graine, depart: sc.depart, vitesse: sc.vitesse };
  J.pauseAuto = false;
  B.mesures.afficher({ gpu: false }, moteur);
  const avant = performance.now();
  let ref, motifAbsenceTunnel = null, replacerApres = null;
  // placement différé, après la chauffe : la voiture ne doit pas franchir le couvert pendant la chauffe
  const placerAvantCouvert = cours => {
    const ouvrages = (cours.c.couverts || []).length ? cours.c.couverts : (cours.c.tunnel ? [cours.c.tunnel] : []);
    if (!ouvrages.length) return null;
    const etatAvant = cours.joueur.etat, premier = ouvrages[0];
    let s = premier.debut - 60; if (s < 0) s += cours.c.longueur;
    etatAvant.s = s; etatAvant.d = etatAvant.psi = etatAvant.beta = 0; etatAvant.v = sc.vitesse; etatAvant.rapport = 3;
    cours.sAvant[cours.joueur.id] = s;
    B.physique.repositionner(cours);
    return { depart: s, couvert: { nom: premier.nom || null, debut: premier.debut, fin: premier.fin } };
  };
  try { ref = J.reference(options); }
  catch (e) {
    // le départ « tunnel » exige le tunnel historique du circuit ; sinon, séance normale puis recherche
    // des couverts (tracés à passages couverts : route-des-cimes, larche)
    motifAbsenceTunnel = String(e && e.message || e);
    if (sc.genre !== 'tunnel') throw e;
    ref = J.reference({ ...options, depart: 800 });
    const cours = J.session.course;
    if (!((cours.c.couverts || []).length || cours.c.tunnel)) {
      B.mesures.afficher(false, moteur);
      return { genre: sc.genre, circuit: sc.circuit, tunnel: { present: false, motif: motifAbsenceTunnel + ' ; aucun couvert sur ce circuit' } };
    }
  }
  if (sc.genre === 'tunnel') {
    const place = placerAvantCouvert(J.session.course);
    if (!place) {
      B.mesures.afficher(false, moteur);
      return { genre: sc.genre, circuit: sc.circuit, tunnel: { present: false, motif: 'aucun couvert sur ce circuit' } };
    }
    replacerApres = () => place;
  }
  const preparationMs = +(performance.now() - avant).toFixed(1);
  const S = J.session, co = S.course, e = co.joueur.etat, c = co.c;
  const couverts = c.tunnel ? [Object.assign({ type: 'tunnel' }, c.tunnel)] : (c.couverts || []).map(t => ({ debut: t.debut, fin: t.fin, type: t.type || 'tunnel' }));
  const dansCouvert = s => couverts.some(t => t.debut <= t.fin ? (s >= t.debut && s < t.fin) : (s >= t.debut || s < t.fin));
  await attente(sc.chauffe * 1000);
  if (replacerApres) Object.assign(ref, replacerApres());
  const interruptions = [];
  const observerVisibilite = () => { if (document.hidden) interruptions.push(performance.now()); };
  document.addEventListener('visibilitychange', observerVisibilite);
  const draw = moteur.draw, imageFin = B.mesures.imageFin;
  const instantanes = [], positions = [];
  const position = () => e.s;
  const gels = [], evenements = [];
  let gpu = null, dureeMs = 0;
  const qualiteMesure = { cache: false, interruptions: 0, session: false, horloge: 0, deviceLost: false };
  let lecture = null;
  const chronometre = sc.gpu && typeof moteur.setProfiling === 'function';
  try {
    if (chronometre) await moteur.setProfiling(true);
    const observer = PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')
      ? new PerformanceObserver(liste => { for (const x of liste.getEntries())
          if (x.duration > sc.gel) gels.push({ quoi: 'tache-longue', ms: +x.duration.toFixed(1), s: Math.round(position()) }); }) : null;
    observer?.observe({ type: 'long-animation-frame' });
    moteur.draw = function (...args) { const r = draw.apply(this, args); instantanes.push(performance.now()); positions.push(e.s); return r; };
    B.mesures.imageFin = function (t, dt) { return imageFin.call(this, t, dt); };
    const debut = performance.now(), horlogeDebut = co.horloge;
    // sous rendu logiciel, la boucle du jeu produit très peu d'images : la simulation est avancée à la main
    // (BITUME_JEU.avancer) pour que la course progresse ; les intervalles mesurés restent ceux du rendu réel
    const finMesure = debut + sc.duree * 1000;
    let dernierHorloge = co.horloge;
    while (performance.now() < finMesure) {
      await attente(500);
      if (sc.avancer && co.horloge - dernierHorloge < 0.05) J.avancer(sc.pasAvance ?? 1, true);
      dernierHorloge = co.horloge;
    }
    dureeMs = +(performance.now() - debut).toFixed(1);
    observer?.disconnect();
    lecture = B.mesures.lire(moteur);
    Object.assign(qualiteMesure, { cache: document.hidden, interruptions: interruptions.length, session: J.session === S,
      horloge: co.horloge - horlogeDebut, deviceLost: !!(moteur.stats.deviceLost || moteur.gl?.isContextLost()) });
    if (chronometre) gpu = await moteur.setProfiling(false);
  } finally {
    moteur.draw = draw; B.mesures.imageFin = imageFin;
    document.removeEventListener('visibilitychange', observerVisibilite);
    B.mesures.afficher(false, moteur);
  }
  const dt = instantanes.slice(1).map((t, i) => t - instantanes[i]);
  // surligner les gels et relever les traversées de tunnel (entrée et sortie), avec la position de chaque image ;
  // l'état « dans un couvert » de départ vient de la position de départ : si la première image est déjà
  // franchie (rendu logiciel lent), l'entrée est quand même signalée sur cette première image
  const sDepart = Number.isFinite(ref.depart) ? ref.depart : (positions[0] ?? 0);
  let dans = couverts.length > 0 && dansCouvert(sDepart), vides = 0;
  for (let i = 1; i < instantanes.length; i++) {
    const s = positions[i], maintenant = couverts.length > 0 && dansCouvert(s);
    if (maintenant !== dans) {
      if (++vides <= 12) evenements.push({ quoi: maintenant ? 'entree-couvert' : 'sortie-couvert', s: Math.round(s),
        t: +(instantanes[i] - instantanes[0]).toFixed(0), intervalle: +dt[i - 1].toFixed(1) });
      dans = maintenant;
    }
    if (dt[i - 1] > sc.gel) gels.push({ quoi: 'intervalle', ms: +dt[i - 1].toFixed(1), s: Math.round(s),
      t: +(instantanes[i] - instantanes[0]).toFixed(0), couvert: maintenant || (couverts.length > 0 && dansCouvert(positions[i - 1])) });
  }
  const seance = (lecture && lecture.seance) || {};
  return {
    genre: sc.genre, circuit: sc.circuit, circuitNom: J.CATALOGUE[index].nom, meteo: sc.meteo, saison: sc.saison,
    qualite: sc.qualite, vue: sc.vue, retro: 'oui', depart: ref.depart, vitesse: sc.vitesse, graine: sc.graine,
    etatFinal: { phase: co.phase, termine: !!co.termine, v: +e.v.toFixed(1), s: Math.round(e.s), tours: co.joueur.tours },
    tunnel: couverts.length ? { present: true, segments: couverts.map(t => ({ debut: Math.round(t.debut), fin: Math.round(t.fin), type: t.type })) } : { present: false },
    preparationMs, chauffeMs: sc.chauffe * 1000, dureeMs, intervalles: stats(dt), nbGels: gels.length, gels: gels.slice(0, 60),
    evenementsCouvert: evenements,
    froid: sc.chauffe === 0 ? stats(dt.slice(0, sc.froidImages || 240)) : null,
    creations: !lecture || lecture.creationsSeance === null || !seance.images ? null
      : { seance: lecture.creationsSeance, images: seance.images, parImage: +(lecture.creationsSeance / seance.images).toFixed(3) },
    gpuPrincipal: stats((gpu && gpu.samples) || []), requetesGpuPerdues: (gpu && gpu.dropped) ?? null,
    version: document.querySelector('.version-jeu')?.textContent || null,
    ecran: J.ecran,
    profil: J.profil ? JSON.parse(JSON.stringify(J.profil)) : null,
    qualifiable: !qualiteMesure.cache && !qualiteMesure.interruptions && qualiteMesure.session
      && qualiteMesure.horloge > 0.5 && dt.length >= 3 && !qualiteMesure.deviceLost,
    motifNonQualifiable: qualiteMesure.cache ? 'onglet caché' : qualiteMesure.interruptions ? 'onglet masqué pendant la mesure'
      : !qualiteMesure.session ? 'séance changée' : qualiteMesure.horloge <= 0.5 ? 'simulation arrêtée'
      : dt.length < 3 ? 'trop peu d\'images' : qualiteMesure.deviceLost ? 'contexte graphique perdu' : null,
    fenetre: [innerWidth, innerHeight, devicePixelRatio],
    positions: positions.map(s => Math.round(s)),
    bruts: dt.map(ms => +ms.toFixed(3))
  };
}

// Route sans fin en temps réel : intervalles, gels, et bascules de fenêtre (changement de circuit ou de
// sOrigine) avec les intervalles des 1,5 seconde qui suivent. Mode endurance du banc de régularité.
async function mesurerRouteSansFin(sc) {
  const stats = valeurs => {
    if (!valeurs || !valeurs.length) return null;
    const a = [...valeurs].sort((x, y) => x - y), q = p => +a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)].toFixed(3);
    return { n: a.length, p50: q(.5), p95: q(.95), p99: q(.99), max: q(1), plus50: a.filter(v => v > 50).length,
      plus100: a.filter(v => v > 100).length, auDela: a.filter(v => v > sc.gel).length };
  };
  const J = globalThis.BITUME_JEU, B = globalThis.BITUME, moteur = J.rendu;
  const attente = ms => new Promise(r => setTimeout(r, ms));
  J.pauseAuto = false;
  J.reglages.qualite = sc.qualite; J.reglages.vue = sc.vue; J.reglages.retro = 'oui';
  B.mesures.afficher({ gpu: false }, moteur);
  await J.preparer({ type: 'sans-fin', conditions: { saison: sc.saison, meteo: sc.meteo, moment: 'jour' } });
  const S = J.session, co = S.course;
  J.pilotageAuto = true;
  const echeancePreparation = performance.now() + (sc.attentePreparation ?? 60000);
  while (co.phase !== 'course' && performance.now() < echeancePreparation) await attente(100);
  if (co.phase !== 'course') throw new Error('la Route sans fin n\'a pas démarré dans le délai de préparation');
  const instantanes = [], bascules = [], gels = [];
  let origine = co.c.sansFinFenetre?.sOrigine ?? null, circuit = S.c, dureeMs = 0, lecture = null, s0 = 0;
  const sAbs = () => co.joueur.sansFin ? co.joueur.sansFin.sMax : co.joueur.etat.s;
  try {
    const debut = performance.now();
    // la distance mesurée est parcourue depuis le départ, pas l'abscisse absolue (qui commence au départ de la séance)
    s0 = sAbs();
    let horlogeVue = co.horloge, dernierAvance = 0;
    await new Promise(fin => {
      let prec = 0;
      const image = t => {
        instantanes.push(t);
        const s = sAbs();
        if (sc.avancer && t - dernierAvance > 1500) {
          if (co.horloge - horlogeVue < 0.05) J.avancer(1, true);
          horlogeVue = co.horloge; dernierAvance = t;
        }
        const nouvelleOrigine = co.c.sansFinFenetre?.sOrigine ?? null;
        if (S.c !== circuit || nouvelleOrigine !== origine) {
          bascules.push({ quoi: S.c !== circuit ? 'changement-de-circuit' : 'bascule-de-fenetre',
            s: Math.round(s - s0), t: +(t - debut).toFixed(0), origine: nouvelleOrigine });
          circuit = S.c; origine = nouvelleOrigine;
        }
        if (prec && t - prec > sc.gel) gels.push({ ms: +(t - prec).toFixed(1), s: Math.round(s - s0), t: +(t - debut).toFixed(0) });
        prec = t;
        if (s - s0 >= sc.distance || t - debut > sc.limite * 1000 || J.session !== S || co.joueur.sansFin?.elimine) fin();
        else requestAnimationFrame(image);
      };
      requestAnimationFrame(image);
    });
    dureeMs = +(performance.now() - debut).toFixed(1);
    lecture = B.mesures.lire(moteur);
  } finally { J.pilotageAuto = false; B.mesures.afficher(false, moteur); }
  const dt = instantanes.slice(1).map((t, i) => t - instantanes[i]);
  // les intervalles des 200 ms avant et des 1,5 s après chaque bascule : le gel d'un raccord se lit ici
  for (const b of bascules) {
    const voisins = [];
    for (let i = 0; i < dt.length; i++) {
      const t = instantanes[i + 1] - instantanes[0];
      if (t >= b.t - 200 && t <= b.t + 1500) voisins.push(dt[i]);
    }
    b.voisins = stats(voins);
  }
  const seance = (lecture && lecture.seance) || {};
  return {
    genre: 'sans-fin', distance: Math.round(sAbs() - s0), departAbsolu: Math.round(s0), limite: sc.limite, meteo: sc.meteo, saison: sc.saison,
    qualite: sc.qualite, vue: sc.vue, dureeMs, intervalles: stats(dt), nbGels: gels.length, gels: gels.slice(0, 60),
    bascules, elimine: !!co.joueur.sansFin?.elimine, ouvrier: !!S.fluxSansFin?.worker,
    flux: S.fluxSansFin && S.fluxSansFin.stats ? JSON.parse(JSON.stringify(S.fluxSansFin.stats)) : null,
    creations: !lecture || lecture.creationsSeance === null || !seance.images ? null
      : { seance: lecture.creationsSeance, images: seance.images, parImage: +(lecture.creationsSeance / seance.images).toFixed(3) },
    version: document.querySelector('.version-jeu')?.textContent || null,
    profil: J.profil ? JSON.parse(JSON.stringify(J.profil)) : null,
    qualifiable: J.session === S && dt.length >= 3 && !co.joueur.sansFin?.elimine && sAbs() - s0 > 50,
    bruts: dt.map(ms => +ms.toFixed(3))
  };
}

// ---------------------------------------------------------------- pilote Chrome (CDP), comme tools/banc-navigateur.mjs
async function lirePort() {
  const f = path.join(profil, 'DevToolsActivePort');
  for (let i = 0; i < 200; i++) {
    if (lancementErreur) throw lancementErreur;
    try { const l = readFileSync(f, 'utf8').split('\n'); if (l[0] && l[1]) return l[0]; } catch { /* pas encore écrit */ }
    await dormir(50);
  }
  throw new Error('port DevTools introuvable\n' + stderr.slice(-800));
}

const profil = mkdtempSync(path.join(tmpdir(), 'bitume-fluidite-'));
// Sous 20 % de batterie Chrome bride l'affichage à 30 i/s : coupé dans ce profil jetable.
writeFileSync(path.join(profil, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
const requetes = new Map(); let suivant = 1; let ws = null;
const erreursConsole = [];
function envoyer(methode, params = {}, delai) {
  return new Promise((resoudre, rejeter) => {
    const id = suivant++;
    const minuteur = setTimeout(() => { requetes.delete(id); rejeter(new Error('DevTools expiré : ' + methode)); }, delai || Math.max(attendre, 30000));
    requetes.set(id, { resoudre, rejeter, minuteur });
    ws.send(JSON.stringify({ id, method: methode, params }));
  });
}
async function evaluer(expression, delai) {
  const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, allowUnsafeEvalBlocklist: true }, delai);
  if (r.exceptionDetails) throw new Error('page : ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result?.value;
}
async function attendreJusqua(teste, delai, etiquette) {
  const echeance = Date.now() + delai;
  while (!await teste()) {
    if (Date.now() > echeance) throw new Error('expiré : ' + etiquette);
    await new Promise(r => setTimeout(r, 150));
  }
}
const dormir = ms => new Promise(r => setTimeout(r, ms));

const chromeArgs = ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox',
  '--remote-debugging-port=0', '--user-data-dir=' + profil, '--window-size=' + taille.join(','), '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', ...argumentsWebGPU(angle), 'about:blank'];
// groupe détaché : le navigateur lance des enfants qu'un kill du père laisserait tourner ; la fin tue le groupe,
// jamais Chrome par motif de commande (pkill -f tuerait ce shell).
const processus = spawn(chrome, chromeArgs, { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
let stderr = '', lancementErreur = null;
processus.stderr.on('data', d => { stderr += d.toString(); });
processus.on('error', e => { lancementErreur = e; });

const rapport = {
  horodatage: new Date().toISOString(), url: args.url,
  machine: { plateforme: process.platform, architecture: process.arch, noeud: process.version, hote: hostname() },
  parametres: { angle, taille, gel, ralentissementCPU, duree, chauffe, scenarios: serie.length },
  environnement: {}, jeu: null, scenarios: [], limites: [], erreurs: []
};
let code = 0;
try {
  if (args.url.startsWith('file:')) {
    const html = readFileSync(fileURLToPath(args.url));
    rapport.build = { sha256: createHash('sha256').update(html).digest('hex'), octets: html.length };
  }
  let port = null;
  let cibleTrouvee = false;
  await attendreJusqua(async () => {
    if (lancementErreur) throw new Error('Chrome non lancé : ' + (lancementErreur.code || 'erreur de lancement'));
    if (!port) port = await lirePort();
    const liste = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(3000) })).json();
    cibleTrouvee = Array.isArray(liste) && liste.some(t => t.type === 'page' && typeof t.webSocketDebuggerUrl === 'string');
    return cibleTrouvee;
  }, Math.min(attendre, 15000), 'première cible de page');
  // aucun titre ni identifiant de session dans le rapport : seulement la preuve que la cible existe
  const cibles = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const cible = cibles.find(t => t.type === 'page' && typeof t.webSocketDebuggerUrl === 'string');
  ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((resoudre, rejeter) => { ws.onopen = resoudre; ws.onerror = () => rejeter(new Error('connexion DevTools refusée')); });
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && requetes.has(m.id)) { const q = requetes.get(m.id); requetes.delete(m.id); clearTimeout(q.minuteur);
      m.error ? q.rejeter(new Error(m.error.message)) : q.resoudre(m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
      erreursConsole.push(String((m.params.args || []).map(a => a.value ?? a.description ?? a.type).join(' ')).slice(0, 400));
    if (m.method === 'Runtime.exceptionThrown')
      erreursConsole.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 600));
  };
  await envoyer('Runtime.enable'); await envoyer('Page.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', { width: taille[0], height: taille[1], deviceScaleFactor: 1, mobile: false });
  if (ralentissementCPU !== 1) await envoyer('Emulation.setCPUThrottlingRate', { rate: ralentissementCPU });
  await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: '(' + installerPassageDetectionBanc.toString() + ')();' });
  // ouvrir la page et attendre l'écran titre, en passant la détection graphique comme tools/banc-navigateur.mjs
  async function allerAuTitre() {
    await envoyer('Page.navigate', { url: args.url });
    await attendreJusqua(() => evaluer('!!(window.BITUME && window.BITUME_JEU && window.BITUME_JEU.rendu)'), attendre, 'le jeu ne démarre pas');
    await attendreJusqua(() => evaluer(`(() => { const a = document.getElementById('autodetection');
      if (a && !a.hidden) { if (globalThis.__BITUME_BANC_DETECTION__) globalThis.__BITUME_BANC_DETECTION__.passer('repli');
        else document.getElementById('detection-annuler')?.click(); return false; }
      return window.BITUME_JEU.ecran === 'titre'; })()`), Math.max(attendre, 60000), 'écran titre jamais atteint');
    await evaluer(`globalThis.__BITUME_BANC_DETECTION__?.arreter('titre'); true`);
  }
  await allerAuTitre();
  rapport.jeu = { version: await evaluer(`document.querySelector('.version-jeu')?.textContent || null`),
    profilAuTitre: await evaluer('(' + releverProfilBanc.toString() + ')()') };
  rapport.environnement = await evaluer(`(() => { const r = BITUME_JEU.rendu;
    const info = r.gpu?.adapter?.info, canvas = r.gl?.canvas || r.gpu?.context?.canvas;
    return { navigateur: navigator.userAgent, backend: r.stats.backend,
      gpu: [info?.vendor, info?.architecture, info?.device, info?.description].filter(Boolean).join(' ') || null,
      logiciel: /swiftshader|llvmpipe|software/i.test(String(info?.description || '')) || r.gpu?.adapter?.isFallbackAdapter === true,
      chronometrageGpu: r.stats.gpuTimingAvailable === true || !!r.gl?.getExtension('EXT_disjoint_timer_query_webgl2'),
      resolution: canvas ? [canvas.width, canvas.height] : null, fenetre: [innerWidth, innerHeight, devicePixelRatio],
      visible: !document.hidden }; })()`);
  if (rapport.environnement.logiciel)
    rapport.limites.push('Rendu logiciel (SwiftShader) : ce banc valide l\'outil, il ne mesure AUCUNE performance matérielle. Les intervalles reflètent la rasterisation logicielle de cette machine, pas un GPU réel.');
  rapport.limites.push('Un banc non mesuré sur le matériel de David (Mac, PC, Xbox) ne prouve rien : ces chiffres sont ceux de la machine qui a lancé le banc.');

  for (const sc of serie) {
    const budget = ((sc.duree ?? 10) + (sc.chauffe ?? 2) + (sc.limite ?? 0) + (sc.attentePreparation ?? 0) / 1000 + 90) * 1000;
    const fonction = sc.genre === 'sans-fin' ? mesurerRouteSansFin : mesurerScenario;
    const depart = Date.now();
    // un scénario peut laisser le jeu à l'écran « erreur » (contexte graphique interrompu sous rendu
    // logiciel, par exemple) : le texte est consigné, la page rechargée, la série continue
    try {
      const ecran = await evaluer('window.BITUME_JEU?.ecran || null');
      if (ecran === 'erreur') {
        const texte = await evaluer(`(() => { const e = document.getElementById('erreur');
          return e && !e.hidden ? (e.querySelector('h2')?.textContent + ' — ' + e.querySelector('p')?.textContent) : null; })()`);
        rapport.recuperations = (rapport.recuperations || []);
        rapport.recuperations.push({ avant: sc.genre + ' ' + (sc.circuit || 'route-sans-fin'), erreurPage: texte });
        console.error(`écran « erreur » avant ${sc.genre} : ${texte} ; rechargement de la page`);
        await allerAuTitre();
      }
    } catch { /* si la page ne répond plus, le scénario signalera l'échec */ }
    try {
      const resultat = await evaluer('(' + fonction.toString() + ')(' + JSON.stringify(sc) + ')', budget);
      rapport.scenarios.push(resultat);
      console.error(`scénario ${rapport.scenarios.length}/${serie.length} : ${sc.genre} ${sc.circuit || 'route-sans-fin'} ${sc.meteo || ''} ${sc.qualite || ''} ${sc.vue || ''} en ${((Date.now() - depart) / 1000).toFixed(0)} s`);
    } catch (e) {
      rapport.scenarios.push({ genre: sc.genre, circuit: sc.circuit || 'route-sans-fin', erreur: String(e && e.message || e) });
      console.error(`scénario échoué : ${sc.genre} ${sc.circuit || 'route-sans-fin'} : ${e && e.message || e}`);
      code = 1;
    }
    if (args.sortie) writeFileSync(args.sortie, JSON.stringify(rapport, null, 2));
  }
  rapport.erreurs = erreursConsole;
  if (rapport.erreurs.length) code = 1;
} catch (e) {
  rapport.fatal = String(e && e.message || e);
  code = 1;
} finally {
  for (const q of requetes.values()) clearTimeout(q.minuteur);
  requetes.clear();
  if (args.sortie) writeFileSync(args.sortie, JSON.stringify(rapport, null, 2));
  console.log(JSON.stringify(rapport, null, 2));
  try { ws && ws.close(); } catch { /* déjà fermé */ }
  try { processus.kill('SIGKILL'); } catch { /* déjà mort */ }
  try { process.kill(-processus.pid, 'SIGKILL'); } catch { /* groupe déjà mort */ }
  rmSync(profil, { recursive: true, force: true });
}
process.exit(code);