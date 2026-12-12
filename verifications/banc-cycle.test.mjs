import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Exécute la fonction de production avec une horloge et des événements contrôlés. Les scénarios
// reproduisent les interruptions d'un vrai navigateur ; ils ne remplacent pas la réception GPU.
const jeu = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const debut = jeu.indexOf('  function banc(options = {})');
const fin = jeu.indexOf('  const outilsJeu', debut);
assert.ok(debut >= 0 && fin > debut);
const ouvrir = new Function('h', `
  let session = null, ecran = 'titre';
  const performance = { now: () => h.temps, get memory() { return h.memoire === null ? undefined : { usedJSHeapSize: h.memoire }; } };
  const document = { get hidden() { return h.cache; },
    addEventListener: (nom, fn) => h.ecouteurs.set(nom, fn),
    removeEventListener: (nom, fn) => { if (h.ecouteurs.get(nom) === fn) h.ecouteurs.delete(nom); }
  };
  const requestAnimationFrame = fn => { const id = ++h.id; h.images.set(id, fn); return id; };
  const cancelAnimationFrame = id => h.images.delete(id);
  const setTimeout = (fn, ms) => { const id = ++h.id; h.alarmes.set(id, { fn, ms }); return id; };
  const clearTimeout = id => h.alarmes.delete(id);
  const console = { info() {} };
  const rendu = { stats: {} }, reglages = { cadence: '60', circuit: 0 }, cadence = {},
    etatProfils = {}, palier = {}, innerWidth = 1280, innerHeight = 720,
    canvas = { width: 1280, height: 720 }, CATALOGUE = [{ nom: 'Longues Ombres' }];
  const B = { graphismes: { QUALITES: ['auto','low','medium','high','extreme'], stabiliser() {} },
    cadence: { regler(_c, mode) { h.cadences.push(mode); } }, traces: { compter() { return { fumee: 0 }; } } };
  const horlogeProfils = () => h.temps, appliquerPalier = () => {},
    $ = () => ({ classList: { add() {} } }), pasSimulation = () => {},
    aller = valeur => { ecran = valeur; }, restaurerReference = () => h.restaurations++;
  function reference(options) {
    h.references++;
    if (h.erreurReference) throw new Error('référence refusée');
    session = { i: 0, course: { phase: 'course' }, reference: { graine: 17017 }, fx: {} };
    ecran = 'course';
  }
  ${jeu.slice(debut, fin)}
  return { banc, rendu, get session() { return session; }, get ecran() { return ecran; },
    remplacer() { session = { i: 0, course: { phase: 'course' }, fx: {} }; ecran = 'course'; return session; },
    interrompre() { ecran = 'pause'; } };
`);

function laboratoire() {
  const h = { temps: 100, cache: false, memoire: 1000, references: 0, restaurations: 0,
    id: 0, ecouteurs: new Map(), images: new Map(), alarmes: new Map(), cadences: [] };
  const j = ouvrir(h);
  return { h, j,
    image(t, dessiner = true) {
      h.temps = t;
      if (dessiner && j.session?.banc) j.session.banc.dessins.push(t);
      const callbacks = [...h.images.values()]; h.images.clear();
      for (const fn of callbacks) fn(t);
    },
    evenement(nom) { h.ecouteurs.get(nom)?.(); }
  };
}

test('paramètres invalides et qualité automatique refusés avant toute mutation', async () => {
  const { h, j } = laboratoire();
  for (const options of [{ duree: 0 }, { duree: -1 }, { duree: Infinity }, { duree: NaN },
    { duree: 3601 }, { chauffe: -1 }, { chauffe: 61 }, { chauffe: NaN }, { duree: '20' },
    { qualite: 'auto' }, { qualite: 'inconnu' }]) await assert.rejects(j.banc(options));
  assert.equal(h.references, 0);
  assert.deepEqual(h.cadences, []);
  assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
});

test('une page initialement masquée ne lance pas un banc', async () => {
  const { h, j } = laboratoire(); h.cache = true;
  await assert.rejects(j.banc(), /visible/);
  assert.equal(h.references, 0);
});

test('une erreur de référence rejette la promesse sans laisser de rappel', async () => {
  const { h, j } = laboratoire(); h.erreurReference = true;
  await assert.rejects(j.banc(), /référence refusée/);
  assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
});

test('un second banc ne remplace pas celui qui mesure', async () => {
  const { h, j } = laboratoire(); const premier = j.banc({ duree: 1 });
  const session = j.session;
  await assert.rejects(j.banc(), /déjà en cours/);
  assert.strictEqual(j.session, session);
  assert.equal(h.references, 1);
  assert.equal(session.banc.annuler(), true);
  const r = await premier;
  assert.equal(r.motifInterruption, 'annule');
  assert.equal(r.complete, false);
  assert.equal(r.p50, null);
  assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
});

test('passer en arrière-plan termine le banc même sans prochain rAF', async () => {
  const { h, j, evenement } = laboratoire();
  const resultat = j.banc({ duree: 1, chauffe: 0 });
  h.cache = true; h.temps = 150; evenement('visibilitychange');
  const r = await resultat;
  assert.equal(r.motifInterruption, 'page-masquee');
  assert.equal(r.interrompu, true);
  assert.equal(r.images, 0);
  assert.equal(r.renduPrincipal.images, 0);
  assert.equal(h.restaurations, 1);
  assert.equal(j.ecran, 'titre');
  assert.deepEqual(h.cadences, ['ecran', '60']);
  assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
});

test('la fin tardive d’un banc ne modifie pas la séance qui le remplace', async () => {
  const { h, j, image } = laboratoire();
  const resultat = j.banc({ duree: 1, chauffe: 0 }); image(100);
  const suivante = j.remplacer(); image(150);
  const r = await resultat;
  assert.equal(r.motifInterruption, 'seance-remplacee');
  assert.strictEqual(j.session, suivante);
  assert.equal(j.ecran, 'course');
  assert.equal(h.restaurations, 0);
  assert.deepEqual(h.cadences, ['ecran']);
  assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
});

test('perte du périphérique et arrêt des images restent des mesures incomplètes', async () => {
  for (const mode of ['gpu', 'delai']) {
    const { h, j, image } = laboratoire();
    const resultat = j.banc({ duree: 1, chauffe: 0 });
    if (mode === 'gpu') { j.rendu.stats.deviceLost = true; image(120); }
    else {
      assert.equal([...h.alarmes.values()][0].ms, 16000);
      h.temps = 16100; [...h.alarmes.values()][0].fn();
    }
    const r = await resultat;
    assert.equal(r.motifInterruption, mode === 'gpu' ? 'peripherique-perdu' : 'delai-sans-image');
    assert.equal(r.complete, false);
    assert.equal(r.p99, null);
    assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
  }
});

test('une mesure complète distingue cadence rAF, rendus réels et mémoire JS', async () => {
  const { h, j, image } = laboratoire();
  const resultat = j.banc({ duree: .2, chauffe: 0 });
  image(100); image(120, false); image(180); h.memoire = 1400; image(310);
  const r = await resultat;
  assert.equal(r.complete, true);
  assert.equal(r.interrompu, false);
  assert.equal(r.motifInterruption, null);
  assert.equal(r.images, 3);
  assert.deepEqual([r.p50, r.p95, r.p99, r.pire], [60, 130, 130, 130]);
  assert.equal(r.renduPrincipal.images, 2);
  assert.equal(r.renduPrincipal.p99, 130);
  assert.deepEqual(r.imagesLongues, { plus50ms: 2, plus100ms: 1 });
  assert.deepEqual(r.memoireJS, { avant: 1000, apres: 1400, delta: 400 });
  assert.equal(h.restaurations, 1);
  assert.equal(h.alarmes.size + h.images.size + h.ecouteurs.size, 0);
});

test('une horloge rAF active sans aucun dessin ne valide pas le rendu', async () => {
  const { h, j, image } = laboratoire(); h.memoire = null;
  const resultat = j.banc({ duree: .02, chauffe: 0 }); image(100, false); image(120, false);
  const r = await resultat;
  assert.equal(r.complete, false);
  assert.equal(r.renduPrincipal.images, 0);
  assert.equal(r.renduPrincipal.p99, null);
  assert.deepEqual(r.memoireJS, { avant: null, apres: null, delta: null });
});

test('un unique rendu ne suffit pas à mesurer sa cadence', async () => {
  const { j, image } = laboratoire();
  const resultat = j.banc({ duree: .2, chauffe: 0 });
  image(100, false); image(120, true); image(310, false);
  const r = await resultat;
  assert.equal(r.images, 2);
  assert.equal(r.renduPrincipal.images, 1);
  assert.equal(r.complete, false);
  assert.equal(r.renduPrincipal.p95, null);
  assert.equal(r.renduPrincipal.p99, null);
  assert.equal(r.renduPrincipal.pire, null);
});
