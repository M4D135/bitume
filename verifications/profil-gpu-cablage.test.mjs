import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(fileURLToPath(new URL('../src/mesures.js', import.meta.url)), 'utf8');
const zoneGpu = source.slice(source.indexOf('function lireGpu(rendu) {'), source.indexOf('function arretGpu() {'));

test('la zone GPU de mesures.js ne rappelle plus rendu.profile()', () => {
  assert.equal(zoneGpu.includes('rendu.profile('), false);
});

test('mesures.js demarre le profilage via la sonde', () => {
  assert.equal(source.includes('const probe = B.probeGpu;'), true);
  assert.equal(source.includes('if (probe) { probe.demarrer(rendu); }'), true);
});

test('la sonde est bien exposee par src/probeGpu.js', async () => {
  await import('../src/probeGpu.js');
  const P = globalThis.BITUME.probeGpu;
  assert.equal(typeof P.demarrer, 'function');
  assert.equal(P.mode(), 'aucun');
});

test('mesures.js arrete le profilage via la sonde', () => {
  assert.equal(source.includes('if (probe) { probe.arreter(); }'), true);
});

test('mesures.js reinitialise la sonde', () => {
  assert.equal(source.includes('if (B.probeGpu) { B.probeGpu.reinitialiser(); }'), true);
});

test('la sonde sait s arreter et se reinitialiser', async () => {
  await import('../src/probeGpu.js');
  const P = globalThis.BITUME.probeGpu;
  let dernier = null;
  const rendu = { setProfiling(v) { dernier = v; } };
  P.reinitialiser();
  P.demarrer(rendu);
  assert.equal(P.arreter(), false);
  assert.equal(dernier, false);
  P.reinitialiser();
  assert.equal(P.mode(), 'aucun');
  assert.equal(P.sonde.appels, 0);
});
