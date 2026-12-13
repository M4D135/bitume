#!/usr/bin/env node
// Banc local isolé : UI réelle, captures PNG brutes, aucune référence chargée dans Chromium.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { argumentsWebGPU } from '../diagnostic-webgpu.mjs';
import { argumentsPresentationWebGPU } from './webgpu-presentation.mjs';

const ECRANS = ['accueil', 'circuit', 'pilotage', 'conditions', 'pause'];
const TAILLE = { width: 1672, height: 941 };
const DELAI_DEPART = 600000, INTERVALLE_DEPART = 10000;
const AIDE = `Capturer les cinq états approuvés de Bitume FerroView dans un contexte Chromium neuf.
Usage : node tools/qualification/ferroview-captures.mjs --html /chemin/bitume.html --sortie /tmp/captures-fv
  --chrome /usr/bin/chromium       exécutable Chromium (défaut : /usr/bin/chromium)
  --backend swiftshader           native, vulkan-mesa ou swiftshader ; défaut : swiftshader
  --presentation CONFIG          configuration de présentation explicite ; remplace les flags backend
                                 native, vulkan-mesa-blit, swiftshader-standard, swiftshader-vulkan-blit
  --headless true                 true ou false ; false exige un affichage (par exemple Xvfb)
  --gpu-watchdog true             true ou false ; false ajoute --disable-gpu-watchdog pour diagnostic logiciel
  --screens accueil,circuit,...   sous-ensemble ; rapport toujours déclaré partiel
  --timeout 120000                délai maximal par action, attente GPU/rAF et capture, en millisecondes
  --reduced-motion reduce         reduce ou no-preference ; défaut : reduce
Le premier départ dispose seul de 600 s, avec un diagnostic de chargement toutes les 10 s.
Le dossier de sortie doit être vide. Aucune publication, aucun profil utilisateur, aucune injection de scène.
Code 0 : états demandés capturés et contrôles réussis ; aucune conclusion de fidélité des pixels.
Code 1 : état, activation FerroView, interaction ou rendu non qualifié ; code 2 : arguments invalides.`;

function argumentsCli(argv) {
  const options = { chrome: '/usr/bin/chromium', backend: 'swiftshader', screens: ECRANS, timeout: 120000, reducedMotion: 'reduce', headless: 'true', gpuWatchdog: 'true' };
  const correspondance = { '--html': 'html', '--sortie': 'sortie', '--chrome': 'chrome', '--backend': 'backend', '--presentation': 'presentation', '--screens': 'screens', '--timeout': 'timeout', '--reduced-motion': 'reducedMotion', '--headless': 'headless', '--gpu-watchdog': 'gpuWatchdog' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') return null;
    const cle = correspondance[argv[i]];
    if (!cle || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Argument invalide ou valeur absente : ${argv[i]}`);
    options[cle] = argv[++i];
  }
  if (!options.html || !options.sortie) throw new Error('--html et --sortie sont requis.');
  options.html = resolve(options.html);
  options.sortie = resolve(options.sortie);
  if (typeof options.screens === 'string') options.screens = options.screens.split(',');
  if (!options.screens.length || options.screens.some(e => !ECRANS.includes(e)) || new Set(options.screens).size !== options.screens.length) throw new Error('--screens contient un écran inconnu ou répété.');
  options.timeout = Number(options.timeout);
  if (!Number.isInteger(options.timeout) || options.timeout < 1000 || options.timeout > 600000) throw new Error('--timeout doit être compris entre 1000 et 600000 ms.');
  if (!['reduce', 'no-preference'].includes(options.reducedMotion)) throw new Error('--reduced-motion : reduce ou no-preference.');
  for (const [cle, nom] of [['headless', '--headless'], ['gpuWatchdog', '--gpu-watchdog']]) {
    if (!['true', 'false'].includes(options[cle])) throw new Error(`${nom} : true ou false.`);
    options[cle] = options[cle] === 'true';
  }
  argumentsWebGPU(options.backend); // Valider avant toute ouverture de navigateur.
  if (options.presentation) argumentsPresentationWebGPU(options.presentation);
  return options;
}

function empreinte(buffer) { return createHash('sha256').update(buffer).digest('hex'); }
function erreurTexte(erreur) { return erreur?.stack || String(erreur); }
function provenanceGit(chemin) {
  try {
    const git = args => execFileSync('git', ['-C', chemin, ...args], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    return { racine: git(['rev-parse', '--show-toplevel']), commit: git(['rev-parse', 'HEAD']), branche: git(['branch', '--show-current']), modifications: git(['status', '--porcelain']).split('\n').filter(Boolean) };
  } catch (erreur) { return { disponible: false, raison: erreur.message }; }
}

function touchesCurseur({ min, max, step, value }, cible) {
  assert.ok([min, max, step, value, cible].every(Number.isFinite) && step > 0 && max > min, 'Bornes de curseur invalides.');
  const dernier = Math.floor((max - min) / step + 1e-7);
  const indice = valeur => {
    assert.ok(valeur >= min && valeur <= max, 'Valeur hors des bornes du curseur.');
    const n = Math.round((valeur - min) / step);
    assert.ok(n >= 0 && n <= dernier && Math.abs(min + n * step - valeur) < 1e-6, 'Valeur hors des pas du curseur.');
    return n;
  };
  const actuel = indice(value), voulu = indice(cible);
  assert.ok(dernier > 0, 'Le curseur ne permet aucun déplacement vérifiable.');
  if (actuel === voulu) {
    return { origine: 'aller_retour', touches: actuel > 0 ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'] };
  }
  const chemins = [
    { origine: 'courante', debut: [], ecart: voulu - actuel },
    { origine: 'minimum', debut: ['Home'], ecart: voulu },
    { origine: 'maximum', debut: ['End'], ecart: voulu - dernier },
  ];
  chemins.sort((a, b) => a.debut.length + Math.abs(a.ecart) - b.debut.length - Math.abs(b.ecart));
  const choix = chemins[0];
  return { origine: choix.origine, touches: choix.debut.concat(Array(Math.abs(choix.ecart)).fill(choix.ecart > 0 ? 'ArrowRight' : 'ArrowLeft')) };
}

function chargerPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); }
  catch (erreur) {
    if (!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES) throw erreur;
    return createRequire(join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, 'package.json'))('playwright');
  }
}

// Diagnostic de propriété du GPU : conserver le comportement natif et observer
// les appels explicites à destroy(), distinctement des notifications device.lost.
// Les événements sont aussi relayés à Node avant qu'une perte du GPU puisse
// empêcher une dernière évaluation ou capture. Aucune scène n'est injectée.
function instrumenterGPU() {
  const diagnostic = { version: 1, installation: {}, evenements: [] };
  Object.defineProperty(window, '__ferroviewDiagnosticGPU', { value: diagnostic });
  const identifiants = new WeakMap();
  let prochain = 0;
  const id = device => {
    if (!identifiants.has(device)) identifiants.set(device, ++prochain);
    return identifiants.get(device);
  };
  const noter = (type, detail = {}) => {
    const evenement = { type, instant_ms: performance.now(), ...detail };
    if (diagnostic.evenements.length < 200) diagnostic.evenements.push(evenement);
    console.debug('FERROVIEW_GPU_DIAGNOSTIC ' + JSON.stringify(evenement));
  };
  const observerDevice = device => {
    const numero = id(device);
    noter('device_obtenu', { device: numero, label: device.label || '' });
    device.lost.then(info => noter('device_perdu', { device: numero, reason: info.reason, message: info.message }),
      erreur => noter('observation_perte_rejetee', { device: numero, erreur: String(erreur) }));
    device.addEventListener('uncapturederror', evenement => noter('erreur_gpu', {
      device: numero, nom: evenement.error?.constructor?.name || null, message: evenement.error?.message || String(evenement.error),
    }));
  };
  function envelopper(prototype, methode, fabriquer) {
    try {
      const descripteur = prototype && Object.getOwnPropertyDescriptor(prototype, methode);
      if (typeof descripteur?.value !== 'function') {
        diagnostic.installation[methode] = 'indisponible'; return;
      }
      Object.defineProperty(prototype, methode, { ...descripteur, value: fabriquer(descripteur.value) });
      diagnostic.installation[methode] = 'observe';
    } catch (erreur) { diagnostic.installation[methode] = String(erreur); }
  }
  envelopper(globalThis.GPUAdapter?.prototype, 'requestDevice', original => function (...args) {
    const promesse = Reflect.apply(original, this, args);
    // Renvoyer la promesse native, même identité et mêmes rejets pour le jeu.
    promesse.then(observerDevice, erreur => noter('device_refuse', { erreur: String(erreur) }));
    return promesse;
  });
  envelopper(globalThis.GPUDevice?.prototype, 'destroy', original => function (...args) {
    noter('device_destroy_explicite', { device: id(this), pile: new Error('GPUDevice.destroy appelé').stack });
    return Reflect.apply(original, this, args);
  });
  noter('instrumentation', { installation: { ...diagnostic.installation } });
}

// L'API d'essai n'est publiée qu'après la détection graphique. Ce contrôle DOM
// doit donc fonctionner pendant le démarrage, même sans window.BITUME_JEU.
function observerDemarrage(attente = null) {
  const visible = el => !!el && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const bouton = document.querySelector('#detection-annuler');
  const erreur = document.querySelector('#erreur');
  const etat = {
    erreur: visible(erreur) ? erreur.textContent.trim() || 'Erreur de démarrage sans message.' : null,
    detectionVisible: visible(document.querySelector('#autodetection')),
    annulationPossible: visible(bouton) && !bouton.disabled && bouton.getAttribute('aria-disabled') !== 'true',
    titreVisible: visible(document.querySelector('#titre')),
    apiPubliee: Object.prototype.hasOwnProperty.call(window, 'BITUME_JEU'),
    progression: document.querySelector('#detection-texte')?.textContent?.trim() || null,
    visibilite: { hidden: document.hidden, visibilityState: document.visibilityState, hasFocus: document.hasFocus() },
  };
  etat.titrePret = etat.titreVisible && !etat.detectionVisible;
  if (attente === 'annulation') return etat.erreur || etat.annulationPossible || etat.titrePret ? etat : false;
  if (attente === 'pret') return etat.erreur || (etat.titrePret && etat.apiPubliee && !!window.BITUME_JEU) ? etat : false;
  return etat;
}

// Cette fonction s'exécute en lecture seule dans la page ; elle n'avance ni physique ni caméra.
function observer() {
  const jeu = window.BITUME_JEU;
  const rendu = jeu?.rendu;
  const gpu = rendu?.gpu;
  const info = gpu?.adapter?.info;
  const carte = info ? {
    vendor: info.vendor, architecture: info.architecture, device: info.device,
    description: info.description, isFallbackAdapter: info.isFallbackAdapter ?? gpu.adapter.isFallbackAdapter ?? null,
  } : null;
  const description = carte ? [carte.vendor, carte.architecture, carte.device, carte.description].filter(Boolean).join(' ') : null;
  const co = jeu?.session?.course;
  const voiture = co?.joueur || co?.voitures?.[jeu?.session?.locaux?.[0] ?? 0];
  const etat = voiture?.etat;
  const visibles = selecteur => [...document.querySelectorAll(selecteur)].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]')).map(el => ({ id: el.id, texte: el.textContent.trim(), valeur: el.value, selectionne: el.getAttribute('aria-selected'), coche: el.checked }));
  const regles = {};
  for (const cle of ['qualite', 'cadence', 'demo', 'circuit', 'niveauRealisme', 'boite', 'aide', 'vue', 'vue2', 'champ', 'secousses', 'gouttes', 'tours', 'difficulte', 'saisonMode', 'saison', 'momentMode', 'moment', 'meteoMode', 'meteo', 'forcePluie', 'vegetation', 'faune', 'definition', 'horizon', 'ombres', 'reflets', 'halo', 'anticrenelage', 'optimisations', 'matieres', 'foule']) regles[cle] = jeu?.reglages?.[cle] ?? null;
  const actif = document.activeElement;
  const fv = jeu?.ferroview;
  const surface = document.querySelector('#jeu');
  const catalogue = document.querySelector('#fv-catalogue');
  const canvas = document.querySelector('#scene');
  const profil = jeu?.profil;
  return {
    ecran: jeu?.ecran ?? null, menuArcade: jeu?.menuArcade ?? null,
    ferroview: fv ? JSON.parse(JSON.stringify(fv)) : null,
    marqueurs: { ui: surface?.dataset.fvUi, rendu: surface?.dataset.fvRendu, disposition: surface?.dataset.fvLayout, pagePause: surface?.dataset.fvPagePause, pageTitre: surface?.dataset.fvPageTitre },
    catalogue: { present: !!catalogue, ouvert: catalogue?.open ?? null },
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    canvas: canvas ? { width: canvas.width, height: canvas.height, clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight } : null,
    visibilite: { hidden: document.hidden, visibilityState: document.visibilityState, hasFocus: document.hasFocus() },
    reglages: regles,
    profil: profil ? JSON.parse(JSON.stringify(profil)) : null,
    palier: jeu?.palier ?? null, gpuModeste: jeu?.gpuModeste ?? null,
    circuit: jeu?.CATALOGUE?.[jeu?.reglages?.circuit] ? { id: jeu.CATALOGUE[jeu.reglages.circuit].id, nom: jeu.CATALOGUE[jeu.reglages.circuit].nom } : null,
    focus: actif ? { id: actif.id, aller: actif.dataset?.aller, texte: actif.textContent?.trim().slice(0, 180) } : null,
    onglets: visibles('[role="tab"][aria-selected="true"]'),
    pneus: { voiture: voiture?.id ?? null, prochainArret: etat?.pneusProchainArret ?? null, montes: etat?.pneus ?? null, selection: document.querySelector('input[name="pneusStand0"]:checked')?.value ?? null },
    session: co ? { phase: co.phase, horloge: co.horloge, temps: co.temps, physiqueTemps: co.physique?.temps ?? null, physiquePas: co.physique?.pas ?? null, s: etat?.s, d: etat?.d, psi: etat?.psi, y: etat?.y, v: etat?.v, omega: etat?.omega } : null,
    backend: {
      nom: rendu?.stats?.backend ?? null, devicePresent: !!gpu?.device, contextePresent: !!gpu?.context,
      adaptateur: carte, description, logicielDetecte: carte?.isFallbackAdapter === true || /swiftshader|llvmpipe|lavapipe|software/i.test(description || ''),
      perteDevice: !!rendu?.stats?.deviceLost, erreurs: (rendu?.stats?.errorEvents || []).map(String),
      rendu: Object.fromEntries(['drawCalls', 'triangles', 'instances', 'bloom', 'bloomLevels', 'shadows', 'reflections', 'tonemap', 'exposure']
        .map(cle => [cle, rendu?.stats?.[cle] ?? null])),
      navigateur: navigator.userAgent,
    },
    versionJeu: document.querySelector('.version-jeu')?.textContent?.trim() ?? null,
    diagnostic_gpu: window.__ferroviewDiagnosticGPU || null,
    instantPerformance: performance.now(),
  };
}

function observerDepart() {
  const jeu = window.BITUME_JEU, chargement = jeu?.chargement, r = chargement?.rapport;
  const maintenant = performance.now(), co = jeu?.session?.course;
  const erreur = document.querySelector('#erreur');
  const erreurVisible = erreur && !erreur.closest('[hidden],[inert]') && erreur.getClientRects().length > 0;
  const rendu = jeu?.rendu?.stats, fv = jeu?.ferroview;
  return {
    instantPerformance: maintenant, ecran: jeu?.ecran ?? null,
    erreur: erreurVisible ? erreur.textContent.trim() : null,
    chargement: chargement ? {
      enCours: chargement.enCours, voile: chargement.voile, type: chargement.type, etape: chargement.etape,
      tardives: chargement.tardives, chaud: chargement.chaud,
      rapport: r ? { type: r.type, circuit: r.circuit, leger: r.leger, totalMs: r.totalMs ?? null, annule: r.annule ?? false,
        etapes: (r.etapes || []).map(e => ({ nom: e.nom, ms: e.ms ?? null, debut: e.debut ?? null,
          ecoule_ms: Number.isFinite(e.debut) ? maintenant - e.debut : null })),
        rendu: r.rendu ?? null,
        code: r.code ? { images: r.code.images, lent: r.code.lent, ms: r.code.ms } : null } : null,
    } : null,
    voile: { texte: document.querySelector('#chargement-etape')?.textContent?.trim() ?? null,
      progression: document.querySelector('#chargement-progres')?.value ?? null,
      classes: document.querySelector('#chargement')?.className ?? null },
    chauffe: { rendu: jeu?.scene?.chauffe?.rendu?.size ?? null, retro: jeu?.scene?.chauffe?.retro?.size ?? null },
    session: co ? { phase: co.phase, horloge: co.horloge, physiquePas: co.physique?.pas ?? null } : null,
    ferroview: fv ? { proprietaire: fv.proprietaire, framesMenu: fv.framesMenu, framesOverlay: fv.framesOverlay } : null,
    // prewarm restaure les stats du moteur : leur stabilité ne signifie pas
    // que le GPU est inactif. L'étape et son temps sont relevés séparément.
    rendu: rendu ? { deviceLost: !!rendu.deviceLost, erreurs: (rendu.errorEvents || []).map(String),
      drawCalls: rendu.drawCalls, triangles: rendu.triangles, instances: rendu.instances,
      bloom: rendu.bloom, shadows: rendu.shadows } : null,
    visibilite: { hidden: document.hidden, visibilityState: document.visibilityState, hasFocus: document.hasFocus() },
  };
}

// Ces attentes observent les rappels et soumissions du jeu : elles n'appellent
// jamais son renderer et ne modifient ni scène, ni cadence, ni horloge.
async function attendreRafDansPage({ delai, nombre = 2 }) {
  const debut = performance.now(), rappels = [];
  const progression = () => {
    const jeu = window.BITUME_JEU, fv = jeu?.ferroview;
    return { ecran: jeu?.ecran ?? null, framesMenu: fv?.framesMenu ?? 0, framesOverlay: fv?.framesOverlay ?? 0,
      hidden: document.hidden, visibilityState: document.visibilityState, hasFocus: document.hasFocus() };
  };
  const avant = progression();
  let minuterie, prochain;
  try {
    const statut = await new Promise(resolve => {
      const cadre = instant => {
        rappels.push({ instant, ecoule_ms: performance.now() - debut });
        if (rappels.length >= nombre) resolve('terminee');
        else prochain = requestAnimationFrame(cadre);
      };
      prochain = requestAnimationFrame(cadre);
      minuterie = setTimeout(() => resolve('delai_depasse'), delai);
    });
    return { statut, duree_ms: performance.now() - debut, rappels, avant, apres: progression() };
  } finally { clearTimeout(minuterie); cancelAnimationFrame(prochain); }
}

async function attendreGpuDansPage(delai) {
  const debut = performance.now();
  const progression = () => {
    const jeu = window.BITUME_JEU, fv = jeu?.ferroview;
    return { ecran: jeu?.ecran ?? null, framesMenu: fv?.framesMenu ?? 0, framesOverlay: fv?.framesOverlay ?? 0,
      device_perdu: !!jeu?.rendu?.stats?.deviceLost };
  };
  const avant = progression(), device = window.BITUME_JEU?.rendu?.gpu?.device;
  if (!device?.queue?.onSubmittedWorkDone) return { statut: 'indisponible', duree_ms: 0, avant, apres: progression() };
  let minuterie;
  try {
    const statut = await Promise.race([
      device.queue.onSubmittedWorkDone().then(() => 'terminee', erreur => 'rejetee:' + String(erreur)),
      new Promise(resolve => { minuterie = setTimeout(() => resolve('delai_depasse'), delai); }),
    ]);
    const apres = progression();
    return { statut, duree_ms: performance.now() - debut, device_perdu: apres.device_perdu, avant, apres };
  } finally { clearTimeout(minuterie); }
}

async function executer(options) {
  await mkdir(options.sortie, { recursive: true });
  if ((await readdir(options.sortie)).length) throw new Error('Dossier de sortie non vide : choisir un nouveau dossier pour éviter les captures périmées.');
  const html = await readFile(options.html);
  const script = fileURLToPath(import.meta.url);
  const debut = Date.now();
  const argumentsChrome = ['--no-sandbox', '--disable-dev-shm-usage',
    ...(options.presentation ? argumentsPresentationWebGPU(options.presentation) : argumentsWebGPU(options.backend)),
    ...(options.gpuWatchdog ? [] : ['--disable-gpu-watchdog']),
    ...(options.headless ? [] : ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])];
  const rapport = {
    version: 1, debut_utc: new Date(debut).toISOString(),
    portee: 'captures_reelles_et_controles_UI_aucun_verdict_de_fidelite',
    verdict: 'en_cours', complet: false,
    html: { fichier: options.html, sha256: empreinte(html), octets: html.length, git: provenanceGit(dirname(options.html)) },
    outil: { fichier: script, sha256: empreinte(await readFile(script)), git: provenanceGit(dirname(script)) },
    protocole: { viewport: TAILLE, deviceScaleFactor: 1, reducedMotion: options.reducedMotion, chrome: options.chrome, backend_demande: options.backend, presentation_demande: options.presentation || null, headless: options.headless, gpu_watchdog: options.gpuWatchdog, arguments_chrome: argumentsChrome, ecrans_demandes: options.screens, contexte_neuf: true, references_accessibles_au_navigateur: false, injection_scene: false, retouche_captures: false, reglages_initiaux_session: { demo: 'non' }, definition_reference: { methode: 'controles_UI_reels', parcours: 'Reglages > Image > Definition Native > Retour', valeur: 'native', canvas: TAILLE, autres_reglages_conserves: true }, conditions_reference: { methode: 'controles_UI_reels', accueil_circuit_pilotage: { saison: 'ete', moment: 'crepuscule', meteo: 'soleil', sources: 'manuel' }, conditions_pause: { saison: 'automne', moment: 'crepuscule', meteo: 'pluie', forcePluie: 'moderee', sources: 'manuel', vue: 'cockpit' } } },
    captures: [], controles: [], actions: [], demarrage: [], erreurs: [], erreurs_page: [], console: [], reseau_bloque: [], backend_observe: null,
    attente_course: { delai_ms: DELAI_DEPART, intervalle_diagnostic_ms: INTERVALLE_DEPART, statut: 'non_demandee' }, progression_course: [],
    evenements_gpu: [], diagnostic_gpu: null, attentes_gpu: [], attentes_raf: [], fixtures_conditions: [], fixture_definition: null, curseurs: [],
    fidelite: { valide: false, evaluee: false, instruction: 'Exécuter séparément ferroview-comparer.py sur les cinq PNG bruts.' },
    qualification_materielle: false,
  };
  let serveur, navigateur, contexte, page;
  let etape = 'demarrage', interactionsPretes = false;
  const controle = (nom, valide, detail = null) => { rapport.controles.push({ nom, valide: !!valide, detail, instant_ms: Date.now() - debut }); return !!valide; };
  const action = async (nom, fonction) => {
    etape = nom;
    const mesure = { nom, debut_ms: Date.now() - debut, statut: 'en_cours' };
    rapport.actions.push(mesure);
    console.log(JSON.stringify({ action: mesure }));
    try {
      if (interactionsPretes) await stabiliser(`avant_action:${nom}`);
      const resultat = await fonction();
      mesure.statut = 'terminee'; controle(nom, true); return resultat;
    } catch (erreur) {
      mesure.statut = 'echec'; controle(nom, false, erreur.message); throw erreur;
    } finally {
      mesure.duree_ms = Date.now() - debut - mesure.debut_ms;
      console.log(JSON.stringify({ action: mesure }));
    }
  };
  // Le minuteur Node reste actif même si le fil principal Chromium ne répond
  // plus ; aucune attente page.evaluate ne peut bloquer la récolte indéfiniment.
  const borner = async (promesse, nom, delai = options.timeout + 5000) => {
    let minuterie;
    try {
      return await Promise.race([promesse, new Promise((_, rejeter) => {
        minuterie = setTimeout(() => rejeter(new Error(`${nom} : délai Node de ${delai} ms dépassé.`)), delai);
      })]);
    } finally { clearTimeout(minuterie); }
  };
  const verifierVisibilite = async () => {
    const visibilite = await borner(page.evaluate(() => ({ hidden: document.hidden, visibilityState: document.visibilityState, hasFocus: document.hasFocus() })), 'Lire la visibilité');
    assert.deepEqual(visibilite, { hidden: false, visibilityState: 'visible', hasFocus: true }, 'La page doit être visible et active pour les interactions et les rAF.');
    return visibilite;
  };
  const cadres = async (phase = etape) => {
    await verifierVisibilite();
    const mesure = { phase, debut_ms: Date.now() - debut, delai_ms: options.timeout, statut: 'en_cours' };
    rapport.attentes_raf.push(mesure);
    console.log(JSON.stringify({ attente_raf: mesure }));
    try {
      Object.assign(mesure, await borner(page.evaluate(attendreRafDansPage, { delai: options.timeout }), `Deux rAF : ${phase}`));
      assert.equal(mesure.statut, 'terminee', `Deux rappels rAF non reçus (${mesure.statut}, ${mesure.duree_ms} ms).`);
    } catch (erreur) {
      if (mesure.statut === 'en_cours') mesure.statut = 'erreur_evaluation';
      mesure.erreur = String(erreur); throw erreur;
    } finally {
      mesure.fin_ms = Date.now() - debut;
      console.log(JSON.stringify({ attente_raf: mesure }));
    }
  };
  const attendreEtat = (condition, valeur = null, delai = options.timeout) => page.waitForFunction(condition, valeur, { timeout: delai, polling: 100 });
  const attendreEcran = nom => attendreEtat(n => window.BITUME_JEU?.ecran === n, nom);
  const attendreCourseApresDepart = async () => {
    const debutAttente = Date.now(), mesure = rapport.attente_course;
    Object.assign(mesure, { statut: 'en_cours', debut_ms: debutAttente - debut });
    console.log(JSON.stringify({ attente_course: mesure }));
    // Le contrôle de l'écran reste à 100 ms : le journal à 10 s ne retarde pas
    // Échap après le vrai départ. Aucun appel à preparer(), draw() ou à la physique.
    const fin = borner(attendreEtat(() => {
      const jeu = window.BITUME_JEU;
      if (jeu?.rendu?.stats?.deviceLost || jeu?.ecran === 'erreur')
        return { ecran: jeu?.ecran, erreur: document.querySelector('#erreur')?.textContent?.trim() || 'Périphérique WebGPU perdu.' };
      return jeu?.ecran === 'course' ? { ecran: 'course' } : false;
    }, null, DELAI_DEPART).then(async handle => {
      try { return await handle.jsonValue(); } finally { await handle.dispose(); }
    }), 'Passage en course après Départ', DELAI_DEPART)
      .then(etat => ({ type: 'fin', etat }), erreur => ({ type: 'echec', erreur }));
    let prochainDiagnostic = debutAttente;
    try {
      while (true) {
        let minuterie, evenement;
        try {
          evenement = await Promise.race([fin, new Promise(resolve => {
            minuterie = setTimeout(() => resolve({ type: 'diagnostic' }), Math.max(0, prochainDiagnostic - Date.now()));
          })]);
        } finally { clearTimeout(minuterie); }
        if (evenement.type === 'diagnostic') {
          const lecture = borner(page.evaluate(observerDepart), 'Lire la progression du départ', 5000)
            .then(etat => ({ type: 'observation', etat }), erreur => ({ type: 'indisponible', erreur: String(erreur) }));
          evenement = await Promise.race([fin, lecture]);
        }
        if (evenement.type === 'echec') throw evenement.erreur;
        if (evenement.type === 'fin') {
          if (evenement.etat.erreur) throw new Error(`Préparation de course interrompue : ${evenement.etat.erreur}`);
          assert.equal(evenement.etat.ecran, 'course');
          mesure.statut = 'terminee';
          return;
        }
        const point = { instant_ms: Date.now() - debut, ecoule_ms: Date.now() - debutAttente,
          ...(evenement.type === 'observation' ? { etat: evenement.etat } : { indisponible: evenement.erreur }) };
        rapport.progression_course.push(point);
        console.log(JSON.stringify({ progression_course: point }));
        if (point.etat?.rendu?.deviceLost || point.etat?.ecran === 'erreur' || point.etat?.erreur)
          throw new Error(`Préparation de course interrompue : ${point.etat.erreur || 'Périphérique WebGPU perdu.'}`);
        prochainDiagnostic += INTERVALLE_DEPART;
      }
    } catch (erreur) {
      mesure.statut = 'echec'; mesure.erreur = String(erreur); throw erreur;
    } finally {
      mesure.duree_ms = Date.now() - debutAttente;
      console.log(JSON.stringify({ attente_course: mesure }));
    }
  };
  const verifierFV = async () => {
    const etat = await borner(page.evaluate(observer), 'Observer FerroView');
    assert.equal(etat.marqueurs.ui, 'oui', 'FerroView UI absent : ne pas qualifier l’ancien menu.');
    assert.equal(etat.marqueurs.rendu, 'pret', 'FerroView n’a pas confirmé de draw réussi.');
    assert.equal(etat.ferroview?.actif, true, 'Getter BITUME_JEU.ferroview.actif absent ou faux.');
    assert.ok(!etat.ferroview.erreur, `Erreur propre au rendu FerroView : ${etat.ferroview.erreur}`);
    assert.ok((etat.ferroview.framesMenu || 0) + (etat.ferroview.framesOverlay || 0) > 0, 'Aucune image FerroView réellement dessinée.');
    assert.equal(etat.ferroview.backend, 'webgpu', 'Backend FerroView observé différent de WebGPU.');
    assert.equal(etat.backend.nom, 'webgpu', 'Backend du jeu observé différent de WebGPU.');
    assert.ok(etat.backend.devicePresent && etat.backend.contextePresent, 'Device et contexte réellement utilisés requis.');
    assert.equal(etat.backend.perteDevice, false, 'Device WebGPU perdu.');
    assert.deepEqual(etat.backend.erreurs, [], 'Erreur de rendu WebGPU.');
    assert.deepEqual(etat.viewport, { ...TAILLE, dpr: 1 }, 'Viewport natif et DPR 1 obligatoires.');
    rapport.backend_observe = etat.backend;
    return etat;
  };
  const attendreGPU = async phase => {
    const mesure = { phase, debut_ms: Date.now() - debut, delai_ms: options.timeout, statut: 'en_cours' };
    rapport.attentes_gpu.push(mesure);
    console.log(JSON.stringify({ attente_gpu: mesure }));
    try {
      const resultat = await borner(page.evaluate(attendreGpuDansPage, options.timeout), `File GPU : ${phase}`);
      Object.assign(mesure, resultat);
      assert.equal(mesure.statut, 'terminee', `File GPU non achevée (${mesure.statut}, ${mesure.duree_ms} ms).`);
      assert.equal(mesure.device_perdu, false, 'Device perdu pendant l’attente GPU.');
      await verifierFV();
      controle(`Attendre la file GPU : ${phase}`, true);
    } catch (erreur) {
      if (mesure.statut === 'en_cours') mesure.statut = 'erreur_evaluation';
      mesure.erreur = String(erreur);
      controle(`Attendre la file GPU : ${phase}`, false, mesure.erreur);
      throw erreur;
    } finally {
      mesure.fin_ms = Date.now() - debut;
      console.log(JSON.stringify({ attente_gpu: mesure }));
    }
  };
  const stabiliser = async phase => {
    const ecran = await borner(page.evaluate(() => window.BITUME_JEU?.ecran), 'Lire l’écran avant interaction');
    // La vraie course continue à simuler : Échap doit pouvoir la mettre en pause
    // immédiatement, sans ajouter une attente de présentation avant la touche.
    if (ecran === 'course') return;
    await verifierVisibilite();
    await attendreGPU(`${phase}:avant_raf`);
    await cadres(phase);
    await attendreGPU(`${phase}:apres_raf`);
  };
  const visible = selecteur => page.locator(selecteur).first().isVisible();
  const radio = async (nom, valeur) => action(`Choisir ${nom}=${valeur}`, async () => {
    const input = page.locator(`input[type="radio"][name="${nom}"][value="${valeur}"]`);
    assert.equal(await input.count(), 1, `Radio unique requise : ${nom}=${valeur}`);
    if (!await input.isChecked()) {
      const miroir = page.locator('#fv-pluie-intensite');
      if (nom === 'forcePluie' && await miroir.isVisible()) await miroir.selectOption(valeur);
      else await input.locator('xpath=..').click();
    }
    assert.equal(await input.isChecked(), true, `Choix non appliqué : ${nom}=${valeur}`);
  });
  const curseur = async (selecteur, valeur) => action(`Régler ${selecteur}=${valeur} au clavier`, async () => {
    const input = page.locator(selecteur);
    const bornes = await input.evaluate(el => ({ min: Number(el.min), max: Number(el.max), step: Number(el.step || 1), value: Number(el.value) }));
    const plan = touchesCurseur(bornes, valeur);
    const cle = { '#v-champ': 'champ', '#v-secousses': 'secousses', '#v-gouttes': 'gouttes' }[selecteur];
    assert.ok(cle, 'Le réglage du jeu associé au curseur doit être connu.');
    const mesure = { selecteur, cle, bornes, cible: valeur, ...plan };
    rapport.curseurs.push(mesure);
    await input.focus();
    for (let i = 0; i < plan.touches.length; i++) {
      await input.press(plan.touches[i]);
      if (plan.origine === 'aller_retour' && i === 0) {
        mesure.intermediaire = { dom: Number(await input.inputValue()), jeu: await page.evaluate(cle => BITUME_JEU.reglages[cle], cle) };
        const attendue = valeur + (plan.touches[0] === 'ArrowRight' ? bornes.step : -bornes.step);
        assert.ok(Math.abs(mesure.intermediaire.dom - attendue) < 1e-6 && Math.abs(mesure.intermediaire.jeu - attendue) < 1e-6, 'La première touche doit modifier le DOM et le réglage réel avant le retour.');
      }
    }
    mesure.apres = { dom: Number(await input.inputValue()), jeu: await page.evaluate(cle => BITUME_JEU.reglages[cle], cle) };
    assert.ok(Math.abs(mesure.apres.dom - valeur) < 1e-6 && Math.abs(mesure.apres.jeu - valeur) < 1e-6, 'Valeur DOM ou réglage réel différent après les touches.');
    console.log(JSON.stringify({ curseur: mesure }));
  });
  const capturer = async (id, verifierEtat) => {
    if (!options.screens.includes(id)) return;
    etape = `capture_${id}`;
    await page.mouse.move(TAILLE.width - 3, TAILLE.height - 3);
    await stabiliser(`avant_capture_${id}`);
    const avant = await verifierFV();
    const etats = await verifierEtat(avant);
    let libellesEtapes = null;
    if (['circuit', 'conditions'].includes(id)) {
      // Lire le texte après les vraies mises à jour de préparation. En .473,
      // le numéro natif écrasait l'enveloppe et effaçait trois intitulés.
      libellesEtapes = await borner(page.evaluate(() => [
        ['onglet-p-piste', '01', 'Circuit'],
        ['onglet-p-conditions', '02', 'Conditions'],
        ['onglet-p-pilotes', '03', 'Garage et pilotes'],
        ['onglet-p-bilan', '04', 'Départ'],
      ].map(([id, numero, intitule]) => {
        const el = document.getElementById(id), libelle = el?.querySelector('.fv-ruban-texte') || el;
        const rect = libelle?.getBoundingClientRect(), style = libelle && getComputedStyle(libelle);
        const texte = libelle?.innerText?.replace(/\s+/g, ' ').trim() || '';
        return { id, numero, intitule, texte, puce: el?.querySelector('span')?.textContent?.trim() || '',
          affiche: !!rect && rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight &&
            !el.closest('[hidden],[inert]') && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 };
      })), 'Lire les intitulés des quatre étapes de préparation');
      for (const libelle of libellesEtapes)
        etats[`Étape ${libelle.numero} : intitulé « ${libelle.intitule} » et numéro conservés`] = libelle.affiche && libelle.texte.includes(libelle.intitule) && libelle.puce === libelle.numero;
    }
    if (['accueil', 'circuit', 'pilotage'].includes(id)) {
      etats['Conditions choisies : été, crépuscule, soleil'] = avant.reglages.saison === 'ete' && avant.reglages.moment === 'crepuscule' && avant.reglages.meteo === 'soleil' && ['saisonMode', 'momentMode', 'meteoMode'].every(c => avant.reglages[c] === 'manuel');
      const presentees = avant.ferroview?.conditions;
      etats['Conditions présentées : été, crépuscule, sol sec'] = presentees?.saison === 'ete' && presentees?.moment === 'crepuscule' && presentees?.meteo === 'soleil' && presentees?.pluie === 0 && presentees?.mouille === 0;
    }
    const numero = String(ECRANS.indexOf(id) + 1).padStart(2, '0');
    const nom = `${numero}-${id}.png`;
    const chemin = join(options.sortie, nom);
    const png = await page.screenshot({ path: chemin, type: 'png', fullPage: false, omitBackground: false, caret: 'initial', timeout: options.timeout });
    assert.equal(png.readUInt32BE(16), TAILLE.width, 'Largeur PNG incorrecte.');
    assert.equal(png.readUInt32BE(20), TAILLE.height, 'Hauteur PNG incorrecte.');
    const apres = await verifierFV();
    etats['Écran et réglages stables pendant la capture'] = avant.ecran === apres.ecran && JSON.stringify(avant.reglages) === JSON.stringify(apres.reglages);
    etats['Définition Native et canvas 1672 × 941 avant/après capture'] = [avant, apres].every(e => e.reglages.definition === 'native' && e.canvas?.width === TAILLE.width && e.canvas?.height === TAILLE.height && e.ferroview?.renderWidth === TAILLE.width && e.ferroview?.renderHeight === TAILLE.height);
    const checks = Object.entries(etats).map(([nomControle, valide]) => ({ nom: nomControle, valide: !!valide }));
    const entree = { id, fichier: nom, sha256: empreinte(png), octets: png.length, taille: TAILLE, brut: true, etat_valide: checks.every(c => c.valide), controles_etat: checks, libelles_etapes: libellesEtapes, avant, apres };
    rapport.captures.push(entree);
    for (const c of checks) controle(`${id} : ${c.nom}`, c.valide);
    console.log(JSON.stringify({ capture: id, fichier: chemin, sha256: entree.sha256, etat_valide: entree.etat_valide, backend: avant.backend.description }));
  };
  try {
    // Une seule ressource HTTP : le HTML assemblé figé en mémoire. Aucun dossier n'est exposé.
    serveur = createServer((req, res) => {
      const chemin = new URL(req.url, 'http://localhost').pathname;
      if (chemin === '/bitume.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); }
      else if (chemin === '/favicon.ico') { res.writeHead(204); res.end(); }
      else { res.writeHead(404); res.end(); }
    });
    await new Promise((ok, non) => { serveur.once('error', non); serveur.listen(0, '127.0.0.1', ok); });
    const origine = `http://127.0.0.1:${serveur.address().port}`;
    rapport.url = `${origine}/bitume.html?menus=ferroview`;
    const { chromium } = chargerPlaywright();
    navigateur = await chromium.launch({ executablePath: options.chrome, headless: options.headless, args: argumentsChrome });
    rapport.chromium_version = navigateur.version();
    contexte = await navigateur.newContext({ viewport: TAILLE, deviceScaleFactor: 1, reducedMotion: options.reducedMotion, locale: 'fr-FR', timezoneId: 'Europe/Paris', serviceWorkers: 'block' });
    contexte.setDefaultTimeout(options.timeout);
    await contexte.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === origine || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (rapport.reseau_bloque.length < 100) rapport.reseau_bloque.push({ url: url.origin + url.pathname, methode: route.request().method() });
      return route.abort('blockedbyclient');
    });
    await contexte.addInitScript(instrumenterGPU);
    await contexte.addInitScript(() => { localStorage.setItem('bitume.reglages', JSON.stringify({ demo: 'non' })); });
    page = await contexte.newPage();
    page.on('pageerror', erreur => rapport.erreurs_page.push(erreurTexte(erreur)));
    page.on('console', message => {
      const texte = message.text();
      if (texte.startsWith('FERROVIEW_GPU_DIAGNOSTIC ')) {
        try {
          const evenement = JSON.parse(texte.slice('FERROVIEW_GPU_DIAGNOSTIC '.length));
          if (rapport.evenements_gpu.length < 200) rapport.evenements_gpu.push(evenement);
          console.log(JSON.stringify({ diagnostic_gpu: evenement }));
        } catch (erreur) { rapport.erreurs.push({ etape: 'lire_diagnostic_gpu', erreur: String(erreur) }); }
      } else if (['warning', 'error'].includes(message.type()) && rapport.console.length < 100)
        rapport.console.push({ type: message.type(), texte: texte.slice(0, 3000) });
    });
    await action('Ouvrir le HTML local avec opt-in FerroView', () => page.goto(rapport.url, { waitUntil: 'domcontentloaded', timeout: options.timeout }));
    await action('Présenter l’onglet au premier plan', async () => { await page.bringToFront(); await verifierVisibilite(); });
    const finDemarrage = Date.now() + options.timeout;
    const delaiDemarrage = () => {
      const reste = finDemarrage - Date.now();
      assert.ok(reste > 0, 'Délai total de démarrage dépassé.');
      return reste;
    };
    const attendreDemarrage = async phase => {
      const handle = await attendreEtat(observerDemarrage, phase, delaiDemarrage());
      const etat = await handle.jsonValue();
      await handle.dispose();
      rapport.demarrage.push({ phase, instant_ms: Date.now() - debut, ...etat });
      if (etat.erreur) throw new Error(`Le jeu signale une erreur de démarrage : ${etat.erreur}`);
      return etat;
    };
    const initial = await action('Attendre le bouton Passer, le titre ou une erreur avant l’API', () => attendreDemarrage('annulation'));
    if (initial.annulationPossible) await action('Annuler la détection automatique par UI avant l’API', async () => {
      try { await page.locator('#detection-annuler').click({ timeout: Math.min(5000, delaiDemarrage()) }); }
      catch (erreur) {
        // La détection peut se terminer entre l'observation du bouton et le clic.
        const actuel = await page.evaluate(observerDemarrage);
        rapport.demarrage.push({ phase: 'bouton_disparu', instant_ms: Date.now() - debut, ...actuel });
        if (actuel.erreur) throw new Error(`Le jeu signale une erreur de démarrage : ${actuel.erreur}`);
        if (!actuel.titrePret) throw erreur;
      }
    });
    await action('Attendre le titre prêt et l’API après la détection', () => attendreDemarrage('pret'));
    assert.equal(await page.evaluate(() => BITUME_JEU.ecran), 'titre');
    rapport.backend_observe = (await page.evaluate(observer)).backend;
    await action('Confirmer une image FerroView réellement rendue', async () => {
      await attendreEtat(() => {
        const fv = window.BITUME_JEU?.ferroview;
        return document.querySelector('#jeu')?.dataset.fvUi === 'oui' && document.querySelector('#jeu')?.dataset.fvRendu === 'pret' && fv?.actif && ((fv.framesMenu || 0) + (fv.framesOverlay || 0) > 0);
      });
      await verifierFV();
    });
    await attendreGPU('avant_premiere_interaction');
    await verifierVisibilite();
    interactionsPretes = true;
    await action('Ouvrir Multijoueur avant le contrôle de recouvrement', async () => {
      await page.locator('[data-ouvrir-titre="multi"]').click();
      await attendreEtat(() => document.querySelector('#jeu')?.dataset.fvPageTitre === 'multi');
    });
    await action('Pointer le volume Solo hors du volume Multijoueur puis cliquer', async () => {
      const point = await page.evaluate(() => {
        const solo = document.querySelector('[data-ouvrir-titre="solo"]'), multi = document.querySelector('[data-ouvrir-titre="multi"]');
        const r = solo.getBoundingClientRect(), m = multi.getBoundingClientRect();
        const x = r.left + r.width * 135 / 595, y = r.top + r.height * 201 / 260;
        const contient = el => {
          const rect = el.getBoundingClientRect();
          const points = [...getComputedStyle(el).getPropertyValue('--fv-contour').matchAll(/([\d.+-]+)%\s+([\d.+-]+)%/g)].map(v => [rect.left + Number(v[1]) * rect.width / 100, rect.top + Number(v[2]) * rect.height / 100]);
          let dedans = false;
          for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const [xi, yi] = points[i], [xj, yj] = points[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dedans = !dedans;
          }
          return dedans;
        };
        const cible = document.elementFromPoint(x, y)?.closest('button');
        return { x, y, dansSolo: contient(solo), dansMulti: contient(multi), dansRectangleMulti: x > m.left && x < m.right && y > m.top && y < m.bottom, cible: cible?.dataset.ouvrirTitre ?? null };
      });
      controle('Le picking DOM respecte les contours dans le recouvrement Solo/Multijoueur', point.dansSolo && !point.dansMulti && point.dansRectangleMulti && point.cible === 'solo', point);
      assert.ok(point.dansSolo && !point.dansMulti && point.dansRectangleMulti, 'Le point de contrôle doit isoler le chevauchement des rectangles.');
      assert.equal(point.cible, 'solo', 'La partie visible de Solo doit recevoir le clic.');
      await page.mouse.click(point.x, point.y);
      await attendreEtat(() => document.querySelector('#jeu')?.dataset.fvPageTitre === 'solo');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.aller), 'course', 'Ouvrir Solo doit conserver le focus natif vers Course.');
    });
    await action('Entrer en préparation pour les trois premières références', async () => {
      await page.locator('[data-aller="course"]').press('Enter'); await attendreEcran('preparation');
    });
    await action('Ouvrir les Conditions pour préparer les trois premières références', async () => {
      await page.locator('[data-menu-tab="p-conditions"]').click();
      await attendreEtat(() => BITUME_JEU.menuArcade.etape === 1);
    });
    for (const [nom, valeur] of [['saisonMode', 'manuel'], ['momentMode', 'manuel'], ['meteoMode', 'manuel'], ['saisonDepart', 'ete'], ['momentDepart', 'crepuscule'], ['meteo', 'soleil']]) await radio(nom, valeur);
    await stabiliser('fixture_ete_crepuscule_soleil');
    rapport.fixtures_conditions.push({ ecrans: ['accueil', 'circuit', 'pilotage'], etat: await page.evaluate(observer) });
    await action('Revenir à Circuit avant de quitter la préparation', async () => {
      await page.locator('[data-menu-tab="p-piste"]').click();
      await attendreEtat(() => BITUME_JEU.menuArcade.etape === 0);
    });
    await action('Revenir au titre par Échap', async () => {
      await page.keyboard.press('Escape'); await attendreEcran('titre');
    });
    await action('Ouvrir Réglages pour la définition native des captures', async () => {
      rapport.fixture_definition = { avant: await page.evaluate(observer) };
      await page.locator('[data-aller="reglages"]').click(); await attendreEcran('reglages');
    });
    await action('Afficher Image et la vraie option Définition Native', async () => {
      const onglet = page.locator('[data-menu-tab="r-image"]');
      if (await onglet.getAttribute('aria-selected') !== 'true') {
        await onglet.click(); await stabiliser('definition_native:onglet_image');
      }
      assert.equal(await onglet.getAttribute('aria-selected'), 'true');
      const choix = page.locator('input[name="definition"][value="native"]').locator('xpath=..');
      assert.equal(await choix.count(), 1, 'Option Native unique requise.');
      const dejaVues = new Set();
      while (!await choix.isVisible()) {
        const pagination = page.locator('#r-image .pages-reglages');
        const indication = await pagination.locator('span').textContent();
        assert.ok(!dejaVues.has(indication), 'Toutes les pages Image ont été parcourues sans trouver Définition Native.');
        dejaVues.add(indication);
        assert.ok(dejaVues.size <= 20, 'Pagination Image anormalement longue.');
        await pagination.getByRole('button', { name: 'Page suivante', exact: true }).click();
        await stabiliser(`definition_native:page_${dejaVues.size}`);
      }
    });
    await radio('definition', 'native');
    await action('Vérifier le vrai canvas natif et conserver les autres réglages', async () => {
      const apres = await verifierFV();
      rapport.fixture_definition.apres = apres;
      assert.deepEqual(apres.reglages, { ...rapport.fixture_definition.avant.reglages, definition: 'native' }, 'La fixture Native doit conserver tous les autres réglages, dont qualité, ombres et halo.');
      assert.deepEqual({ width: apres.canvas?.width, height: apres.canvas?.height }, TAILLE, 'Le canvas réel doit utiliser tous les pixels du viewport.');
      assert.equal(apres.ferroview.renderWidth, TAILLE.width, 'Largeur de rendu FerroView différente du canvas natif.');
      assert.equal(apres.ferroview.renderHeight, TAILLE.height, 'Hauteur de rendu FerroView différente du canvas natif.');
      assert.equal(apres.profil?.rendu?.resolution, 1, 'Le profil doit demander un pixel rendu par pixel CSS à DPR 1.');
      assert.equal(apres.profil?.rendu?.plafondPixels, 0, 'Le choix Native doit retirer le plafond de définition.');
    });
    await action('Revenir au titre après le choix Définition Native', async () => {
      await page.keyboard.press('Escape'); await attendreEcran('titre');
    });
    await action('Déployer Solo avec le vrai bouton', async () => { if (!await visible('[data-aller="course"]')) await page.locator('[data-ouvrir-titre="solo"]').click(); });
    await page.locator('[data-aller="course"]').focus();
    await capturer('accueil', async e => ({ 'Écran titre': e.ecran === 'titre', 'Solo déployé et Course sélectionné': await visible('[data-aller="course"]') && e.focus?.aller === 'course', 'Multijoueur visible': await visible('[data-ouvrir-titre="multi"]'), 'Réglages visible': await visible('[data-aller="reglages"]') }));
    if (options.screens.some(e => e !== 'accueil')) {
      await action('Entrer en Course par Entrée', async () => { await page.locator('[data-aller="course"]').press('Enter'); await attendreEcran('preparation'); });
      await action('Sélectionner Circuit des Longues Ombres', async () => {
        await page.locator('[data-menu-tab="p-piste"]').click();
        await stabiliser('catalogue:onglet_circuit');
        const index = await page.evaluate(() => BITUME_JEU.CATALOGUE.findIndex(c => c.nom === 'Circuit des Longues Ombres'));
        assert.ok(index >= 0, 'Circuit approuvé absent du catalogue.');
        const tiroir = page.locator('#fv-catalogue');
        const choix = page.locator(`#circuits [role="radio"][data-index="${index}"]`);
        assert.equal(await tiroir.count(), 1, 'Tiroir du catalogue FerroView absent.');
        if (!await choix.isVisible() && !await tiroir.evaluate(el => el.open)) {
          await page.locator('#fv-catalogue > summary').click();
          assert.equal(await tiroir.evaluate(el => el.open), true, 'Le résumé n’a pas déployé le catalogue.');
          await stabiliser('catalogue:tiroir_ouvert');
        }
        await choix.click();
        assert.equal(await choix.getAttribute('aria-checked'), 'true');
        await stabiliser('catalogue:circuit_selectionne');
        if (await tiroir.evaluate(el => el.open)) await page.locator('#fv-catalogue > summary').click();
        assert.equal(await tiroir.evaluate(el => el.open), false, 'Le catalogue doit être refermé avant la capture.');
      });
      await capturer('circuit', async e => ({ 'Préparation étape 01': e.ecran === 'preparation' && e.menuArcade?.etape === 0, 'Circuit des Longues Ombres': e.circuit?.nom === 'Circuit des Longues Ombres', 'Catalogue refermé': e.catalogue.present && e.catalogue.ouvert === false, 'Vraie scène de menu dessinée': (e.ferroview?.framesMenu || 0) > 0 }));
    }
    if (options.screens.includes('pilotage') || options.screens.includes('pause')) {
      await action('Ouvrir Garage et pilotes étape 03', async () => {
        await page.locator('[data-menu-tab="p-pilotes"]').click();
        await attendreEtat(() => BITUME_JEU.menuArcade.etape === 2);
      });
      await action('Parcourir les pages jusqu’au bouton Régler le pilotage', async () => {
        const dejaVues = new Set();
        while (!await visible('#p-reglages-pilote')) {
          const pagination = page.locator('#p-pilotes .pages-reglages');
          const indication = await pagination.locator('span').textContent();
          assert.ok(!dejaVues.has(indication), 'Toutes les pages ont été parcourues sans trouver Régler le pilotage.');
          dejaVues.add(indication);
          assert.ok(dejaVues.size <= 20, 'Pagination de pilotage anormalement longue.');
          await pagination.getByRole('button', { name: 'Page suivante', exact: true }).click();
          await stabiliser(`garage:page_${dejaVues.size}`);
        }
      });
      await action('Ouvrir les réglages depuis le garage', async () => { await page.locator('#p-reglages-pilote').click(); await attendreEcran('reglages'); });
      await action('Ouvrir l’onglet Pilotage', () => page.locator('[data-menu-tab="r-pilotage"]').click());
      await radio('niveauRealisme', 'sport');
      await radio('boite', 'auto');
      await radio('aide', '0.35');
      await curseur('#v-champ', 70);
      await curseur('#v-secousses', 1);
      await curseur('#v-gouttes', 1);
      await capturer('pilotage', async e => ({ 'Écran réglages Pilotage': e.ecran === 'reglages' && await page.locator('[data-menu-tab="r-pilotage"]').getAttribute('aria-selected') === 'true', 'Sport': e.reglages.niveauRealisme === 'sport', 'Boîte automatique': e.reglages.boite === 'auto', 'Aide légère': e.reglages.aide === .35, 'Champ vertical 70°': e.reglages.champ === 70, 'Secousses 100 %': e.reglages.secousses === 1, 'Gouttes 1,0 ×': e.reglages.gouttes === 1 }));
      await action('Retour clavier depuis les réglages vers l’étape 03', async () => { await page.keyboard.press('Escape'); await attendreEcran('preparation'); assert.equal(await page.evaluate(() => BITUME_JEU.menuArcade.etape), 2); });
    }
    if (options.screens.includes('conditions') || options.screens.includes('pause')) {
      await action('Ouvrir Conditions étape 02', () => page.locator('[data-menu-tab="p-conditions"]').click());
      for (const [nom, valeur] of [['tours', '3'], ['difficulte', '1'], ['saisonMode', 'manuel'], ['momentMode', 'manuel'], ['meteoMode', 'manuel'], ['saisonDepart', 'automne'], ['momentDepart', 'crepuscule'], ['meteo', 'pluie'], ['forcePluie', 'moderee']]) await radio(nom, valeur);
      await stabiliser('fixture_automne_crepuscule_pluie');
      rapport.fixtures_conditions.push({ ecrans: ['conditions', 'pause'], etat: await page.evaluate(observer) });
      await capturer('conditions', async e => ({ 'Préparation étape 02': e.ecran === 'preparation' && e.menuArcade?.etape === 1, 'Trois tours et rivaux normaux': e.reglages.tours === 3 && e.reglages.difficulte === 1, 'Automne, crépuscule, pluie modérée': e.reglages.saison === 'automne' && e.reglages.moment === 'crepuscule' && e.reglages.meteo === 'pluie' && e.reglages.forcePluie === 'moderee', 'Trois sources Manuel': ['saisonMode', 'momentMode', 'meteoMode'].every(c => e.reglages[c] === 'manuel') }));
    }
    if (options.screens.includes('pause')) {
      await action('Ouvrir le bilan avant le départ', async () => { await page.locator('[data-menu-tab="p-bilan"]').click(); await attendreEtat(() => BITUME_JEU.menuArcade.etape === 3); });
      await action('Démarrer la vraie course depuis le bilan', async () => { await page.locator('#b-depart').click(); await attendreCourseApresDepart(); });
      await action('Mettre la course en pause au clavier', async () => { await page.keyboard.press('Escape'); await attendreEcran('pause'); });
      await action('Déployer la stratégie de stand', () => page.locator('#pause-vers-stands').click());
      const pneusAvant = (await page.evaluate(observer)).pneus;
      // Si la météo a déjà présélectionné Pluie, changer d'abord de demande pour
      // contrôler le vrai gestionnaire, pas seulement sa valeur initiale.
      if (pneusAvant.selection === 'pluie') {
        await radio('pneusStand0', 'inter');
        await action('Contrôler la demande intermédiaire de pneus', async () => { assert.equal((await page.evaluate(observer)).pneus.prochainArret, 'inter'); });
      }
      await radio('pneusStand0', 'pluie');
      const pauseAvant = await page.evaluate(observer);
      const monteConservee = pneusAvant.montes !== null && pauseAvant.pneus.montes === pneusAvant.montes;
      controle('La demande pour le prochain arrêt conserve les pneus montés', monteConservee, { avant: pneusAvant, apres: pauseAvant.pneus });
      await page.waitForTimeout(350);
      const pauseApres = await page.evaluate(observer);
      const sceneFigee = !!pauseAvant.session && [pauseAvant.session.horloge, pauseAvant.session.temps, pauseAvant.session.physiqueTemps, pauseAvant.session.physiquePas].every(Number.isFinite) && JSON.stringify(pauseAvant.session) === JSON.stringify(pauseApres.session);
      controle('Pause : horloge et état physique figés pendant 350 ms', sceneFigee, { avant: pauseAvant.session, apres: pauseApres.session });
      await capturer('pause', async e => ({ 'Écran pause et stratégie déployée': e.ecran === 'pause' && e.marqueurs.pagePause === 'stands' && await visible('#ps-pilote-0'), 'Vue Cockpit conservée': e.reglages.vue === 'cockpit', 'Pneus Pluie demandés pour le prochain arrêt': e.pneus.selection === 'pluie' && e.pneus.prochainArret === 'pluie', 'Monte actuelle conservée': monteConservee, 'Reprendre accessible': await visible('#b-reprendre') && await page.locator('#b-reprendre').isEnabled(), 'Scène figée': sceneFigee }));
      await action('Reprendre par le vrai bouton après la capture', async () => { await page.locator('#b-reprendre').click(); await attendreEcran('course'); });
      const horloge = await page.evaluate(() => BITUME_JEU.session.course.horloge);
      await action('Vérifier la reprise de la simulation', () => attendreEtat(h => BITUME_JEU.session.course.horloge > h, horloge));
      await action('Revenir en pause sans conduite injectée', async () => { await page.keyboard.press('Escape'); await attendreEcran('pause'); });
    }
    await verifierFV();
  } catch (erreur) {
    rapport.erreurs.push({ etape, erreur: erreurTexte(erreur) });
    if (page && !page.isClosed()) {
      try { rapport.diagnostic_demarrage = await borner(page.evaluate(observerDemarrage), 'Diagnostic du démarrage après échec', 15000); } catch (erreur) { rapport.diagnostic_demarrage = { indisponible: String(erreur) }; }
      try { rapport.etat_echec = await borner(page.evaluate(observer), 'Diagnostic de l’état après échec', 15000); rapport.backend_observe ||= rapport.etat_echec.backend; } catch (erreur) { rapport.etat_echec = { indisponible: String(erreur) }; }
      try { const png = await page.screenshot({ path: join(options.sortie, 'echec-diagnostic.png'), fullPage: false, caret: 'initial', timeout: 30000 }); rapport.capture_echec = { fichier: 'echec-diagnostic.png', sha256: empreinte(png), capture_approuvee: false }; } catch (e) { rapport.erreurs.push({ etape: 'capture_echec', erreur: String(e) }); }
    }
  } finally {
    if (page && !page.isClosed()) {
      try { rapport.diagnostic_gpu = await borner(page.evaluate(() => window.__ferroviewDiagnosticGPU || null), 'Diagnostic GPU final', 15000); }
      catch (erreur) { rapport.diagnostic_gpu = { indisponible: String(erreur), relais_console_conserve: true }; }
    }
    await contexte?.close().catch(e => rapport.erreurs.push({ etape: 'fermer_contexte', erreur: String(e) }));
    await navigateur?.close().catch(e => rapport.erreurs.push({ etape: 'fermer_navigateur', erreur: String(e) }));
    if (serveur) await new Promise(ok => serveur.close(ok));
    rapport.ecrans_non_captures = options.screens.filter(id => !rapport.captures.some(c => c.id === id));
    const reussi = !rapport.erreurs.length && !rapport.erreurs_page.length && !rapport.ecrans_non_captures.length && rapport.controles.every(c => c.valide);
    rapport.complet = reussi && options.screens.length === ECRANS.length;
    rapport.verdict = reussi ? rapport.complet ? 'captures_et_controles_reussis_fidelite_non_evaluee' : 'captures_partielles_controlees_fidelite_non_evaluee' : 'non_qualifie';
    rapport.fin_utc = new Date().toISOString();
    rapport.duree_ms = Date.now() - debut;
    rapport.code_sortie = reussi ? 0 : 1;
    await writeFile(join(options.sortie, 'captures.json'), JSON.stringify(rapport, null, 2) + '\n');
    console.log(JSON.stringify({ verdict: rapport.verdict, code_sortie: rapport.code_sortie, rapport: join(options.sortie, 'captures.json'), backend: rapport.backend_observe, ecrans_non_captures: rapport.ecrans_non_captures,
      pertes_gpu: rapport.evenements_gpu.filter(e => e.type === 'device_perdu'), destructions_gpu_explicites: rapport.evenements_gpu.filter(e => e.type === 'device_destroy_explicite') }));
  }
  return rapport.code_sortie;
}

let options;
try { options = argumentsCli(process.argv.slice(2)); }
catch (erreur) { console.error(`${erreur.message}\n${AIDE}`); process.exitCode = 2; }
if (options === null) console.log(AIDE);
else if (options) {
  try { process.exitCode = await executer(options); }
  catch (erreur) { console.error(erreurTexte(erreur)); process.exitCode = 2; }
}
