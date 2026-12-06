// Sonde de profil GPU (S5, David 6/12) : le moteur WebGPU ne connaît que setProfiling/getProfiling.
// src/mesures.js ne doit jamais appeler l'ancien rendu.profile() (WebGL2, absent de FERRO WebGPU), et doit
// piloter setProfiling(true/false) à l'ouverture, à la fermeture et à la réouverture du volet. Sans horodatage
// disponible, le temps GPU reste N/D : on coupe proprement (arretGpu), on ne fabrique rien.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function chargerMesures() {
  const contexte = vm.createContext({ performance: { now: () => 100 } });
  vm.runInContext(readFileSync(new URL('../src/mesures.js', import.meta.url), 'utf8'), contexte);
  return contexte.BITUME.mesures;
}

// Un moteur WebGPU qui espionne les deux API : profile (l'ancienne, qu'il ne faut jamais appeler) et
// setProfiling/getProfiling (la courante). Le spy compte chaque appel des deux côtés.
function moteurWebGPU() {
  const spy = { profile: 0, setProfiling: [] };
  let samples = [];
  const rendu = {
    stats: { drawCalls: 1, triangles: 1, gpuTimingAvailable: true, gpuTimeMs: null },
    profile() { spy.profile++; return { gpu: true, history: [{ valid: true, queries: 1, completed: 1, gpu: { world: 4 } }] }; },
    async setProfiling(enabled) { spy.setProfiling.push(enabled); samples = []; return { enabled }; },
    getProfiling() { return { samples }; }
  };
  return { rendu, spy, push: ms => { samples.push(ms); rendu.stats.gpuTimeMs = ms; } };
}

const attendre = () => new Promise(resolve => setImmediate(resolve));

test('ouvrir le volet allume le chronomètre WebGPU sans jamais appeler rendu.profile()', async () => {
  const m = chargerMesures();
  const { rendu, spy } = moteurWebGPU();
  m.afficher(true, rendu);
  await attendre();
  assert.deepEqual(spy.setProfiling, [true], 'l’ouverture appelle setProfiling(true)');
  assert.equal(spy.profile, 0, 'rendu.profile n’est jamais appelé');
});

test('fermer le volet éteint le chronomètre, toujours sans rendu.profile()', async () => {
  const m = chargerMesures();
  const { rendu, spy } = moteurWebGPU();
  m.afficher(true, rendu); await attendre();
  m.afficher(false, rendu); await attendre();
  assert.deepEqual(spy.setProfiling, [true, false], 'la fermeture appelle setProfiling(false)');
  assert.equal(spy.profile, 0);
});

test('rouvrir le volet après l’avoir fermé (réinitialisation) rallume le chronomètre', async () => {
  const m = chargerMesures();
  const { rendu, spy } = moteurWebGPU();
  m.afficher(true, rendu); await attendre();
  m.afficher(false, rendu); await attendre();
  m.afficher(true, rendu); await attendre();
  assert.deepEqual(spy.setProfiling, [true, false, true], 'la réouverture rallume : setProfiling(true) de nouveau');
  assert.equal(spy.profile, 0);
});

test('chrono(true/false) pilote setProfiling et la lecture WebGPU, sans rendu.profile()', async () => {
  const m = chargerMesures();
  const { rendu, spy, push } = moteurWebGPU();
  m.afficher(true, rendu); await attendre();
  spy.setProfiling.length = 0;
  m.chrono(false, rendu); await attendre();
  assert.deepEqual(spy.setProfiling, [false], 'chrono(false) : setProfiling(false)');
  m.chrono(true, rendu); await attendre();
  assert.deepEqual(spy.setProfiling, [false, true], 'chrono(true) : setProfiling(true)');
  push(4);
  const v = m.lire(rendu);
  assert.equal(v.gpuMs, 4, 'la mesure WebGPU est lue depuis l’horodatage du moteur');
  assert.equal(v.gpuPasses, null, 'aucune passe inventée côté WebGPU');
  assert.equal(spy.profile, 0, 'rendu.profile n’est jamais appelé, même en lecture');
});

test('un moteur sans setProfiling est coupé proprement, sans rendu.profile()', () => {
  const m = chargerMesures();
  let profileAppels = 0;
  const rendu = { stats: { drawCalls: 1, triangles: 1 }, profile() { profileAppels++; return { gpu: true, history: [] }; } };
  m.afficher(true, rendu);
  const v = m.lire(rendu);
  m.afficher(false, rendu);
  assert.equal(profileAppels, 0, 'sans setProfiling, on coupe sans jamais appeler rendu.profile()');
  assert.equal(v.gpu, false); assert.equal(v.gpuValide, false); assert.equal(v.gpuMs, null);
  assert.equal(m.etat.gpu, false);
});