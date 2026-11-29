import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { installerPassageDetectionBanc, releverDetectionBanc, releverProfilBanc } from './banc-detection.mjs';

const jeuSource = readFileSync(new URL('../../src/jeu.js', import.meta.url), 'utf8');
const listenerReel = jeuSource.match(/\$\('detection-annuler'\)\.addEventListener\('click',[^\n]+/)[0];
function page() {
  const elements = new Map(), cache = new Map();
  let observateur, clics = 0, listener;
  const bouton = { disabled: false, addEventListener(type, f) { assert.equal(type, 'click'); listener = f; },
    click() { clics++; listener?.(); } };
  const contexte = vm.createContext({
    document: { getElementById: id => elements.get(id) || null },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; observateur = this; }
      observe() { this.actif = true; }
      disconnect() { this.actif = false; }
    },
    localStorage: { getItem: k => cache.get(k) ?? null },
    BITUME: { autoconfig: { CLE: 'bitume.detection.v1' } },
    $: id => elements.get(id),
  });
  Object.defineProperty(contexte, 'BITUME_JEU', { configurable: true, get() { throw Error('outils encore indisponibles'); } });
  const evaluer = f => vm.runInContext('(' + f.toString() + ')()', contexte);
  const notifier = () => { if (observateur?.actif) queueMicrotask(() => { if (observateur.actif) observateur.callback([]); }); };
  const installerDOM = () => {
    elements.set('jeu', { dataset: { ecran: 'chargement' } });
    elements.set('autodetection', { hidden: true });
    elements.set('detection-annuler', bouton);
    notifier();
  };
  const installerListener = () => vm.runInContext('var annulerDetection = false;\n' + listenerReel, contexte);
  const ouvrir = () => { elements.get('autodetection').hidden = false; notifier(); };
  return { contexte, elements, cache, evaluer, notifier, installerDOM, installerListener, ouvrir,
    get observer() { return observateur; }, get clics() { return clics; },
    get etat() { return contexte.__BITUME_BANC_DETECTION__?.etat; } };
}

test('le panneau initial hidden ne reçoit aucun clic avant la pose du vrai listener', async () => {
  const p = page(); p.evaluer(installerPassageDetectionBanc); p.installerDOM();
  await Promise.resolve();
  assert.equal(p.clics, 0);
  p.installerListener(); p.ouvrir();
  await Promise.resolve();
  assert.equal(p.clics, 1);
  assert.equal(p.contexte.annulerDetection, true);
  assert.equal(p.etat.origines[0], 'observateur');
});

test('le passage arrive avant la continuation asynchrone de la détection sans attendre BITUME_JEU', async () => {
  const p = page(); p.evaluer(installerPassageDetectionBanc); p.installerDOM(); p.installerListener();
  p.ouvrir();
  const resultat = await Promise.resolve().then(() => p.contexte.annulerDetection ? 'annule' : 'mesure_complete');
  assert.equal(resultat, 'annule');
  p.notifier(); p.notifier(); await Promise.resolve();
  assert.equal(p.clics, 1);
});

test('le contrôle de secours utilise aussi le vrai bouton et ne double pas le clic', async () => {
  const p = page(); p.evaluer(installerPassageDetectionBanc); p.installerDOM(); p.installerListener();
  p.elements.get('autodetection').hidden = false;
  assert.equal(p.contexte.__BITUME_BANC_DETECTION__.passer('repli'), true);
  p.notifier(); await Promise.resolve();
  assert.equal(p.clics, 1); assert.equal(p.contexte.annulerDetection, true);
  assert.equal(p.etat.origines[0], 'repli');
});

test('le titre arrête l’observateur et les détections ultérieures restent libres', async () => {
  const p = page(); p.evaluer(installerPassageDetectionBanc); p.installerDOM(); p.installerListener(); p.ouvrir();
  await Promise.resolve();
  p.elements.get('autodetection').hidden = true;
  p.elements.get('jeu').dataset.ecran = 'titre'; p.notifier(); await Promise.resolve();
  assert.equal(p.observer.actif, false); assert.equal(p.etat.arret, 'titre');
  p.elements.get('jeu').dataset.ecran = 'reglages'; p.ouvrir(); await Promise.resolve();
  assert.equal(p.contexte.__BITUME_BANC_DETECTION__.passer('repli'), false);
  assert.equal(p.clics, 1);
});

test('--detection oui ne déclare aucun script de passage avant navigation', async () => {
  const source = readFileSync(new URL('../banc-navigateur.mjs', import.meta.url), 'utf8');
  const bloc = source.slice(source.indexOf('  let scriptDetection = null;'), source.indexOf("  await envoyer('Page.navigate', { url });"));
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const configurer = new AsyncFunction('envoyer', 'args', 'installerPassageDetectionBanc', bloc + '\nreturn scriptDetection;');
  const appels = [];
  const envoyer = async (method, params) => { appels.push({ method, params }); return { identifier: 'script-test' }; };
  assert.equal(await configurer(envoyer, { detection: 'oui' }, installerPassageDetectionBanc), null);
  assert.equal(appels.length, 0);
  assert.equal(await configurer(envoyer, {}, installerPassageDetectionBanc), 'script-test');
  assert.equal(appels.length, 1); assert.equal(appels[0].method, 'Page.addScriptToEvaluateOnNewDocument');
});

test('le diagnostic lit le cache et l’état du panneau sans modifier le résultat', () => {
  const p = page(); p.installerDOM();
  const valeur = { statut: 'interrompu', motif: 'annule', methode: 'mini-webgpu', tentatives: 1 };
  p.cache.set('bitume.detection.v1', JSON.stringify(valeur));
  const r = p.evaluer(releverDetectionBanc);
  assert.deepEqual(JSON.parse(JSON.stringify(r.cache)), valeur);
  assert.equal(r.resultatExposeParCache.motif, 'annule'); assert.equal(r.panneau.visible, false);
  assert.equal(p.cache.get('bitume.detection.v1'), JSON.stringify(valeur));
  p.contexte.localStorage.getItem = () => { throw Object.assign(Error('contenu à ne pas publier'), { name: 'SecurityError' }); };
  const indisponible = p.evaluer(releverDetectionBanc);
  assert.equal(indisponible.erreurCache, 'SecurityError'); assert.equal(indisponible.cache, null);
});

test('le profil mesuré est un instantané indépendant de la restauration du menu', () => {
  const p = page();
  const outils = { gpuModeste: false, profil: { qualite: 'high', rendu: { msaa: 4 } }, palier: 0, ancre: 'high' };
  Object.defineProperty(p.contexte, 'BITUME_JEU', { value: outils, configurable: true });
  const r = p.evaluer(releverProfilBanc);
  outils.profil.qualite = 'auto'; outils.profil.rendu.msaa = 0; outils.gpuModeste = true;
  assert.equal(r.profil.qualite, 'high'); assert.equal(r.profil.rendu.msaa, 4); assert.equal(r.gpuModeste, false);
});
