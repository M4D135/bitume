#!/usr/bin/env node
// Banc local isolé : UI réelle, captures PNG brutes, aucune référence chargée dans Chromium.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { appendFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { argumentsWebGPU } from '../diagnostic-webgpu.mjs';
import { argumentsPresentationWebGPU } from './webgpu-presentation.mjs';

const ECRANS = ['accueil', 'circuit', 'pilotage', 'conditions', 'pause'];
// Légère par défaut, pour le rendu logiciel ; FV_QUALITE_PAUSE=high montre la Pause telle qu'un vrai GPU la dessine.
const LIBELLES_QUALITE = { low: 'Légère', medium: 'Moyenne', high: 'Fine' };
const QUALITE_PAUSE = LIBELLES_QUALITE[process.env.FV_QUALITE_PAUSE] ? process.env.FV_QUALITE_PAUSE : 'low';
const UHD = process.env.FV_4K === '1';
const TAILLE = UHD ? { width: 1920, height: 1080 } : { width: 1672, height: 941 };
// Le protocole de référence conserve Auto. En diagnostic 4K, démarrer en Fine
// pour éviter que le banc automatique ne change de palier pendant les captures.
const REGLAGES_INITIAUX = Object.freeze({ demo: 'non', qualite: UHD ? 'high' : 'auto', definition: 'native', saisonMode: 'manuel', saison: 'automne', momentMode: 'manuel', moment: 'jour', meteoMode: 'manuel', meteo: 'soleil' });
const AIDE = `Capturer les cinq états approuvés de Bitume FerroView dans un contexte Chromium neuf.
Usage : node tools/qualification/ferroview-captures.mjs --html /chemin/bitume.html --sortie /tmp/captures-fv
  --chrome /usr/bin/chromium       exécutable Chromium (défaut : /usr/bin/chromium)
  --backend swiftshader           native, vulkan-mesa ou swiftshader ; défaut : swiftshader
  --presentation CONFIG          remplace les flags backend ; native, vulkan-mesa-blit,
                                 swiftshader-standard ou swiftshader-vulkan-blit
  --echelle 1                    1 ou 2, PNG natif du compositeur. FV_4K=1 et --echelle 2 pour 3840 × 2160
  --headless true                 true ou false ; false exige un affichage (par exemple Xvfb)
  --screens accueil,circuit,...   sous-ensemble ; rapport toujours déclaré partiel
  --timeout 120000                délai maximal par chargement, en millisecondes
  --max-duration 600000           durée totale maximale, fermeture forcée du navigateur au-delà
  --gpu-watchdog true             true ou false ; false ajoute --disable-gpu-watchdog
  --reduced-motion reduce         reduce ou no-preference ; défaut : reduce
Le dossier de sortie doit être vide. HTML file://, DevTools par tubes, aucun port d'écoute.
Parcours clavier natif, PNG bruts du compositeur. Aucun profil utilisateur ni injection de scène.
Menus en Auto (Fine en 4K), puis vraie UI Image selon FV_QUALITE_PAUSE. Définition Native conservée.
Code 0 : états demandés capturés et contrôles réussis ; aucune conclusion de fidélité des pixels.
Code 1 : état, activation FerroView, interaction ou rendu non qualifié ; code 2 : arguments invalides.`;

function argumentsCli(argv) {
  const options = { chrome: '/usr/bin/chromium', backend: 'swiftshader', screens: ECRANS, timeout: 120000, maxDuration: 600000, headless: 'true', gpuWatchdog: 'true', reducedMotion: 'reduce' };
  const correspondance = { '--html': 'html', '--sortie': 'sortie', '--chrome': 'chrome', '--backend': 'backend', '--presentation': 'presentation', '--screens': 'screens', '--timeout': 'timeout', '--max-duration': 'maxDuration', '--headless': 'headless', '--gpu-watchdog': 'gpuWatchdog', '--reduced-motion': 'reducedMotion', '--echelle': 'echelle' };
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
  options.echelle = Number(options.echelle || 1);
  if (![1, 2].includes(options.echelle)) throw new Error('--echelle : 1, ou 2 pour un écran Retina.');
  options.timeout = Number(options.timeout);
  if (!Number.isInteger(options.timeout) || options.timeout < 1000 || options.timeout > 600000) throw new Error('--timeout doit être compris entre 1000 et 600000 ms.');
  options.maxDuration = Number(options.maxDuration);
  if (!Number.isInteger(options.maxDuration) || options.maxDuration < 1000 || options.maxDuration > 1200000) throw new Error('--max-duration doit être compris entre 1000 et 1200000 ms.');
  for (const [cle, nom] of [['headless', '--headless'], ['gpuWatchdog', '--gpu-watchdog']]) {
    if (!['true', 'false'].includes(options[cle])) throw new Error(`${nom} : true ou false.`);
    options[cle] = options[cle] === 'true';
  }
  options.disableGpuWatchdog = !options.gpuWatchdog;
  if (!['reduce', 'no-preference'].includes(options.reducedMotion)) throw new Error('--reduced-motion : reduce ou no-preference.');
  argumentsWebGPU(options.backend); // Valider avant toute ouverture de navigateur.
  if (options.presentation) argumentsPresentationWebGPU(options.presentation);
  return options;
}

// Choisir les touches natives les moins nombreuses, sans changer la valeur DOM.
// Home/End atteignent les bornes valides du range ; les flèches parcourent son pas.
function touchesCurseur({ min, max, step, courante }, cible) {
  assert.ok([min, max, step, courante, cible].every(Number.isFinite) && step > 0 && max >= min, 'Bornes de curseur invalides.');
  const dernier = Math.floor((max - min) / step + 1e-7);
  const indice = valeur => Math.round((valeur - min) / step);
  const objectif = indice(cible), actuel = indice(courante);
  for (const [valeur, rang] of [[cible, objectif], [courante, actuel]]) {
    assert.ok(valeur >= min && valeur <= max && rang >= 0 && rang <= dernier && Math.abs(min + rang * step - valeur) < 1e-6, 'Valeur hors des pas du curseur.');
  }
  const candidats = [{ depart: actuel, touche: null }, { depart: 0, touche: 'Home' }, { depart: dernier, touche: 'End' }];
  const cout = chemin => Math.abs(objectif - chemin.depart) + (chemin.touche ? 1 : 0);
  const choisi = candidats.reduce((meilleur, candidat) => cout(candidat) < cout(meilleur) ? candidat : meilleur);
  return [...(choisi.touche ? [choisi.touche] : []), ...Array(Math.abs(objectif - choisi.depart)).fill(objectif > choisi.depart ? 'ArrowRight' : 'ArrowLeft')];
}

function empreinte(buffer) { return createHash('sha256').update(buffer).digest('hex'); }
function erreurTexte(erreur) { return erreur?.stack || String(erreur); }
function provenanceGit(chemin) {
  try {
    const git = args => execFileSync('git', ['-C', chemin, ...args], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    return { racine: git(['rev-parse', '--show-toplevel']), commit: git(['rev-parse', 'HEAD']), branche: git(['branch', '--show-current']), modifications: git(['status', '--porcelain']).split('\n').filter(Boolean) };
  } catch (erreur) { return { disponible: false, raison: erreur.message }; }
}

function chargerPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); }
  catch (erreur) {
    if (!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES) throw erreur;
    return createRequire(join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, 'package.json'))('playwright');
  }
}

// Observation seulement : arguments, this, retour et promesse originaux sont conservés.
// Aucun destroy n'est empêché ; aucune perte ni erreur WebGPU n'est interceptée.
function instrumenterGPU() {
  // Un seul jeu de wrappers, y compris si l'initialisation est appelée deux fois.
  if (window.__ferroviewDiagnosticGPU) return;
  const devices = new WeakMap(), documentId = String(performance.timeOrigin);
  const diagnostic = { version: 2, installation: {}, evenements: [], tronque: false };
  let numero = 0;
  const pile = () => new Error('Appel WebGPU observé').stack;
  const emettre = (type, detail = {}) => {
    try {
      const message = { type, documentId, instant_ms: performance.now(), url: location.href, ...detail };
      if (diagnostic.evenements.length < 200) diagnostic.evenements.push(message);
      else diagnostic.tronque = true;
      // Même contrat console que le runner concurrent 9072a1b. Un seul relais Node.
      console.debug('FERROVIEW_GPU_DIAGNOSTIC ' + JSON.stringify(message));
    } catch { /* Une panne du diagnostic ne remplace pas le comportement WebGPU. */ }
  };
  const identifiant = device => {
    if (!device || !['object', 'function'].includes(typeof device)) return { id: 'recepteur-invalide', destructions: 0 };
    if (!devices.has(device)) devices.set(device, { id: `${documentId}:device-${++numero}`, destructions: 0 });
    return devices.get(device);
  };
  Object.defineProperty(diagnostic, 'id', { value: device => device ? devices.get(device)?.id ?? null : null });
  Object.defineProperty(window, '__ferroviewDiagnosticGPU', { value: diagnostic, configurable: true });
  const envelopper = (prototype, nom, fabrique) => {
    const description = prototype && Object.getOwnPropertyDescriptor(prototype, nom);
    if (typeof description?.value !== 'function') { diagnostic.installation[nom] = 'indisponible'; emettre('instrumentation_absente', { methode: nom }); return; }
    try { Object.defineProperty(prototype, nom, { ...description, value: fabrique(description.value) }); diagnostic.installation[nom] = 'observe'; }
    catch (erreur) { diagnostic.installation[nom] = String(erreur); emettre('instrumentation_erreur', { methode: nom, message: String(erreur) }); }
  };
  envelopper(window.GPUAdapter?.prototype, 'requestDevice', original => function (...args) {
    const appel = `${documentId}:requete-${++numero}`, origine = pile();
    emettre('requestDevice_appel', { appel, pile: origine });
    let resultat;
    try { resultat = Reflect.apply(original, this, args); }
    catch (erreur) { emettre('requestDevice_exception', { appel, message: String(erreur) }); throw erreur; }
    // Observer une branche de la promesse sans remplacer celle rendue à FERRO.
    resultat.then(device => {
      const info = identifiant(device);
      emettre('device_obtenu', { appel, device: info.id, label: device.label, fonctionnalites: [...device.features] });
      device.lost.then(perte => {
        emettre('device_perdu', { device: info.id, reason: perte.reason, message: perte.message, appelsDestroyObserves: info.destructions });
      }, erreur => emettre('observation_perte_rejetee', { device: info.id, erreur: String(erreur) })).catch(erreur => emettre('instrumentation_erreur', { methode: 'lost', message: String(erreur) }));
      device.addEventListener('uncapturederror', evenement => {
        emettre('erreur_gpu', { device: info.id, nom: evenement.error?.constructor?.name, message: evenement.error?.message || String(evenement.error) });
      });
    }, erreur => emettre('device_refuse', { appel, erreur: String(erreur) })).catch(erreur => emettre('instrumentation_erreur', { methode: 'requestDevice', message: String(erreur) }));
    return resultat;
  });
  envelopper(window.GPUDevice?.prototype, 'destroy', original => function (...args) {
    const info = identifiant(this);
    info.destructions++;
    emettre('device_destroy_explicite', { device: info.id, nombre: info.destructions, pile: pile() });
    try { const resultat = Reflect.apply(original, this, args); emettre('device_destroy_retour', { device: info.id }); return resultat; }
    catch (erreur) { emettre('device_destroy_exception', { device: info.id, message: String(erreur) }); throw erreur; }
  });
  emettre('instrumentation', { installation: { ...diagnostic.installation }, gpuExpose: !!navigator.gpu });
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
  };
  etat.titrePret = etat.titreVisible && !etat.detectionVisible;
  if (attente === 'annulation') return etat.erreur || etat.annulationPossible || etat.titrePret ? etat : false;
  if (attente === 'pret') return etat.erreur || (etat.titrePret && etat.apiPubliee && !!window.BITUME_JEU) ? etat : false;
  return etat;
}

// Observer 1,5 s sans attendre la fin du travail GPU : aucun clic ni draw injecté.
function sonderPresentationAvantSolo() {
  const debut = performance.now();
  const resultat = { debut_ms: debut, duree_visee_ms: 1500, raf: 0, rectangles_solo: [], queue: { etat: 'absente' } };
  let animation, intervalle, termine = false;
  const echantillonner = () => {
    const bouton = document.querySelector('[data-ouvrir-titre="solo"]');
    const rect = bouton?.getBoundingClientRect();
    if (resultat.rectangles_solo.length < 30) resultat.rectangles_solo.push({ instant_ms: performance.now(),
      x: rect?.x ?? null, y: rect?.y ?? null, largeur: rect?.width ?? null, hauteur: rect?.height ?? null,
      masque: !bouton || !!bouton.closest('[hidden],[inert]'), transformation: bouton ? getComputedStyle(bouton).transform : null });
  };
  try {
    const queue = window.BITUME_JEU?.rendu?.gpu?.device?.queue;
    if (queue) {
      resultat.queue.etat = 'en_attente';
      queue.onSubmittedWorkDone().then(() => { resultat.queue = { etat: 'terminee', instant_ms: performance.now() }; },
        erreur => { resultat.queue = { etat: 'rejetee', instant_ms: performance.now(), erreur: String(erreur) }; });
    }
  } catch (erreur) { resultat.queue = { etat: 'exception', erreur: String(erreur) }; }
  const compter = () => { if (!termine) { resultat.raf++; animation = requestAnimationFrame(compter); } };
  animation = requestAnimationFrame(compter);
  echantillonner();
  intervalle = setInterval(echantillonner, 100);
  return new Promise(resolve => setTimeout(() => {
    termine = true; cancelAnimationFrame(animation); clearInterval(intervalle); echantillonner();
    resultat.fin_ms = performance.now(); resultat.duree_observee_ms = resultat.fin_ms - debut;
    resolve(resultat);
  }, 1500));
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
  const profil = jeu?.profil;
  const chargement = jeu?.chargement;
  const bref = (source, cles) => source ? Object.fromEntries(cles.filter(cle => ['string', 'number', 'boolean'].includes(typeof source[cle])).map(cle => [cle, source[cle]])) : null;
  const rapportChargement = chargement?.rapport;
  const progression = chargement ? {
    ...bref(chargement, ['enCours', 'voile', 'type', 'etape']),
    rapport: rapportChargement ? {
      ...bref(rapportChargement, ['type', 'circuit', 'leger', 'promu', 'date', 'ms', 'erreur', 'annule']),
      etapes: (rapportChargement.etapes || []).slice(-16).map(etape => bref(etape, ['nom', 'ms', 'debut'])),
      rendu: bref(rapportChargement.rendu, ['variantes', 'retro', 'prewarm', 'voisins', 'ms', 'saute']),
      code: bref(rapportChargement.code, ['images', 'lent', 'ms']),
    } : null,
    chaud: (chargement.chaud || []).slice(-32),
    tardives: bref(chargement.tardives, ['n', 'sousVoile']),
    texteVisible: document.querySelector('#chargement-etape')?.textContent?.trim().slice(0, 160) || null,
  } : null;
  const visibles = selecteur => [...document.querySelectorAll(selecteur)].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]')).map(el => ({ id: el.id, texte: el.textContent.trim(), valeur: el.value, selectionne: el.getAttribute('aria-selected'), coche: el.checked }));
  const regles = {};
  for (const cle of ['qualite', 'cadence', 'demo', 'circuit', 'niveauRealisme', 'boite', 'aide', 'champ', 'secousses', 'gouttes', 'tours', 'difficulte', 'saisonMode', 'saison', 'momentMode', 'moment', 'meteoMode', 'meteo', 'forcePluie', 'vegetation', 'definition', 'horizon', 'ombres', 'reflets', 'anticrenelage']) regles[cle] = jeu?.reglages?.[cle] ?? null;
  const actif = document.activeElement;
  const fv = jeu?.ferroview;
  const surface = document.querySelector('#jeu');
  const catalogue = document.querySelector('#fv-catalogue');
  const commande = id => {
    const el = document.getElementById(id), r = el?.getBoundingClientRect();
    const visible = !!el && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    return { visible: !!visible, texte: el?.textContent?.trim() || null, rectangle: r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null };
  };
  return {
    ecran: jeu?.ecran ?? null, menuArcade: jeu?.menuArcade ?? null, chargement: progression,
    ferroview: fv ? JSON.parse(JSON.stringify(fv)) : null,
    marqueurs: { ui: surface?.dataset.fvUi, rendu: surface?.dataset.fvRendu, disposition: surface?.dataset.fvLayout, pagePause: surface?.dataset.fvPagePause },
    catalogue: { present: !!catalogue, ouvert: catalogue?.open ?? null },
    actionsPreparation: { suivant: commande('b-suivant'), depart: commande('b-depart') },
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    reglages: regles,
    profilGraphique: profil ? { qualite: profil.qualite, palier: profil.palier, rendu: { ...profil.rendu }, effets: { ...profil.effets } } : null,
    circuit: jeu?.CATALOGUE?.[jeu?.reglages?.circuit] ? { id: jeu.CATALOGUE[jeu.reglages.circuit].id, nom: jeu.CATALOGUE[jeu.reglages.circuit].nom } : null,
    focus: actif ? { id: actif.id, aller: actif.dataset?.aller, texte: actif.textContent?.trim().slice(0, 180) } : null,
    onglets: visibles('[role="tab"][aria-selected="true"]'),
    pneus: { voiture: voiture?.id ?? null, prochainArret: etat?.pneusProchainArret ?? null, montes: etat?.pneus ?? null, selection: document.querySelector('input[name="pneusStand0"]:checked')?.value ?? null },
    session: co ? { phase: co.phase, horloge: co.horloge, temps: co.temps, physiqueTemps: co.physique?.temps ?? null, physiquePas: co.physique?.pas ?? null, s: etat?.s, d: etat?.d, psi: etat?.psi, y: etat?.y, v: etat?.v, omega: etat?.omega } : null,
    backend: {
      nom: rendu?.stats?.backend ?? null, devicePresent: !!gpu?.device, contextePresent: !!gpu?.context,
      deviceDiagnosticId: window.__ferroviewDiagnosticGPU?.id(gpu?.device) ?? null,
      adaptateur: carte, description, logicielDetecte: carte?.isFallbackAdapter === true || /swiftshader|llvmpipe|lavapipe|software/i.test(description || ''),
      perteDevice: !!rendu?.stats?.deviceLost, erreurs: (rendu?.stats?.errorEvents || []).map(String),
      navigateur: navigator.userAgent,
    },
    versionJeu: document.querySelector('.version-jeu')?.textContent?.trim() ?? null,
    diagnostic_gpu: window.__ferroviewDiagnosticGPU || null,
    instantPerformance: performance.now(),
  };
}

async function executer(options) {
  await mkdir(options.sortie, { recursive: true });
  if ((await readdir(options.sortie)).length) throw new Error('Dossier de sortie non vide : choisir un nouveau dossier pour éviter les captures périmées.');
  const html = await readFile(options.html);
  const script = fileURLToPath(import.meta.url);
  const debut = Date.now();
  const fichierJournalChrome = join(options.sortie, 'chromium.log');
  const argumentsChrome = ['--no-sandbox', '--disable-dev-shm-usage', '--enable-logging', `--log-file=${fichierJournalChrome}`, '--v=1',
    ...(options.presentation ? argumentsPresentationWebGPU(options.presentation) : argumentsWebGPU(options.backend)),
    ...(options.headless ? [] : ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])];
  // Choix explicite conservé du runner concurrent ; aucun changement de présentation automatique.
  if (options.disableGpuWatchdog) argumentsChrome.push('--disable-gpu-watchdog');
  const rapport = {
    version: 1, debut_utc: new Date(debut).toISOString(),
    portee: 'captures_reelles_et_controles_UI_aucun_verdict_de_fidelite',
    verdict: 'en_cours', complet: false,
    html: { fichier: options.html, sha256: empreinte(html), octets: html.length, git: provenanceGit(dirname(options.html)) },
    outil: { fichier: script, sha256: empreinte(await readFile(script)), git: provenanceGit(dirname(script)) },
    protocole: { viewport: TAILLE, deviceScaleFactor: options.echelle, reducedMotion: options.reducedMotion, chrome: options.chrome, backend_demande: options.backend, presentation_demande: options.presentation || null, headless: options.headless, gpu_watchdog: options.gpuWatchdog, arguments_chrome: argumentsChrome, ecrans_demandes: options.screens, contexte_neuf: true, references_accessibles_au_navigateur: false, injection_scene: false, retouche_captures: false, reglages_initiaux_session: REGLAGES_INITIAUX, duree_maximum_ms: options.maxDuration, transport: 'file_et_devtools_pipe', interactions: 'clavier_natif', capture: 'Page.captureScreenshot_brut', pointeur_qualifie: false, diagnostic_gpu: 'Vraies méthodes requestDevice/destroy et promesse lost observées ; promesses et résultats natifs conservés.' },
    captures: [], controles: [], parcours_curseurs: [], demarrage: [], erreurs: [], erreurs_page: [], console: [], reseau_bloque: [], backend_observe: null,
    evenements_gpu: [], diagnostic_gpu: null, evenements_navigateur: [], diagnostics_tronques: false, journaux_chromium: {},
    fidelite: { valide: false, evaluee: false, instruction: 'Exécuter séparément ferroview-comparer.py sur les cinq PNG bruts.' },
    profil_capture: { definition: 'native', menus: { qualite: REGLAGES_INITIAUX.qualite }, pause: { qualite: QUALITE_PAUSE, libelle: LIBELLES_QUALITE[QUALITE_PAUSE], prevue: options.screens.includes('pause'), appliquee: false, origine: 'vraie_UI_Image_apres_capture_Conditions', raison: 'Validation fonctionnelle en profil fixe sur le rendu logiciel ; la fidélité conserve la comparaison stricte de toute l’image.' } },
    chargement_course: null, suivi_chargement_course: null, gel_pause: null,
    qualification_materielle: false,
  };
  let navigateur, contexte, page, devtools, minuterie, dossierInstantane, fichierInstantane;
  let fermetureVolontaire = false, dureeDepassee = false, lecturePageBloquee = false, qualiteAttendue = REGLAGES_INITIAUX.qualite;
  let etape = 'demarrage';
  const fichierEvenements = join(options.sortie, 'diagnostic-evenements.jsonl');
  await writeFile(fichierEvenements, '');
  const enregistrer = (categorie, evenement) => {
    const entree = { ...evenement, recu_ms: Date.now() - debut, etape, fermetureVolontaire };
    const liste = categorie === 'gpu' ? rapport.evenements_gpu : rapport.evenements_navigateur;
    if (liste.length >= 2000) { rapport.diagnostics_tronques = true; return; }
    liste.push(entree);
    try { appendFileSync(fichierEvenements, JSON.stringify({ categorie, ...entree }) + '\n'); }
    catch (erreur) { rapport.erreurs.push({ etape: 'journal_diagnostic', erreur: String(erreur) }); }
    if (categorie === 'gpu') console.log(JSON.stringify({ diagnostic_gpu: entree }));
  };
  await writeFile(fichierJournalChrome, '');
  rapport.journaux_chromium.natif = { fichier: 'chromium.log', origine: 'journal natif Chromium --log-file' };
  // Écrit avant le navigateur pour conserver le protocole même si le processus tombe.
  await writeFile(join(options.sortie, 'captures.json'), JSON.stringify(rapport, null, 2) + '\n');
  minuterie = setTimeout(() => {
    dureeDepassee = true;
    const erreur = `Durée maximale du banc dépassée : ${options.maxDuration} ms.`;
    rapport.erreurs.push({ etape: 'duree_maximum', erreur });
    enregistrer('navigateur', { type: 'arret_force_delai', erreur });
    console.error('[FERROVIEW]', erreur);
    if (rapport.chromium_pid && navigateur?.isConnected()) {
      try { process.kill(rapport.chromium_pid, 'SIGKILL'); }
      catch (e) { enregistrer('navigateur', { type: 'echec_arret_force', erreur: String(e) }); }
    }
    void navigateur?.close({ reason: erreur }).catch(e => enregistrer('navigateur', { type: 'echec_fermeture_delai', erreur: String(e) }));
  }, options.maxDuration);
  minuterie.unref();
  const controle = (nom, valide, detail = null) => { rapport.controles.push({ nom, valide: !!valide, detail, instant_ms: Date.now() - debut }); return !!valide; };
  const action = async (nom, fonction) => {
    etape = nom;
    try { const resultat = await fonction(); controle(nom, true); return resultat; }
    catch (erreur) { controle(nom, false, erreur.message); throw erreur; }
  };
  const borner = (promesse, nom, delai = options.timeout) => new Promise((ok, non) => {
    const limite = setTimeout(() => non(new Error(`${nom} : délai ${delai} ms dépassé.`)), delai);
    Promise.resolve(promesse).then(v => { clearTimeout(limite); ok(v); }, e => { clearTimeout(limite); non(e); });
  });
  const cadres = () => borner(page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))), 'Deux images navigateur');
  const attendreCommande = async cible => {
    const loc = typeof cible === 'string' ? page.locator(cible) : cible;
    await loc.waitFor({ state: 'visible', timeout: options.timeout });
    assert.equal(await loc.count(), 1, 'Commande unique attendue.');
    const element = await loc.elementHandle();
    try {
      // L'onglet change immédiatement, puis FerroView retire les masques de
      // pagination au frame suivant. Attendre cet état DOM sans exiger deux
      // rectangles consécutifs stables, et sans forcer une commande masquée.
      await page.waitForFunction(el => {
        if (!el?.isConnected || el.disabled || el.matches(':disabled') || el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"],[data-page-inactive]')) return false;
        const style = getComputedStyle(el), r = el.getBoundingClientRect();
        return style.visibility !== 'hidden' && style.visibility !== 'collapse' && r.width > 0 && r.height > 0;
      }, element, { timeout: options.timeout, polling: 50 });
    } finally { await element?.dispose(); }
    return loc;
  };
  // Le parcours est réellement au clavier : pas de click() DOM ni force-click.
  // Le contrôle d'état après chaque activation reste obligatoire. La stabilité
  // pointer de Playwright ne bloque plus ce parcours sur le rendu logiciel.
  const activer = async (cible, touche = 'Enter') => {
    const loc = await attendreCommande(cible);
    assert.equal(await loc.isVisible(), true, 'Commande non visible.');
    assert.equal(await loc.isEnabled(), true, 'Commande désactivée.');
    assert.equal(await loc.evaluate(el => !!el.closest('[hidden],[inert],[aria-hidden="true"],[data-page-inactive]')), false, 'Commande dans une page masquée.');
    await loc.focus();
    assert.equal(await loc.evaluate(el => document.activeElement === el), true, 'Le vrai contrôle doit recevoir le focus clavier.');
    await page.keyboard.press(touche);
  };
  const pngBrut = async (chemin, attendreGPU = true) => {
    // Attendre les commandes réellement soumises, sans avancer la scène.
    // L'image d'échec reste un diagnostic : elle doit aussi pouvoir montrer un
    // écran d'erreur après une perte de device ou une file qui ne termine pas.
    if (attendreGPU) await borner(page.evaluate(() => window.BITUME_JEU?.rendu?.gpu?.device?.queue?.onSubmittedWorkDone()), 'Fin de la file GPU');
    // Sur Mac, la surface du navigateur peut être plus petite que la fenêtre émulée.
    // Demander tout le rectangle CSS à l'échelle native, sans couper le pied du menu.
    const resultat = await borner(devtools.send('Page.captureScreenshot', { format: 'png', fromSurface: true,
      captureBeyondViewport: true, clip: { x: 0, y: 0, ...TAILLE, scale: 1 } }), 'Capture du compositeur');
    const png = Buffer.from(resultat.data, 'base64');
    await writeFile(chemin, png);
    return png;
  };
  const attendreEcran = nom => page.waitForFunction(n => window.BITUME_JEU?.ecran === n, nom, { timeout: options.timeout });
  const suivreChargementCourse = async (etatInitial, demarrer) => {
    const suivi = rapport.suivi_chargement_course = {
      fichier: 'chargement-course.jsonl', intervalle_ms: 5000, delai_lecture_ms: Math.min(options.timeout, 15000),
      maximum_lectures: 120, lectures: 0, dernier: null, arret_observation: null, resultat: 'en_cours',
    };
    const chemin = join(options.sortie, suivi.fichier);
    const conserver = (type, etat, erreur) => {
      const entree = { type, instant_ms: Date.now() - debut };
      if (etat) {
        Object.assign(entree, { ecran: etat.ecran, chargement: etat.chargement, profil_graphique: etat.profilGraphique,
          reglages: { qualite: etat.reglages.qualite, definition: etat.reglages.definition }, session: etat.session, temps_page_ms: etat.instantPerformance });
        suivi.dernier = entree;
      }
      if (erreur) entree.erreur = erreur;
      appendFileSync(chemin, JSON.stringify(entree) + '\n');
    };
    // Ce premier état est déjà lu : il survit même si Départ bloque immédiatement.
    conserver('avant_depart', etatInitial);
    let arrete = false, lectureActive = false, atteint = false, lecture = Promise.resolve();
    const sondes = setInterval(() => {
      if (arrete || lectureActive || dureeDepassee || page.isClosed()) return;
      if (suivi.lectures >= suivi.maximum_lectures) {
        suivi.arret_observation = 'nombre_maximum_de_lectures'; clearInterval(sondes); return;
      }
      lectureActive = true; suivi.lectures++;
      lecture = (async () => {
        let etat;
        try { etat = await borner(page.evaluate(observer), 'Lecture du chargement de course', suivi.delai_lecture_ms); }
        catch (erreur) {
          // Une seule lecture en vol ; un délai dépassé coupe les sondes au lieu
          // d'empiler d'autres evaluate derrière une page qui ne répond plus.
          lecturePageBloquee = true; arrete = true; clearInterval(sondes);
          suivi.arret_observation = 'lecture_indisponible';
          conserver('lecture_indisponible', null, erreurTexte(erreur));
          return;
        }
        conserver('chargement', etat);
      })().catch(erreur => {
        arrete = true; clearInterval(sondes); suivi.arret_observation = 'ecriture_indisponible';
        rapport.erreurs.push({ etape: 'journal_chargement_course', erreur: erreurTexte(erreur) });
      }).finally(() => { lectureActive = false; });
    }, suivi.intervalle_ms);
    sondes.unref();
    try { await demarrer(); atteint = true; suivi.resultat = 'course_atteinte'; }
    catch (erreur) { suivi.resultat = 'attente_course_en_echec'; throw erreur; }
    finally {
      arrete = true; clearInterval(sondes); await lecture;
      // Une attente Course réussie prouve que la page répond de nouveau.
      if (atteint) lecturePageBloquee = false;
      conserver('fin_observation', null, suivi.resultat === 'attente_course_en_echec' ? suivi.resultat : null);
    }
  };
  const verifierFV = async () => {
    const etat = await page.evaluate(observer);
    assert.equal(etat.marqueurs.ui, 'oui', 'FerroView UI absent : ne pas qualifier l’ancien menu.');
    assert.equal(etat.marqueurs.rendu, 'pret', 'FerroView n’a pas confirmé de draw réussi.');
    assert.equal(etat.ferroview?.actif, true, 'Getter BITUME_JEU.ferroview.actif absent ou faux.');
    assert.ok(!etat.ferroview.erreur, `Erreur propre au rendu FerroView : ${etat.ferroview.erreur}`);
    assert.ok((etat.ferroview.framesMenu || 0) + (etat.ferroview.framesOverlay || 0) > 0, 'Aucune image FerroView réellement dessinée.');
    assert.equal(etat.ferroview.backend, 'webgpu', 'Backend FerroView observé différent de WebGPU.');
    assert.equal(etat.backend.nom, 'webgpu', 'Backend du jeu observé différent de WebGPU.');
    assert.ok(etat.backend.devicePresent && etat.backend.contextePresent, 'Device et contexte réellement utilisés requis.');
    assert.equal(etat.backend.perteDevice, false, 'Device WebGPU perdu.');
    assert.equal(etat.reglages.qualite, qualiteAttendue, 'La qualité réellement choisie doit correspondre à la phase de capture déclarée.');
    assert.equal(etat.reglages.definition, REGLAGES_INITIAUX.definition, 'La vraie préférence Définition native doit être conservée.');
    if (!options.gpuWatchdog && (options.presentation?.startsWith('swiftshader-') || (!options.presentation && options.backend === 'swiftshader'))) assert.equal(etat.backend.logicielDetecte, true, 'L’essai SwiftShader sans watchdog exige un adaptateur logiciel réellement observé.');
    assert.deepEqual(etat.backend.erreurs, [], 'Erreur de rendu WebGPU.');
    assert.deepEqual(etat.viewport, { ...TAILLE, dpr: options.echelle }, 'Viewport natif et échelle demandée obligatoires.');
    rapport.backend_observe = etat.backend;
    return etat;
  };
  const visible = selecteur => page.locator(selecteur).first().isVisible();
  const actionsExclusives = etat => {
    const { suivant, depart } = etat.actionsPreparation;
    return etat.menuArcade?.etape === 3 ? depart.visible && !suivant.visible : suivant.visible && !depart.visible;
  };
  const radio = async (nom, valeur) => action(`Choisir ${nom}=${valeur}`, async () => {
    const input = page.locator(`input[type="radio"][name="${nom}"][value="${valeur}"]`);
    assert.equal(await input.count(), 1, `Radio unique requise : ${nom}=${valeur}`);
    const miroir = page.locator('#fv-pluie-intensite');
    const utiliseMiroir = nom === 'forcePluie' && await page.locator('#jeu').getAttribute('data-fv-layout') === 'large' && await miroir.count() === 1;
    await attendreCommande(utiliseMiroir ? miroir : input);
    if (!await input.isChecked()) {
      if (utiliseMiroir) await miroir.selectOption(valeur);
      else await activer(input, 'Space');
    }
    assert.equal(await input.isChecked(), true, `Choix non appliqué : ${nom}=${valeur}`);
  });
  const curseur = async (selecteur, valeur) => action(`Régler ${selecteur}=${valeur} au clavier`, async () => {
    const input = await attendreCommande(selecteur);
    const bornes = await input.evaluate(el => ({ min: Number(el.min), max: Number(el.max), step: Number(el.step || 1), courante: Number(el.value) }));
    const touches = touchesCurseur(bornes, valeur);
    const parcours = { selecteur, bornes, cible: valeur, touches, touches_envoyees: 0, lecture_finale: null };
    rapport.parcours_curseurs.push(parcours);
    await input.focus();
    for (const touche of touches) { await input.press(touche); parcours.touches_envoyees++; }
    parcours.lecture_finale = Number(await input.inputValue());
    assert.ok(Math.abs(parcours.lecture_finale - valeur) < 1e-6, 'Valeur du curseur différente après les touches.');
  });
  const trouverCommandeDansPages = async (selecteur, panneau) => {
    const dejaVues = new Set();
    while (!await visible(selecteur)) {
      const pagination = page.locator(`${panneau} .pages-reglages`);
      const indication = await pagination.locator('span').textContent();
      assert.ok(!dejaVues.has(indication), `Toutes les pages ont été parcourues sans trouver ${selecteur}.`);
      dejaVues.add(indication);
      assert.ok(dejaVues.size <= 20, 'Pagination de réglages anormalement longue.');
      await activer(pagination.getByRole('button', { name: 'Page suivante', exact: true }));
      await cadres();
    }
  };
  const ouvrirReglagesDepuisPreparation = async onglet => {
    await action('Ouvrir Garage et pilotes étape 03', async () => {
      await activer('[data-menu-tab="p-pilotes"]');
      await page.waitForFunction(() => BITUME_JEU.menuArcade.etape === 2);
    });
    await action('Parcourir les pages jusqu’au bouton Régler le pilotage', () => trouverCommandeDansPages('#p-reglages-pilote', '#p-pilotes'));
    await action(`Ouvrir les réglages ${onglet === 'r-image' ? 'Image' : 'Pilotage'}`, async () => {
      await activer('#p-reglages-pilote'); await attendreEcran('reglages'); await activer(`[data-menu-tab="${onglet}"]`);
    });
  };
  const capturer = async (id, verifierEtat) => {
    if (!options.screens.includes(id)) return;
    etape = `capture_${id}`;
    await page.mouse.move(TAILLE.width - 3, TAILLE.height - 3);
    await cadres();
    const avant = await verifierFV();
    assert.equal(avant.ferroview.renderWidth, TAILLE.width * options.echelle, 'Largeur de rendu différente de la largeur native demandée.');
    assert.equal(avant.ferroview.renderHeight, TAILLE.height * options.echelle, 'Hauteur de rendu différente de la hauteur native demandée.');
    const etats = await verifierEtat(avant);
    if (avant.ecran === 'preparation') etats['Un seul bouton de progression, Départ réservé au bilan'] = actionsExclusives(avant);
    const numero = String(ECRANS.indexOf(id) + 1).padStart(2, '0');
    const nom = `${numero}-${id}.png`;
    const chemin = join(options.sortie, nom);
    const png = await pngBrut(chemin);
    const taille = { width: TAILLE.width * options.echelle, height: TAILLE.height * options.echelle };
    assert.equal(png.readUInt32BE(16), taille.width, 'Largeur PNG incorrecte.');
    assert.equal(png.readUInt32BE(20), taille.height, 'Hauteur PNG incorrecte.');
    const apres = await verifierFV();
    assert.equal(apres.ferroview.renderWidth, TAILLE.width * options.echelle, 'La largeur de rendu a changé pendant la capture.');
    assert.equal(apres.ferroview.renderHeight, TAILLE.height * options.echelle, 'La hauteur de rendu a changé pendant la capture.');
    etats['Écran et réglages stables pendant la capture'] = avant.ecran === apres.ecran && JSON.stringify(avant.reglages) === JSON.stringify(apres.reglages);
    if (id === 'pause') {
      etats['Overlay de Pause présent avant et après la capture'] = avant.ferroview.ecran === 'pause' && apres.ferroview.ecran === 'pause' &&
        avant.ferroview.framesOverlay >= rapport.gel_pause?.frames_overlay_apres && apres.ferroview.framesOverlay >= avant.ferroview.framesOverlay;
      etats['Physique figée pendant la capture'] = !!avant.session && JSON.stringify(avant.session) === JSON.stringify(apres.session);
    }
    const checks = Object.entries(etats).map(([nomControle, valide]) => ({ nom: nomControle, valide: !!valide }));
    const entree = { id, fichier: nom, sha256: empreinte(png), octets: png.length, taille, brut: true, etat_valide: checks.every(c => c.valide), controles_etat: checks, avant, apres };
    rapport.captures.push(entree);
    for (const c of checks) controle(`${id} : ${c.nom}`, c.valide);
    console.log(JSON.stringify({ capture: id, fichier: chemin, sha256: entree.sha256, etat_valide: entree.etat_valide, backend: avant.backend.description }));
  };
  try {
    // Un fichier figé, sans serveur. Le contrôleur Playwright lance Chromium
    // par --remote-debugging-pipe ; aucune websocket ni écoute réseau.
    dossierInstantane = await mkdtemp(join(tmpdir(), 'ferroview-html-'));
    fichierInstantane = join(dossierInstantane, 'bitume.html');
    await writeFile(fichierInstantane, html, { mode: 0o400 });
    rapport.html.instantane = { sha256: empreinte(await readFile(fichierInstantane)), octets: html.length, origine: 'copie_temporaire_privee_des_octets_source', detruit_en_fin: false };
    assert.equal(rapport.html.instantane.sha256, rapport.html.sha256, 'La copie locale doit contenir exactement le HTML hashé.');
    const urlHtml = pathToFileURL(fichierInstantane);
    urlHtml.search = '?menus=ferroview';
    rapport.url = urlHtml.href;
    const { chromium } = chargerPlaywright();
    navigateur = await chromium.launch({ executablePath: options.chrome, headless: options.headless, timeout: Math.min(options.timeout, options.maxDuration), args: argumentsChrome });
    navigateur.on('disconnected', () => {
      enregistrer('navigateur', { type: 'browser_disconnected', attendu: fermetureVolontaire || dureeDepassee });
      if (!fermetureVolontaire && !dureeDepassee) rapport.erreurs.push({ etape, erreur: 'Déconnexion inattendue du navigateur.' });
    });
    rapport.chromium_version = navigateur.version();
    const controleNavigateur = await navigateur.newBrowserCDPSession();
    try {
      const { processInfo } = await controleNavigateur.send('SystemInfo.getProcessInfo');
      rapport.chromium_pid = processInfo.find(p => p.type === 'browser')?.id || null;
      enregistrer('navigateur', { type: 'processus_lance', pid: rapport.chromium_pid, transport: 'pipe' });
    } catch (erreur) { enregistrer('navigateur', { type: 'pid_indisponible', erreur: String(erreur) }); }
    finally { await controleNavigateur.detach(); }
    contexte = await navigateur.newContext({ viewport: TAILLE, deviceScaleFactor: options.echelle, reducedMotion: options.reducedMotion, locale: 'fr-FR', timezoneId: 'Europe/Paris', serviceWorkers: 'block' });
    contexte.setDefaultTimeout(options.timeout);
    await contexte.route('**/*', async route => {
      const url = new URL(route.request().url());
      if ((url.protocol === 'file:' && url.pathname === urlHtml.pathname && url.host === urlHtml.host) || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (rapport.reseau_bloque.length < 100) rapport.reseau_bloque.push({ url: url.origin + url.pathname, methode: route.request().method() });
      return route.abort('blockedbyclient');
    });
    await contexte.addInitScript(instrumenterGPU);
    await contexte.addInitScript(reglages => { localStorage.setItem('bitume.reglages', JSON.stringify(reglages)); }, REGLAGES_INITIAUX);
    page = await contexte.newPage();
    devtools = await contexte.newCDPSession(page);
    // Le compositeur rétablit les métriques de sa propre session après le clip.
    // Les aligner sur le contexte Playwright évite que Retina repasse à 1×.
    await devtools.send('Emulation.setDeviceMetricsOverride', {
      ...TAILLE, deviceScaleFactor: options.echelle, mobile: false
    });
    page.on('crash', () => { enregistrer('navigateur', { type: 'page_crash', url: page.url() }); rapport.erreurs.push({ etape, erreur: 'La page Chromium a planté.' }); });
    page.on('close', () => enregistrer('navigateur', { type: 'page_close', attendu: fermetureVolontaire || dureeDepassee }));
    page.on('pageerror', erreur => rapport.erreurs_page.push(erreurTexte(erreur)));
    page.on('console', message => {
      const texte = message.text();
      if (texte.startsWith('FERROVIEW_GPU_DIAGNOSTIC ')) {
        try { enregistrer('gpu', JSON.parse(texte.slice('FERROVIEW_GPU_DIAGNOSTIC '.length))); }
        catch (erreur) { rapport.erreurs.push({ etape: 'lire_diagnostic_gpu', erreur: String(erreur) }); }
      } else if (['warning', 'error'].includes(message.type()) && rapport.console.length < 100) rapport.console.push({ type: message.type(), texte: texte.slice(0, 3000) });
    });
    await action('Ouvrir le HTML local avec opt-in FerroView', () => page.goto(rapport.url, { waitUntil: 'domcontentloaded', timeout: options.timeout }));
    await action('Présenter l’onglet au premier plan', () => page.bringToFront());
    const finDemarrage = Date.now() + options.timeout;
    const delaiDemarrage = () => {
      const reste = finDemarrage - Date.now();
      assert.ok(reste > 0, 'Délai total de démarrage dépassé.');
      return reste;
    };
    const attendreDemarrage = async phase => {
      const handle = await page.waitForFunction(observerDemarrage, phase, { timeout: delaiDemarrage() });
      const etat = await handle.jsonValue();
      await handle.dispose();
      rapport.demarrage.push({ phase, instant_ms: Date.now() - debut, ...etat });
      if (etat.erreur) throw new Error(`Le jeu signale une erreur de démarrage : ${etat.erreur}`);
      return etat;
    };
    const initial = await action('Attendre le bouton Passer, le titre ou une erreur avant l’API', () => attendreDemarrage('annulation'));
    if (initial.annulationPossible) await action('Annuler la détection automatique par UI avant l’API', async () => {
      try { await borner(activer('#detection-annuler'), 'Passer la détection', Math.min(5000, delaiDemarrage())); }
      catch (erreur) {
        // La détection peut se terminer entre l'observation du bouton et le clic.
        const actuel = await page.evaluate(observerDemarrage);
        rapport.demarrage.push({ phase: 'bouton_disparu', instant_ms: Date.now() - debut, ...actuel });
        if (actuel.erreur) throw new Error(`Le jeu signale une erreur de démarrage : ${actuel.erreur}`);
        if (!actuel.titrePret) throw erreur;
      }
    });
    await action('Attendre le titre prêt et l’API après la détection', () => attendreDemarrage('pret'));
    await action('Confirmer le titre après publication de l’API', async () => {
      const etat = await page.evaluate(observerDemarrage);
      if (etat.erreur) throw new Error(`Erreur immédiatement après le démarrage : ${etat.erreur}`);
      assert.equal(await page.evaluate(() => BITUME_JEU.ecran), 'titre');
    });
    rapport.backend_observe = (await page.evaluate(observer)).backend;
    await action('Confirmer une image FerroView réellement rendue', async () => {
      await page.waitForFunction(() => {
        const fv = window.BITUME_JEU?.ferroview;
        return document.querySelector('#jeu')?.dataset.fvUi === 'oui' && document.querySelector('#jeu')?.dataset.fvRendu === 'pret' && fv?.actif && ((fv.framesMenu || 0) + (fv.framesOverlay || 0) > 0);
      }, null, { timeout: options.timeout });
      await verifierFV();
    });
    etape = 'diagnostic_avant_solo';
    let delaiSonde;
    try {
      rapport.diagnostic_avant_solo = await Promise.race([
        page.evaluate(sonderPresentationAvantSolo),
        new Promise((_, rejeter) => { delaiSonde = setTimeout(() => rejeter(new Error('La sonde de présentation ne répond pas sous 4 s.')), 4000); }),
      ]);
    } catch (erreur) { rapport.diagnostic_avant_solo = { indisponible: String(erreur), delai_maximum_ms: 4000 }; }
    finally { clearTimeout(delaiSonde); }
    enregistrer('navigateur', { type: 'presentation_avant_solo', diagnostic: rapport.diagnostic_avant_solo });
    console.log(JSON.stringify({ diagnostic_avant_solo: rapport.diagnostic_avant_solo }));
    await action('Déployer Solo avec le vrai bouton au clavier', async () => { if (!await visible('[data-aller="course"]')) await activer('[data-ouvrir-titre="solo"]'); });
    await page.locator('[data-aller="course"]').focus();
    await capturer('accueil', async e => ({ 'Écran titre': e.ecran === 'titre', 'Solo déployé et Course sélectionné': await visible('[data-aller="course"]') && e.focus?.aller === 'course', 'Multijoueur visible': await visible('[data-ouvrir-titre="multi"]'), 'Réglages visible': await visible('[data-aller="reglages"]') }));
    if (options.screens.some(e => e !== 'accueil')) {
      await action('Entrer en Course par Entrée', async () => { await page.locator('[data-aller="course"]').press('Enter'); await attendreEcran('preparation'); });
      await action('Sélectionner Circuit des Longues Ombres', async () => {
        await activer('[data-menu-tab="p-piste"]');
        const index = await page.evaluate(() => BITUME_JEU.CATALOGUE.findIndex(c => c.nom === 'Circuit des Longues Ombres'));
        assert.ok(index >= 0, 'Circuit approuvé absent du catalogue.');
        const tiroir = page.locator('#fv-catalogue');
        const choix = page.locator(`#circuits [role="radio"][data-index="${index}"]`);
        assert.equal(await tiroir.count(), 1, 'Tiroir du catalogue FerroView absent.');
        if (!await choix.isVisible() && !await tiroir.evaluate(el => el.open)) {
          await activer('#fv-catalogue > summary');
          assert.equal(await tiroir.evaluate(el => el.open), true, 'Le résumé n’a pas déployé le catalogue.');
        }
        // Entrée sur le circuit déjà choisi passe à Conditions dans menuArcade.
        // Une radio déjà sélectionnée ne demande aucune nouvelle activation.
        if (await choix.getAttribute('aria-checked') !== 'true') await activer(choix, 'Space');
        assert.equal(await choix.getAttribute('aria-checked'), 'true');
        assert.equal(await page.evaluate(() => BITUME_JEU.menuArcade.etape), 0, 'La sélection reste à l’étape Circuit.');
        if (await tiroir.evaluate(el => el.open)) await activer('#fv-catalogue > summary');
        assert.equal(await tiroir.evaluate(el => el.open), false, 'Le catalogue doit être refermé avant la capture.');
      });
      if (options.screens.includes('circuit')) await action('Attendre l’île réelle préparée puis effectivement dessinée', async () => {
        await page.waitForFunction(() => {
          const jeu = window.BITUME_JEU, ile = jeu?.ferroview?.ile;
          return (ile?.statut === 'prete' && ile.dessinee === true) || ['indisponible', 'suspendue'].includes(ile?.statut) || jeu?.ecran === 'erreur';
        }, null, { timeout: options.timeout });
        const etat = await page.evaluate(observer);
        assert.equal(etat.ecran, 'preparation', 'Le jeu a quitté la préparation pendant la construction de l’île.');
        assert.equal(etat.ferroview?.ile?.statut, 'prete', 'Le terrain réel n’est pas prêt.');
        assert.equal(etat.ferroview?.ile?.dessinee, true, 'Le terrain réel n’a pas encore été dessiné.');
      });
      await capturer('circuit', async e => ({ 'Préparation étape 01': e.ecran === 'preparation' && e.menuArcade?.etape === 0, 'Circuit des Longues Ombres': e.circuit?.nom === 'Circuit des Longues Ombres', 'Catalogue refermé': e.catalogue.present && e.catalogue.ouvert === false, 'Vraie scène de menu dessinée': (e.ferroview?.framesMenu || 0) > 0, 'Île réelle prête et dessinée': e.ferroview?.ile?.statut === 'prete' && e.ferroview?.ile?.dessinee === true }));
    }
    if (options.screens.includes('pilotage') || options.screens.includes('pause')) {
      await ouvrirReglagesDepuisPreparation('r-pilotage');
      await radio('niveauRealisme', 'sport');
      await radio('boite', 'auto');
      await radio('aide', '0.35');
      await curseur('#v-champ', 70);
      await curseur('#v-secousses', 1);
      await curseur('#v-gouttes', 1);
      await capturer('pilotage', async e => ({ 'Écran réglages Pilotage': e.ecran === 'reglages' && await page.locator('[data-menu-tab="r-pilotage"]').getAttribute('aria-selected') === 'true', 'Sport': e.reglages.niveauRealisme === 'sport', 'Boîte automatique': e.reglages.boite === 'auto', 'Aide légère': e.reglages.aide === .35, 'Champ vertical 70°': e.reglages.champ === 70, 'Secousses 100 %': e.reglages.secousses === 1, 'Gouttes 1,0 ×': e.reglages.gouttes === 1 }));
      // La maquette 03 affiche 70° ; le cockpit de la maquette 05 est cadré au champ par défaut du jeu (58°). FV_CHAMP_PAUSE le change.
      if (options.screens.includes('pause')) await curseur('#v-champ', Number(process.env.FV_CHAMP_PAUSE) || 58);
      await action('Retour clavier depuis les réglages vers l’étape 03', async () => { await page.keyboard.press('Escape'); await attendreEcran('preparation'); assert.equal(await page.evaluate(() => BITUME_JEU.menuArcade.etape), 2); });
    }
    if (options.screens.includes('conditions') || options.screens.includes('pause')) {
      await action('Ouvrir Conditions étape 02', () => activer('[data-menu-tab="p-conditions"]'));
      for (const [nom, valeur] of [['tours', '3'], ['difficulte', '1'], ['saisonMode', 'manuel'], ['momentMode', 'manuel'], ['meteoMode', 'manuel'], ['saisonDepart', 'automne'], ['momentDepart', 'crepuscule'], ['meteo', 'pluie'], ['forcePluie', 'moderee']]) await radio(nom, valeur);
      await capturer('conditions', async e => ({ 'Préparation étape 02': e.ecran === 'preparation' && e.menuArcade?.etape === 1, 'Trois tours et rivaux normaux': e.reglages.tours === 3 && e.reglages.difficulte === 1, 'Automne, crépuscule, pluie modérée': e.reglages.saison === 'automne' && e.reglages.moment === 'crepuscule' && e.reglages.meteo === 'pluie' && e.reglages.forcePluie === 'moderee', 'Trois sources Manuel': ['saisonMode', 'momentMode', 'meteoMode'].every(c => e.reglages[c] === 'manuel') }));
    }
    if (options.screens.includes('pause')) {
      await ouvrirReglagesDepuisPreparation('r-image');
      await action('Trouver Qualité générale dans les vraies pages Image', () => trouverCommandeDansPages('input[name="qualite"][value="' + QUALITE_PAUSE + '"]', '#r-image'));
      const avantQualite = await page.evaluate(observer);
      await radio('qualite', QUALITE_PAUSE);
      await action('Vérifier Légère choisie par UI et les autres réglages conservés', async () => {
        const apresQualite = await page.evaluate(observer);
        assert.equal(apresQualite.reglages.qualite, QUALITE_PAUSE, 'La qualité choisie doit être appliqué avant le départ.');
        const sansQualite = reglages => Object.fromEntries(Object.entries(reglages).filter(([cle]) => cle !== 'qualite'));
        assert.deepEqual(sansQualite(apresQualite.reglages), sansQualite(avantQualite.reglages), 'Le parcours Image ne doit changer ni la définition native ni les conditions et le pilotage.');
        qualiteAttendue = QUALITE_PAUSE;
        Object.assign(rapport.profil_capture.pause, { appliquee: true, avant: avantQualite.reglages.qualite, apres: apresQualite.reglages.qualite, profil_resolu: apresQualite.profilGraphique });
      });
      await action('Retour clavier des réglages Image vers la préparation', async () => {
        await page.keyboard.press('Escape'); await attendreEcran('preparation');
        assert.equal(await page.evaluate(() => BITUME_JEU.menuArcade.etape), 2);
      });
      await action('Démarrer la vraie course depuis le bilan', async () => {
        await activer('[data-menu-tab="p-bilan"]');
        await page.waitForFunction(() => window.BITUME_JEU?.menuArcade?.etape === 3 && document.querySelector('#jeu')?.dataset.fvEtape === '3', null, { timeout: options.timeout, polling: 50 });
        await attendreCommande('#b-depart');
        const etat = await page.evaluate(observer);
        assert.equal(etat.menuArcade?.etape, 3, 'Bilan attendu avant le départ.');
        assert.equal(actionsExclusives(etat), true, 'Départ doit être visible seul au bilan.');
        await suivreChargementCourse(etat, async () => { await activer('#b-depart'); await attendreEcran('course'); });
      });
      await action('Vérifier le chargement de course terminé sans erreur ni annulation', async () => {
        const etat = await page.evaluate(observer);
        rapport.chargement_course = etat.chargement;
        assert.equal(etat.ecran, 'course', 'La séance doit être affichée en course.');
        assert.equal(etat.chargement?.enCours, false, 'Le chargement de la course doit être terminé.');
        assert.equal(etat.chargement?.rapport?.type, 'course', 'Le rapport doit décrire la course réellement démarrée.');
        assert.ok(!etat.chargement.rapport.erreur, `Le chargement a rencontré une erreur : ${etat.chargement.rapport.erreur}`);
        assert.ok(!etat.chargement.rapport.annule, 'Le chargement de la course ne doit pas avoir été annulé.');
      });
      if (Number(process.env.FV_ROULER) > 0) await page.waitForTimeout(Math.min(30000, Number(process.env.FV_ROULER)));   // laisser vivre la course avant la Pause
      // FV_LIEU=circuit:abscisse : la Pause des maquettes se regarde en forêt, pas sur la grille. La séance de référence du jeu pose la voiture.
      if (process.env.FV_LIEU) await action('Poser la voiture au lieu demandé', async () => {
        const [id, abscisse] = process.env.FV_LIEU.split(':');
        await page.evaluate(({ id, depart }) => {
          const J = window.BITUME_JEU, circuit = J.CATALOGUE.findIndex(c => c.id === id); if (circuit < 0) throw new Error('circuit inconnu : ' + id);
          J.reference({ definition: J.reglages.definition, circuit, depart, vitesse: 0, qualite: J.reglages.qualite, vue: 'cockpit', retro: 'oui', saison: 'automne', moment: 'crepuscule', meteo: 'pluie', forcePluie: 'moderee', mouille: .9 });
        }, { id, depart: Number(abscisse) || 1000 });
        await page.waitForTimeout(2500);
      });
      await action('Mettre la course en pause au clavier', async () => { await page.keyboard.press('Escape'); await attendreEcran('pause'); });
      await action('Déployer la stratégie de stand', () => activer('#pause-vers-stands'));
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
      const imagesPauseAvant = pauseAvant.ferroview?.framesOverlay;
      assert.ok(Number.isSafeInteger(imagesPauseAvant) && imagesPauseAvant >= 0, 'Compteur de dessins de Pause valide requis.');
      const gelPause = rapport.gel_pause = {
        duree_minimum_ms: 350, delai_maximum_ms: options.timeout, images_minimum: 2,
        frames_overlay_avant: imagesPauseAvant, frames_overlay_apres: null, images_observees: null,
        duree_observee_ms: null, attente_ms: null, avant: pauseAvant.session, apres: null, valide: false,
      };
      await action('Observer au moins deux nouveaux dessins de Pause pendant le contrôle de gel', async () => {
        const attenteDebut = Date.now();
        try {
          // Lecture seule : la vraie boucle doit dessiner deux fois l'overlay.
          // Un délai fixe seul pourrait ne contenir aucune image sur SwiftShader.
          const preuve = await page.waitForFunction(({ imagesAvant, debutMs, minimumMs }) => {
            const jeu = window.BITUME_JEU, fv = jeu?.ferroview;
            return jeu?.ecran === 'pause' && fv?.ecran === 'pause' && !fv.erreur &&
              Number.isSafeInteger(fv.framesOverlay) && fv.framesOverlay >= imagesAvant + 2 &&
              performance.now() - debutMs >= minimumMs;
          }, { imagesAvant: imagesPauseAvant, debutMs: pauseAvant.instantPerformance, minimumMs: gelPause.duree_minimum_ms },
          { timeout: options.timeout, polling: 50 });
          await preuve.dispose();
        } finally { gelPause.attente_ms = Date.now() - attenteDebut; }
      });
      const pauseApres = await page.evaluate(observer);
      const overlayObserve = pauseApres.ecran === 'pause' && pauseApres.ferroview?.ecran === 'pause' &&
        pauseApres.ferroview.framesOverlay >= imagesPauseAvant + gelPause.images_minimum &&
        pauseApres.instantPerformance - pauseAvant.instantPerformance >= gelPause.duree_minimum_ms;
      const sceneFigee = overlayObserve && !!pauseAvant.session && [pauseAvant.session.horloge, pauseAvant.session.temps, pauseAvant.session.physiqueTemps, pauseAvant.session.physiquePas].every(Number.isFinite) && JSON.stringify(pauseAvant.session) === JSON.stringify(pauseApres.session);
      Object.assign(gelPause, {
        frames_overlay_apres: pauseApres.ferroview?.framesOverlay, images_observees: pauseApres.ferroview?.framesOverlay - imagesPauseAvant,
        duree_observee_ms: pauseApres.instantPerformance - pauseAvant.instantPerformance, apres: pauseApres.session, valide: sceneFigee,
      });
      controle('Pause : horloge et physique figées pendant au moins 350 ms et deux dessins d’overlay', sceneFigee, gelPause);
      await capturer('pause', async e => ({ 'Écran pause et stratégie déployée': e.ecran === 'pause' && e.marqueurs.pagePause === 'stands' && await visible('#ps-pilote-0'), 'Overlay Pause réellement dessiné': e.ferroview?.ecran === 'pause' && e.ferroview.framesOverlay >= imagesPauseAvant + 2, 'Pneus Pluie demandés pour le prochain arrêt': e.pneus.selection === 'pluie' && e.pneus.prochainArret === 'pluie', 'Monte actuelle conservée': monteConservee, 'Reprendre accessible': await visible('#b-reprendre') && await page.locator('#b-reprendre').isEnabled(), 'Scène figée': sceneFigee }));
      await action('Reprendre par le vrai bouton au clavier après la capture', async () => { await activer('#b-reprendre'); await attendreEcran('course'); });
      const horloge = await page.evaluate(() => BITUME_JEU.session.course.horloge);
      await action('Vérifier la reprise de la simulation', () => page.waitForFunction(h => BITUME_JEU.session.course.horloge > h, horloge, { timeout: options.timeout }));
      await action('Revenir en pause sans conduite injectée', async () => { await page.keyboard.press('Escape'); await attendreEcran('pause'); });
    }
    await verifierFV();
  } catch (erreur) {
    rapport.erreurs.push({ etape, erreur: erreurTexte(erreur) });
    if (page && !page.isClosed() && !lecturePageBloquee) {
      try { rapport.diagnostic_demarrage = await page.evaluate(observerDemarrage); } catch {}
      try { rapport.etat_echec = await page.evaluate(observer); rapport.backend_observe ||= rapport.etat_echec.backend; } catch {}
      try { const png = await pngBrut(join(options.sortie, 'echec-diagnostic.png'), false); rapport.capture_echec = { fichier: 'echec-diagnostic.png', sha256: empreinte(png), capture_approuvee: false, file_gpu_attendue: false }; } catch (e) { rapport.erreurs.push({ etape: 'capture_echec', erreur: String(e) }); }
    }
  } finally {
    if (lecturePageBloquee) rapport.diagnostic_gpu = { indisponible: 'La lecture du chargement ne répond plus ; aucune nouvelle lecture de la page.', relais_console_conserve: true };
    else if (page && !page.isClosed()) {
      try { rapport.diagnostic_gpu = await page.evaluate(() => window.__ferroviewDiagnosticGPU || null); }
      catch (erreur) { rapport.diagnostic_gpu = { indisponible: String(erreur), relais_console_conserve: true }; }
    }
    fermetureVolontaire = true;
    enregistrer('navigateur', { type: 'fermeture_du_banc', dureeDepassee });
    await contexte?.close().catch(e => rapport.erreurs.push({ etape: 'fermer_contexte', erreur: String(e) }));
    await navigateur?.close().catch(e => rapport.erreurs.push({ etape: 'fermer_navigateur', erreur: String(e) }));
    clearTimeout(minuterie);
    if (fichierInstantane) {
      try {
        rapport.html.instantane.sha256_fin = empreinte(await readFile(fichierInstantane));
        controle('HTML capturé inchangé pendant le parcours', rapport.html.instantane.sha256_fin === rapport.html.sha256);
      } catch (erreur) { rapport.erreurs.push({ etape: 'integrite_html', erreur: String(erreur) }); }
    }
    if (dossierInstantane) {
      try { await rm(dossierInstantane, { recursive: true, force: true }); rapport.html.instantane.detruit_en_fin = true; }
      catch (erreur) { rapport.erreurs.push({ etape: 'nettoyer_instantane', erreur: String(erreur) }); }
    }
    for (const journal of Object.values(rapport.journaux_chromium)) {
      try { const contenu = await readFile(join(options.sortie, journal.fichier)); journal.sha256 = empreinte(contenu); journal.octets = contenu.length; journal.fin = contenu.toString('utf8').slice(-65536); }
      catch (e) { journal.erreur = String(e); }
    }
    rapport.journal_evenements = { fichier: 'diagnostic-evenements.jsonl', sha256: empreinte(await readFile(fichierEvenements)) };
    if (rapport.suivi_chargement_course) {
      try { rapport.suivi_chargement_course.sha256 = empreinte(await readFile(join(options.sortie, rapport.suivi_chargement_course.fichier))); }
      catch (erreur) { rapport.erreurs.push({ etape: 'empreinte_journal_chargement', erreur: erreurTexte(erreur) }); }
    }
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
