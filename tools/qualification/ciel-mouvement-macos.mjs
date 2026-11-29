#!/usr/bin/env node
// Deux observations courtes du vrai canvas. Aucun rAF, timer, shader ou moteur remplacé.
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { environnementWebGPU } from '../diagnostic-webgpu.mjs';
import { argumentsPresentationWebGPU } from './webgpu-presentation.mjs';
import { attendrePageChrome, comparerObservationsCiel, observationCiel } from './ciel-captures.mjs';
import { installerPassageDetectionBanc, releverDetectionBanc } from './banc-detection.mjs';
import { adaptateurMateriel, detectionPassee, TAILLE_CIEL_CIBLE } from './ciel-cible-macos.mjs';

export const SCENES_CIEL_MOUVEMENT = Object.freeze({
  ovale: Object.freeze({ circuit: 8, depart: 620, vue: 'arceau', moment: 'jour', heureInitiale: 6 }),
  cycle: Object.freeze({ circuit: 8, depart: 620, vue: 'arceau', moment: 'cycle', heureInitiale: 123 }),
});
export const DUREE_CIEL_MOUVEMENT = 12;
export const PREPARATION_CIEL_MOUVEMENT = 8;

export function optionsCielMouvement(argv) {
  const v = {}, connus = new Set(['avant', 'apres', 'avant-commit', 'avant-sha256', 'apres-sha256', 'sortie', 'scene', 'chrome', 'taille']);
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !connus.has(k) || v[k] !== undefined || !argv[i + 1]) throw Error('Option inconnue ou incomplète : ' + argv[i]);
    v[k] = argv[i + 1];
  }
  for (const k of ['avant', 'apres', 'avant-commit', 'avant-sha256', 'apres-sha256', 'sortie', 'scene']) if (!v[k]) throw Error('--' + k + ' requis');
  if (!Object.hasOwn(SCENES_CIEL_MOUVEMENT, v.scene)) throw Error('Scène ovale ou cycle attendue');
  if (!/^[a-f0-9]{40}$/.test(v['avant-commit'])) throw Error('Commit avant complet requis');
  for (const k of ['avant-sha256', 'apres-sha256']) if (!/^[a-f0-9]{64}$/.test(v[k])) throw Error('SHA-256 complet requis : ' + k);
  const taille = v.taille ? v.taille.split(/[x,]/).map(Number) : [...TAILLE_CIEL_CIBLE];
  if (taille.length !== 2 || taille.some(n => !Number.isInteger(n) || n < 240 || n > 4096))
    throw Error('--taille attend largeur,hauteur (240..4096 pixels)');
  return { avant: path.resolve(v.avant), apres: path.resolve(v.apres), avantCommit: v['avant-commit'],
    sha256Avant: v['avant-sha256'], sha256Apres: v['apres-sha256'], sortie: path.resolve(v.sortie),
    scene: v.scene, spec: SCENES_CIEL_MOUVEMENT[v.scene], taille, attendre: 180000,
    chrome: v.chrome || process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' };
}

// Mémoriser les fonctions avant la navigation, sans les remplacer. Une horloge
// commandée injectée ailleurs ne peut pas être reçue comme une observation native.
export function memoriserHorlogeNativeCiel() {
  const natif = f => /\[native code\]/.test(Function.prototype.toString.call(f));
  globalThis.__CIEL_HORLOGE_NATIVE = {
    raf: requestAnimationFrame, annuler: cancelAnimationFrame, minuterie: setTimeout,
    maintenant: performance.now, date: Date.now,
    native: [requestAnimationFrame, cancelAnimationFrame, setTimeout, performance.now, Date.now].every(natif),
  };
}

export function horlogeNativeCielIntacte() {
  const h = globalThis.__CIEL_HORLOGE_NATIVE;
  return !!(h?.native && h.raf === requestAnimationFrame && h.annuler === cancelAnimationFrame &&
    h.minuterie === setTimeout && h.maintenant === performance.now && h.date === Date.now &&
    !globalThis.__BITUME_CAPTURE);
}

// Observer la préparation sans faire avancer le jeu à la place du navigateur.
// Ces huit secondes concernent le film ; la chauffe du banc reste indépendante.
export async function preparerCanvasCiel(duree, observer, horlogeIntacte) {
  const J = BITUME_JEU, S = J.session, debutAttente = performance.now();
  if (!horlogeIntacte()) throw Error('Horloge remplacée avant la préparation');
  // reference() crée la séance avant son premier rendu. Ne pas demander une
  // observation tant que la caméra et le temps de cette séance n’existent pas.
  const limiteAttentePremiereObservationMs = 30000;
  await new Promise((resolve, reject) => {
    let raf, minuterie;
    const nettoyer = () => { cancelAnimationFrame(raf); clearTimeout(minuterie); };
    const echouer = e => { nettoyer(); reject(e); };
    const tour = () => {
      try {
        if (!horlogeIntacte()) throw Error('Horloge remplacée pendant l’attente du premier rendu');
        if (J.session !== S || J.ecran !== 'course') throw Error('Séance interrompue avant la préparation');
        if (performance.now() - debutAttente > limiteAttentePremiereObservationMs) throw Error('Premier état rendu indisponible après 30 s');
        const c = S.camera, triangles = J.rendu?.stats?.triangles;
        const pret = c?.pos?.length === 3 && Array.from(c.pos).every(Number.isFinite) &&
          [c.yaw, c.pitch, c.fov, S.tRendu, triangles].every(Number.isFinite) &&
          (c.roll === undefined || Number.isFinite(c.roll)) && triangles > 0 && typeof S.vue === 'string';
        if (pret) { nettoyer(); resolve(); }
        else raf = requestAnimationFrame(tour);
      } catch (e) { echouer(e); }
    };
    minuterie = setTimeout(() => echouer(Error('Premier état rendu indisponible après 30 s')), limiteAttentePremiereObservationMs);
    raf = requestAnimationFrame(tour);
  });
  const attentePremiereObservationMs = performance.now() - debutAttente;
  const t0 = performance.now(), epoch0 = Date.now();
  const observations = [], visibilite = [];
  let raf, dernierReleve = t0;
  const relever = () => {
    if (!horlogeIntacte()) throw Error('Horloge remplacée pendant la préparation');
    if (J.session !== S || J.ecran !== 'course') throw Error('Séance interrompue pendant la préparation');
    return { tempsReelMs: performance.now() - t0, ...observer() };
  };
  const changement = () => visibilite.push({ t: performance.now() - t0, etat: document.visibilityState });
  observations.push(relever());
  document.addEventListener('visibilitychange', changement);
  return await new Promise((resolve, reject) => {
    const nettoyer = () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', changement); };
    const tour = () => {
      try {
        const maintenant = performance.now(), termine = maintenant - t0 >= duree * 1000;
        if (termine || maintenant - dernierReleve >= 250) { observations.push(relever()); dernierReleve = maintenant; }
        if (!termine) { raf = requestAnimationFrame(tour); return; }
        const intervalles = observations.slice(1).map((x, i) => x.tempsReelMs - observations[i].tempsReelMs);
        const profil = JSON.stringify([observations[0].profilComplet, observations[0].gpuModeste]);
        const resultat = { dureeDemandee: duree, dureeReelleMs: performance.now() - t0,
          attentePremiereObservationMs, limiteAttentePremiereObservationMs,
          debutEpochMs: epoch0, finEpochMs: Date.now(), heureDebut: observations[0].horloge, heureFin: observations.at(-1).horloge,
          horlogeNative: horlogeIntacte(), observations, visibilite,
          stabiliteObservee: { profilConstant: observations.every(x => JSON.stringify([x.profilComplet, x.gpuModeste]) === profil),
            intervalleRelevesMaxMs: Math.max(...intervalles),
            lacunesRelevesAuDelaDe1s: intervalles.flatMap((dt, i) => dt > 1000 ? [{ debutMs: observations[i].tempsReelMs, finMs: observations[i + 1].tempsReelMs, dureeMs: dt }] : []) },
          limite: 'Préparation native de huit secondes après disponibilité du premier état observable. Le délai préalable n’est pas un horodatage de présentation du premier pixel. Les intervalles des relevés documentent la préparation ; ils ne mesurent pas les FPS du jeu.' };
        nettoyer(); resolve(resultat);
      } catch (e) { nettoyer(); reject(e); }
    };
    raf = requestAnimationFrame(tour);
  });
}

// Sérialisée dans la page. Le film est créé par captureStream sur la vraie toile
// WebGPU ; les fonctions du jeu, le rAF et les horloges demeurent ceux du navigateur.
export async function enregistrerCanvasCiel(duree, observer, horlogeIntacte) {
  if (!horlogeIntacte()) throw Error('Horloge native absente ou remplacée');
  const J = BITUME_JEU, S = J.session, toile = document.getElementById('scene');
  if (document.visibilityState !== 'visible' || !toile?.captureStream || !globalThis.MediaRecorder) throw Error('Page visible et captureStream/MediaRecorder requis');
  const encodagesDisponibles = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'].filter(t => MediaRecorder.isTypeSupported(t));
  const mime = encodagesDisponibles[0];
  if (!mime) throw Error('Aucun encodeur WebM disponible');
  const flux = toile.captureStream(30), piste = flux.getVideoTracks()[0];
  if (!piste || piste.readyState !== 'live') throw Error('Piste du vrai canvas absente');
  const encodeur = new MediaRecorder(flux, { mimeType: mime, videoBitsPerSecond: 20000000 });
  const morceaux = [], observations = [], visibilite = [], erreurs = [], livraisonsBlocs = [];
  let raf, minuterie, octets = 0, dernierReleve = -Infinity, fini = false;
  let appelStartReelMs = null, evenementStartReelMs = null;
  const t0 = performance.now(), epoch0 = Date.now();
  const changement = () => visibilite.push({ t: performance.now() - t0, etat: document.visibilityState });
  const relever = () => {
    if (!horlogeIntacte()) throw Error('Horloge remplacée pendant le film');
    if (J.session !== S || J.ecran !== 'course') throw Error('Séance interrompue pendant le film');
    return { tempsReelMs: performance.now() - t0, ...observer() };
  };
  observations.push(relever());
  document.addEventListener('visibilitychange', changement);
  return await new Promise((resolve, reject) => {
    const nettoyer = () => {
      fini = true; cancelAnimationFrame(raf); clearTimeout(minuterie);
      document.removeEventListener('visibilitychange', changement);
      for (const p of flux.getTracks()) p.stop();
    };
    const arreterErreur = e => {
      erreurs.push(e.message || String(e));
      if (encodeur.state !== 'inactive') encodeur.stop();
      else { nettoyer(); reject(e); }
    };
    encodeur.onstart = () => { evenementStartReelMs = performance.now() - t0; };
    encodeur.ondataavailable = e => {
      if (e.data.size) {
        livraisonsBlocs.push({ tempsReelMs: performance.now() - t0, timecodeMs: Number.isFinite(e.timecode) ? e.timecode : null, octets: e.data.size });
        morceaux.push(e.data); octets += e.data.size;
      }
      if (octets > 100 * 1024 * 1024) arreterErreur(Error('Film au-delà du budget de 100 Mio'));
    };
    encodeur.onerror = e => arreterErreur(e.error || Error('Encodeur vidéo en erreur'));
    encodeur.onstop = () => {
      try {
        observations.push(relever());
        const t1 = performance.now();
        globalThis.__CIEL_VIDEO_NATIVE = new Blob(morceaux, { type: encodeur.mimeType });
        const resultat = { methode: 'HTMLCanvasElement.captureStream + MediaRecorder',
          mime: encodeur.mimeType, encodagesDisponibles, debitDemande: 20000000, echantillonnageDemande: 30,
          piste: piste.getSettings(), octets: globalThis.__CIEL_VIDEO_NATIVE.size,
          dureeDemandee: duree, dureeReelleMs: t1 - t0, debutEpochMs: epoch0, finEpochMs: Date.now(),
          horlogeNative: horlogeIntacte(), visibilite, observations, erreurs,
          encodeur: { appelStartReelMs, evenementStartReelMs, premiereLivraisonBloc: livraisonsBlocs[0] || null, livraisonsBlocs,
            limite: 'dataavailable horodate la livraison d’un bloc au script, pas l’instant de son premier pixel ni celui du premier paquet encodé.' },
          limite: 'Observation après huit secondes de préparation native. 30 est le maximum demandé à captureStream, pas les FPS du jeu. Lecture GPU et encodage ont un coût ; les PTS du fichier décrivent seulement les images enregistrées.' };
        nettoyer(); resolve(resultat);
      } catch (e) { nettoyer(); reject(e); }
    };
    const tour = t => {
      if (fini) return;
      try {
        if (t - dernierReleve >= 250) { observations.push(relever()); dernierReleve = t; }
        raf = requestAnimationFrame(tour);
      } catch (e) { arreterErreur(e); }
    };
    try {
      appelStartReelMs = performance.now() - t0;
      encodeur.start(1000);
      raf = requestAnimationFrame(tour);
      minuterie = setTimeout(() => { if (encodeur.state !== 'inactive') encodeur.stop(); }, duree * 1000);
    } catch (e) { nettoyer(); reject(e); }
  });
}

export function verifierMouvementCiel(r, o) {
  const erreurs = [], variantes = ['avant', 'apres'];
  for (const v of variantes) {
    const d = r.variantes?.[v], film = d?.film, obs = film?.observations || [], preparation = d?.stabilisation;
    if (!d) { erreurs.push(v + ' : variante absente'); continue; }
    if (d.fatal || d.erreurs?.length || film?.erreurs?.length) erreurs.push(v + ' : erreur enregistrée');
    if (d.sha256 !== (v === 'avant' ? o.sha256Avant : o.sha256Apres)) erreurs.push(v + ' : mauvais HTML');
    if (!adaptateurMateriel(d.environnement)) erreurs.push(v + ' : GPU logiciel ou inconnu');
    if (!detectionPassee(d.detection)) erreurs.push(v + ' : détection non passée');
    if (film?.horlogeNative !== true || film?.methode !== 'HTMLCanvasElement.captureStream + MediaRecorder') erreurs.push(v + ' : enregistrement natif absent');
    if (!(film?.dureeReelleMs >= DUREE_CIEL_MOUVEMENT * 1000) || film?.dureeDemandee !== DUREE_CIEL_MOUVEMENT) erreurs.push(v + ' : durée réelle insuffisante');
    if (!(preparation?.dureeReelleMs >= PREPARATION_CIEL_MOUVEMENT * 1000) || preparation?.dureeDemandee !== PREPARATION_CIEL_MOUVEMENT ||
        preparation?.horlogeNative !== true || !(preparation?.observations?.length >= 2) ||
        !Number.isFinite(preparation?.attentePremiereObservationMs) || preparation.attentePremiereObservationMs < 0 ||
        preparation.attentePremiereObservationMs > 30000) erreurs.push(v + ' : préparation native insuffisante ou non consignée');
    if (!Array.isArray(preparation?.visibilite) || preparation.visibilite.some(e => e.etat !== 'visible')) erreurs.push(v + ' : page masquée pendant la préparation');
    if (!Array.isArray(film?.visibilite) || film.visibilite.some(e => e.etat !== 'visible')) erreurs.push(v + ' : page masquée');
    if (film?.echantillonnageDemande !== 30 || film?.debitDemande !== 20000000 || !Array.isArray(film?.encodagesDisponibles) ||
        film.encodagesDisponibles[0] !== film.mime ||
        (film.encodagesDisponibles.includes('video/webm;codecs=vp8') && film.mime !== 'video/webm;codecs=vp8')) erreurs.push(v + ' : protocole vidéo inattendu');
    const livraison = film?.encodeur?.premiereLivraisonBloc;
    if (!Number.isFinite(film?.encodeur?.appelStartReelMs) || !Number.isFinite(livraison?.tempsReelMs) ||
        livraison.tempsReelMs < film.encodeur.appelStartReelMs || livraison.tempsReelMs > film.dureeReelleMs || !(livraison.octets > 0) ||
        !isDeepStrictEqual(livraison, film.encodeur.livraisonsBlocs?.[0])) erreurs.push(v + ' : livraison du premier bloc non consignée');
    if (obs.length < 2) { erreurs.push(v + ' : observations absentes'); continue; }
    const a = obs[0], b = obs.at(-1);
    if (!(b.horloge > a.horloge) || !(b.tempsRendu > a.tempsRendu) || Math.abs(b.joueur?.s - a.joueur?.s) < 1) erreurs.push(v + ' : progression réelle absente');
    if (o.scene === 'cycle' && !(a.horloge < 134 && b.horloge >= 134)) erreurs.push(v + ' : horizon du coucher à 134 s non traversé');
    const tousReleves = [...(preparation?.observations || []), ...obs];
    for (let i = 0; i < tousReleves.length; i++) {
      const x = tousReleves[i];
      if (x.ecran !== 'course' || x.visibilitePage !== 'visible' || x.circuit !== 'ovale-des-forges' || x.vue !== o.spec.vue || x.vehicule !== 'monoplace') erreurs.push(v + ' : mauvaise scène au relevé ' + i);
      if (x.reference?.moment !== o.spec.moment || x.reference?.depart !== o.spec.depart || x.reference?.graine !== 31 || x.reference?.qualite !== 'high') erreurs.push(v + ' : référence inattendue');
      if (x.rendu?.deviceLost || x.rendu?.erreurs?.length || !(x.rendu?.triangles > 0)) erreurs.push(v + ' : rendu invalide');
      if (x.profilComplet?.effets?.ombres !== true || x.profilComplet?.qualite !== 'high') erreurs.push(v + ' : ombres ou qualité attendue absentes');
      if (!isDeepStrictEqual(x.tailleToile, o.taille)) erreurs.push(v + ' : définition du canvas inattendue');
      if (comparerObservationsCiel(x, x).ecarts.length) erreurs.push(v + ' : observation incomplète');
      if (!isDeepStrictEqual(x.profilComplet, a.profilComplet) || x.gpuModeste !== a.gpuModeste) erreurs.push(v + ' : profil modifié pendant la préparation ou le film');
    }
    if (!d.receptionVideo?.recevable || !(d.receptionVideo?.pixelsToutesImages?.imagesDecodees >= 120) ||
        !(d.receptionVideo?.pixelsToutesImages?.regionsDistinctes >= 120) || d.receptionVideo.pixelsToutesImages.imagesNoires !== 0 ||
        !Number.isFinite(d.receptionVideo?.echantillonnageFichier?.intervalleMaxMs) || d.receptionVideo.echantillonnageFichier.intervalleMaxMs > 1000)
      erreurs.push(v + ' : fichier vidéo non recevable');
    if (!/^[a-f0-9]{64}$/.test(d.video?.sha256 || '') || d.receptionVideo?.sha256 !== d.video.sha256 ||
        !(d.video?.octets > 0) || d.receptionVideo?.octets !== d.video.octets) erreurs.push(v + ' : réception non liée au WebM transféré');
  }
  const a = r.variantes?.avant, b = r.variantes?.apres;
  if (a && b) {
    const oa = a.film?.observations?.[0], ob = b.film?.observations?.[0];
    if (!oa || !ob || !isDeepStrictEqual(oa.profilComplet, ob.profilComplet) || oa.gpuModeste !== ob.gpuModeste) erreurs.push('Profils avant/après différents ou absents');
    if (!a.referenceInitiale || !isDeepStrictEqual(a.referenceInitiale, b.referenceInitiale)) erreurs.push('Références initiales différentes ou absentes');
    if (!a.environnement?.gpu || a.environnement.gpu !== b.environnement?.gpu || !a.environnement.navigateur || a.environnement.navigateur !== b.environnement?.navigateur) erreurs.push('GPU ou navigateur avant/après différent');
    if (!a.film?.mime || a.film.mime !== b.film?.mime) erreurs.push('Encodage différent ou absent');
  }
  return { recevable: erreurs.length === 0, conditionsComparables: erreurs.length === 0, imagesSynchronisees: false,
    erreurs: [...new Set(erreurs)], inspectionVisuelle: 'À effectuer sur les films pour qualifier les ombres en mouvement.',
    limite: 'Deux trajectoires réellement avancées : aucun appariement image par image ni FPS déduit des films. Les seuils et résultats du banc précédent demeurent distincts.' };
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const sha = b => createHash('sha256').update(b).digest('hex');
async function attendre(teste, delai, nom) {
  const fin = Date.now() + delai;
  while (!await teste()) { if (Date.now() >= fin) throw Error('Délai expiré : ' + nom); await pause(50); }
}

async function filmerVariante(o, variante) {
  const dossier = path.join(o.sortie, variante); mkdirSync(dossier, { recursive: true });
  const page = o[variante], d = { sha256: sha(readFileSync(page)), erreurs: [], avertissements: [] };
  if (d.sha256 !== (variante === 'avant' ? o.sha256Avant : o.sha256Apres)) throw Error('Mauvais HTML : ' + variante);
  const profil = mkdtempSync(path.join(tmpdir(), 'bitume-ciel-natif-'));
  const processus = spawn(o.chrome, ['--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + profil,
    '--no-first-run', '--no-default-browser-check', '--window-size=' + o.taille.join(','), '--disable-gpu-watchdog',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    ...argumentsPresentationWebGPU('native'), 'about:blank'], { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let lancement, termine = false, journal = '', ws, suivant = 0;
  const demandes = new Map();
  processus.on('error', e => { lancement = e; }); processus.on('exit', () => { termine = true; });
  processus.stderr.on('data', b => { journal = (journal + b.toString()).slice(-16000); });
  const envoyer = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++suivant, timer = setTimeout(() => { demandes.delete(id); reject(Error('CDP expiré : ' + method)); }, o.attendre);
    demandes.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async expression => {
    const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  try {
    let port;
    await attendre(() => {
      if (lancement) throw lancement; if (termine) throw Error('Chrome arrêté avant DevTools');
      try { port = Number(readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch {}
      return port > 0;
    }, 15000, 'port Chrome');
    const cible = await attendrePageChrome(async ms => (await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(ms) })).json());
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data), p = demandes.get(m.id);
      if (p) { clearTimeout(p.timer); demandes.delete(m.id); m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') d.erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
        d[m.params.type === 'error' ? 'erreurs' : 'avertissements'].push(m.params.args.map(a => a.value ?? a.description ?? a.type).join(' ').slice(0, 1500));
    };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: o.taille[0], height: o.taille[1], deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.addScriptToEvaluateOnNewDocument', { source: '(' + memoriserHorlogeNativeCiel.toString() + ')();(' + installerPassageDetectionBanc.toString() + ')();' });
    await envoyer('Page.navigate', { url: pathToFileURL(page).href }); await envoyer('Page.bringToFront');
    await attendre(() => evaluer('!!(window.BITUME_JEU?.rendu && BITUME_JEU.ecran === "titre")'), o.attendre, 'titre');
    await evaluer("globalThis.__BITUME_BANC_DETECTION__?.arreter('titre'); true");
    d.detection = await evaluer('(' + releverDetectionBanc.toString() + ')()');
    if (!detectionPassee(d.detection)) throw Error('Détection non passée par le vrai bouton');
    await evaluer('(async () => { await FPhysX.init(); if (!FPhysX.status().ready) throw Error("PhysX absent"); return true; })()');
    d.environnement = await evaluer('(' + environnementWebGPU.toString() + ')(BITUME_JEU.rendu)');
    if (!adaptateurMateriel(d.environnement)) throw Error('WebGPU matériel requis');
    const reference = { circuit: o.spec.circuit, depart: o.spec.depart, vue: o.spec.vue, moment: o.spec.moment,
      graine: 31, vitesse: 30, difficulte: 1, tours: 30, pilote: true, qualite: 'high', meteo: 'sec', saison: 'ete', retro: 'oui', decor: 'enrichi' };
    d.referenceInitiale = await evaluer(`(() => {
      const J = BITUME_JEU; J.reglages.vehicule = 'monoplace';
      const r = J.reference(${JSON.stringify(reference)}); J.reglages.champ = 60;
      J.pauseAuto = false; J.pilotageAuto = true; J.mesures = false;
      // Une seule initialisation avant la stabilisation ; ensuite la simulation
      // avance librement, y compris pendant tout le film.
      J.session.course.horloge = J.session.course.temps = ${o.spec.heureInitiale};
      return { reference: r, heureInitiale: J.session.course.horloge,
        joueur: { s: J.session.course.joueur.etat.s, d: J.session.course.joueur.etat.d, v: J.session.course.joueur.etat.v } };
    })()`);
    d.stabilisation = await evaluer('(' + preparerCanvasCiel.toString() + ')(' + PREPARATION_CIEL_MOUVEMENT + ',(' + observationCiel.toString() + '),(' + horlogeNativeCielIntacte.toString() + '))');
    d.film = await evaluer('(' + enregistrerCanvasCiel.toString() + ')(' + DUREE_CIEL_MOUVEMENT + ',(' + observationCiel.toString() + '),(' + horlogeNativeCielIntacte.toString() + '))');
    const video = path.join(dossier, 'canvas.webm'); writeFileSync(video, Buffer.alloc(0));
    if (!(d.film.octets > 0 && d.film.octets <= 100 * 1024 * 1024)) throw Error('Taille WebM invalide');
    for (let offset = 0; offset < d.film.octets; offset += 1024 * 1024) {
      const lecture = await evaluer(`new Promise((resolve, reject) => { const r = new FileReader();
        r.onload = () => resolve(r.result); r.onerror = () => reject(Error('Lecture du film impossible'));
        r.readAsDataURL(__CIEL_VIDEO_NATIVE.slice(${offset}, ${offset + 1024 * 1024})); })`);
      if (typeof lecture !== 'string' || !lecture.includes(';base64,')) throw Error('Bloc WebM invalide');
      appendFileSync(video, Buffer.from(lecture.split(';base64,')[1], 'base64'));
    }
    const bytes = readFileSync(video);
    if (bytes.length !== d.film.octets) throw Error('WebM incomplet après transfert');
    d.video = { fichier: variante + '/canvas.webm', octets: bytes.length, sha256: sha(bytes) };
    await evaluer('delete globalThis.__CIEL_VIDEO_NATIVE; true');
    // Le film est terminé et transféré : libérer le GPU avant son décodage local.
    ws.close();
    try { process.kill(-processus.pid, 'SIGKILL'); } catch { processus.kill('SIGKILL'); }
    const recevoir = fileURLToPath(new URL('./recevoir-ciel-mouvement.py', import.meta.url));
    try {
      execFileSync('python3', [recevoir, video, '--sortie', dossier, '--duree', String(DUREE_CIEL_MOUVEMENT),
        '--largeur', String(o.taille[0]), '--hauteur', String(o.taille[1])], { stdio: 'pipe', timeout: 180000 });
    }
    catch (e) { d.erreurs.push('Réception vidéo échouée : ' + (e.stderr?.toString().slice(-800) || e.message)); }
    if (existsSync(path.join(dossier, 'reception-video.json'))) d.receptionVideo = JSON.parse(readFileSync(path.join(dossier, 'reception-video.json'), 'utf8'));
  } catch (e) { d.fatal = e.stack || String(e); }
  finally {
    for (const p of demandes.values()) { clearTimeout(p.timer); p.reject(Error('Session vidéo terminée')); } demandes.clear();
    try { ws?.close(); } catch {}
    try { process.kill(-processus.pid, 'SIGKILL'); } catch { try { processus.kill('SIGKILL'); } catch {} }
    await pause(100); try { rmSync(profil, { recursive: true, force: true }); } catch {}
    writeFileSync(path.join(dossier, 'chrome.log'), journal);
    writeFileSync(path.join(dossier, 'rapport.json'), JSON.stringify(d, null, 2) + '\n');
  }
  return d;
}

export async function filmerCielMouvement(o) {
  if (existsSync(path.join(o.sortie, 'rapport.json'))) throw Error('Dossier de film déjà utilisé');
  mkdirSync(o.sortie, { recursive: true });
  const r = { format: 'bitume-ciel-mouvement-v1', scene: o.scene, spec: o.spec, taille: o.taille,
    avantCommit: o.avantCommit, dureeDemandee: DUREE_CIEL_MOUVEMENT, stabilisationDemandee: PREPARATION_CIEL_MOUVEMENT,
    horloge: 'requestAnimationFrame, performance.now et Date.now natifs, jamais remplacés', variantes: {},
    limite: 'Le film observe les ombres en mouvement ; il ne remplace pas le banc de cadence déjà reçu.' };
  for (const variante of ['avant', 'apres']) {
    try { r.variantes[variante] = await filmerVariante(o, variante); }
    catch (e) { r.variantes[variante] = { fatal: e.stack || String(e) }; }
    writeFileSync(path.join(o.sortie, 'rapport-partiel.json'), JSON.stringify(r, null, 2) + '\n');
  }
  r.verification = verifierMouvementCiel(r, o);
  writeFileSync(path.join(o.sortie, 'rapport.json'), JSON.stringify(r, null, 2) + '\n');
  writeFileSync(path.join(o.sortie, 'index.html'), '<!doctype html><html lang="fr"><meta charset="utf-8"><title>C1 — ombres en mouvement</title><style>body{font:16px system-ui;background:#171b20;color:#eee;margin:24px}video{width:48%;max-width:900px}a{color:#9ce}</style><h1>C1 — ' + o.scene + '</h1><p>Avant 0.2.369 / après 0.2.370. Horloge native, vrais canvas. La capture et l’encodage perturbent le rendu : aucune mesure FPS du jeu.</p><video controls src="avant/apercu.mp4"></video> <video controls src="apres/apercu.mp4"></video><p><a href="rapport.json">Rapport, profils et progression</a>. Les WebM sources sont conservés dans les dossiers avant/apres. Les deux films ne sont pas synchronisés image par image.</p></html>');
  return r;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const r = await filmerCielMouvement(optionsCielMouvement(process.argv.slice(2)));
    console.log(JSON.stringify(r.verification, null, 2)); if (!r.verification.recevable) process.exitCode = 1;
  } catch (e) { console.error(e.stack || String(e)); process.exitCode = 2; }
}
