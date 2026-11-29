// Garde-fous des rapports de qualification, sans navigateur, archive ou pixels simulés.
// Fixtures synthétiques d'états : aucune preuve graphique n'est fabriquée par ces tests.
// Exécuter : node --test tools/qualification/ciel-captures.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { attendrePageChrome, verifierRapportCiel } from './ciel-captures.mjs';

const contexteGraphismes = {};
vm.runInNewContext(readFileSync(new URL('../../src/graphismes.js', import.meta.url), 'utf8'), contexteGraphismes);
const graphismes = contexteGraphismes.BITUME.graphismes;
function profilResolu(palier, qualite = palier, gpuModeste = false) {
  const niveau = qualite === 'auto' ? graphismes.TABLE_GOUVERNEUR.findIndex(p => p.palier === palier) : 0;
  return JSON.parse(JSON.stringify(graphismes.melange(qualite, niveau, { decor: palier,
    capacites: graphismes.capacites({ msaa: 4, shadowMapScale: 2 }, gpuModeste, 1) })));
}

const optionsPilote = { campagne: 'pilote', circuit: 2, depart: null };
const optionsComplement = { campagne: 'complementaire', circuit: 2, depart: null };
function observation(vue = 'poursuite', profil = 'high', horloge = 6, j2 = false, qualite = profil) {
  const camera = { pos: [1, 2, 3], yaw: .5, pitch: -.1, roll: 0, fov: 60 };
  const joueur = { s: 5429, d: 0, v: 30 };
  return { circuit: 'karst-et-lagon', vue, profil, vehicule: 'monoplace', champDemande: 60,
    profilComplet: profilResolu(profil, qualite), gpuModeste: false,
    horloge, tempsRendu: horloge - 1 / 120, camera, joueur,
    tailleToile: [1280, j2 ? 360 : 720], rectangleToile: [0, 0, 1280, j2 ? 360 : 720],
    secondaires: j2 ? [{ numero: 2, vue: 'cockpit', camera: structuredClone(camera), joueur: { ...joueur, s: 5415 },
      tailleToile: [1280, 360], rectangleToile: [0, 360, 1280, 360] }] : [] };
}
function rapport(campagne, cas) {
  return { campagne, circuit: 2, erreurs: [],
    images: cas.flatMap(([scenario, vue, profil, horloge, j2]) => ['avant', 'apres'].map(variante => ({
      scenario, variante, observation: observation(vue, profil, horloge, j2, scenario === 'qualite-auto' ? 'auto' : profil) }))),
    comparaison: cas.map(([scenario]) => ({ scenario, comparable: true, ecarts: [] })) };
}
const pilote = () => rapport('pilote', [['jour-poursuite-p1', 'poursuite', 'high', 6]]);
const complement = () => rapport('complementaire', [
  ['qualite-low', 'poursuite', 'low', 6], ['qualite-medium', 'poursuite', 'medium', 6],
  ['qualite-auto', 'poursuite', 'high', 6],
  ...['arceau', 'nez', 'aileron-avant', 'tele'].map(v => ['vue-' + v, v, 'high', 6]),
  ...['haut-bas', 'cote'].map(v => ['partage-' + v, 'poursuite', 'high', 6, true]),
  ['crepuscule', 'poursuite', 'high', 6],
  ...[0, 115, 134, 160, 220, 300, 309, 326, 360].map(t => ['cycle-' + String(t).padStart(3, '0'), 'poursuite', 'high', t]),
]);
function changerDeuxCotes(r, scenario, changer) {
  for (const i of r.images.filter(i => i.scenario === scenario)) changer(i.observation);
}

test('rapports complets : une paire pilote et dix-neuf paires complémentaires', () => {
  const p = verifierRapportCiel(pilote(), optionsPilote), c = verifierRapportCiel(complement(), optionsComplement);
  assert.equal(p.valide, true); assert.equal(p.pairesAttendues, 1);
  assert.equal(c.valide, true); assert.equal(c.pairesAttendues, 19); assert.equal(c.observationsCompletes, true);
});

test('une liste vide, une paire ou image absente/dupliquée, un nom inconnu échouent', () => {
  const mutations = [
    r => { r.comparaison = []; }, r => { r.images.pop(); },
    r => { r.comparaison[1] = structuredClone(r.comparaison[0]); },
    r => { r.images[1] = structuredClone(r.images[0]); },
    r => { r.comparaison[0].scenario = 'scenario-invente'; },
  ];
  for (const modifier of mutations) {
    const r = complement(); modifier(r);
    assert.equal(verifierRapportCiel(r, optionsComplement).valide, false);
  }
});

test('valeurs non finies, dimensions, rectangle, position et vitesse sont contrôlés', () => {
  const mutations = [
    o => { o.camera.yaw = NaN; }, o => { o.camera.pos.pop(); },
    o => { o.tailleToile[0] /= 2; }, o => { o.rectangleToile[3] /= 2; },
    o => { o.joueur.v += 1; },
  ];
  for (const modifier of mutations) {
    const r = pilote(); modifier(r.images[0].observation);
    assert.equal(verifierRapportCiel(r, optionsPilote).valide, false);
  }
});

test('deux côtés identiques dans une mauvaise vue, un autre circuit ou palier échouent', () => {
  for (const modifier of [o => { o.vue = 'cockpit'; }, o => { o.circuit = 'marseille'; }, o => { o.profil = 'low'; }]) {
    const r = pilote(); changerDeuxCotes(r, 'jour-poursuite-p1', modifier);
    assert.equal(verifierRapportCiel(r, optionsPilote).valide, false);
  }
});

test('Auto accepte chaque palier résolu, les qualités manuelles imposent leur palier', () => {
  for (const profil of ['low', 'medium', 'high']) {
    const r = complement(); changerDeuxCotes(r, 'qualite-auto', o => { o.profil = profil; o.profilComplet = profilResolu(profil, 'auto'); });
    assert.equal(verifierRapportCiel(r, optionsComplement).valide, true);
  }
  for (const scenario of ['qualite-low', 'qualite-medium']) {
    const r = complement(); changerDeuxCotes(r, scenario, o => { o.profil = 'high'; });
    assert.equal(verifierRapportCiel(r, optionsComplement).valide, false);
  }
});

test('un même palier high peut masquer des réglages internes différents selon gpuModeste', () => {
  const normal = profilResolu('high'), modeste = profilResolu('high', 'high', true);
  assert.equal(normal.palier, modeste.palier);
  assert.notEqual(normal.rendu.msaa, modeste.rendu.msaa);
  assert.notEqual(normal.rendu.shadowMapScale, modeste.rendu.shadowMapScale);
  assert.notEqual(normal.effets.reflets, modeste.effets.reflets);
  const r = pilote(), apres = r.images.find(i => i.variante === 'apres').observation;
  apres.profilComplet = modeste; apres.gpuModeste = true;
  const verdict = verifierRapportCiel(r, optionsPilote);
  assert.equal(verdict.valide, false);
  assert.ok(verdict.erreurs.some(e => e.endsWith(': profilComplet')));
  assert.ok(verdict.erreurs.some(e => e.endsWith(': gpuModeste')));
});

test('le profil complet et gpuModeste sont stricts, y compris les champs imbriqués et valeurs identiquement invalides', () => {
  for (const modifier of [
    o => { o.profilComplet.rendu.shadowMapScale = 1; },
    o => { o.profilComplet.secondaires.retroviseurs.hz = 15; },
    o => { o.profilComplet.groundCover.density[0] += 1; },
    o => { o.gpuModeste = true; },
  ]) {
    const r = pilote(); modifier(r.images[0].observation);
    assert.equal(verifierRapportCiel(r, optionsPilote).valide, false);
  }
  for (const modifier of [
    o => { delete o.profilComplet; }, o => { delete o.gpuModeste; },
    o => { o.profilComplet = {}; }, o => { delete o.profilComplet.effets.reflets; },
    o => { o.profilComplet.rendu.bloomThreshold[0] = NaN; },
    o => { o.profilComplet.qualite = 'auto'; }, o => { o.gpuModeste = 'false'; },
  ]) {
    const r = pilote(); changerDeuxCotes(r, 'jour-poursuite-p1', modifier);
    assert.equal(verifierRapportCiel(r, optionsPilote).valide, false);
  }
});

test('les profils internes historiques absents limitent la portée sans inventer une égalité complète', () => {
  const r = pilote();
  for (const im of r.images) { delete im.observation.profilComplet; delete im.observation.gpuModeste; }
  assert.equal(verifierRapportCiel(r, optionsPilote).valide, false);
  const historique = verifierRapportCiel(r, optionsPilote, { historique: true });
  assert.equal(historique.valide, true); assert.equal(historique.observationsCompletes, false);
  assert.equal(historique.limites.length, 1);
  assert.match(historique.limites[0], /profil résolu complet, gpuModeste non consignés/);
  r.images[0].observation.profilComplet = profilResolu('high');
  assert.equal(verifierRapportCiel(r, optionsPilote, { historique: true }).valide, false);
  for (const im of r.images) im.observation.profilComplet = {};
  assert.equal(verifierRapportCiel(r, optionsPilote, { historique: true }).valide, false);
});

test('deux images au même mauvais instant ne valident pas un point du cycle', () => {
  const r = complement();
  changerDeuxCotes(r, 'cycle-134', o => { o.horloge = 0; o.tempsRendu = -1 / 120; });
  assert.equal(verifierRapportCiel(r, optionsComplement).valide, false);
});

test('J2 exige son cockpit, sa caméra et sa présence réelle dans le rapport', () => {
  const r = complement();
  changerDeuxCotes(r, 'partage-haut-bas', o => { o.secondaires[0].vue = 'poursuite'; });
  assert.equal(verifierRapportCiel(r, optionsComplement).valide, false);
  for (const modifier of [o => { o.secondaires = []; }, o => { o.secondaires[0].camera.pos[0] += 1; }]) {
    const q = complement(); modifier(q.images.find(i => i.scenario === 'partage-haut-bas').observation);
    assert.equal(verifierRapportCiel(q, optionsComplement).valide, false);
  }
});

test('les anciennes observations absentes restent des limites, sans qualification J2 inventée', () => {
  const r = complement(); for (const im of r.images) delete im.observation.secondaires;
  assert.equal(verifierRapportCiel(r, optionsComplement).valide, false);
  const historique = verifierRapportCiel(r, optionsComplement, { historique: true });
  assert.equal(historique.valide, true); assert.equal(historique.observationsCompletes, false);
  assert.equal(historique.limites.filter(l => l.includes('J2')).length, 2);
  changerDeuxCotes(r, 'vue-tele', o => { o.vue = 'poursuite'; });
  assert.equal(verifierRapportCiel(r, optionsComplement, { historique: true }).valide, false);
});

test('le démarrage Chrome attend une page après les listes temporairement vides et reste borné', async () => {
  let appels = 0;
  const page = { type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1/test' };
  assert.equal(await attendrePageChrome(async () => ++appels < 3 ? [] : [page], 1000), page);
  assert.equal(appels, 3);
  await assert.rejects(attendrePageChrome(async () => [], 1), /cible de page Chrome absente/);
});
