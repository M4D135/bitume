import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('../src/probeGpu.js');
const P = globalThis.BITUME.probeGpu;

test('interface de la sonde', () => {
  for (const nom of ['sonde', 'detecter', 'demarrer', 'arreter', 'reinitialiser', 'mode']) {
    assert.equal(typeof P[nom] !== 'undefined', true);
  }
});

test('profile expose : on utilise rendu.profile()', () => {
  P.reinitialiser();
  let nbProfile = 0; let nbSet = 0;
  const rendu = { profile() { nbProfile += 1; }, setProfiling() { nbSet += 1; } };
  assert.equal(P.demarrer(rendu), true);
  assert.equal(P.mode(), 'profile');
  assert.equal(nbProfile, 1);
  assert.equal(nbSet, 0);
  P.demarrer(rendu);
  assert.equal(nbProfile, 2);
  P.arreter();
  assert.equal(P.sonde.actif, false);
  assert.equal(nbSet, 0);
});

test('pas de profile : on bascule sur setProfiling', () => {
  P.reinitialiser();
  let dernier = null; let nb = 0;
  const rendu = { setProfiling(v) { dernier = v; nb += 1; } };
  assert.equal(P.mode(), 'aucun');
  P.demarrer(rendu);
  assert.equal(P.mode(), 'setProfiling');
  assert.equal(dernier, true);
  assert.equal(nb, 1);
  P.demarrer(rendu);
  assert.equal(nb, 1);
  assert.equal(P.arreter(), false);
  assert.equal(dernier, false);
  assert.equal(nb, 2);
  P.demarrer(rendu);
  assert.equal(nb, 3);
  assert.equal(dernier, true);
});

test('moteur sans API de profilage : aucun appel, aucune exception', () => {
  P.reinitialiser();
  const rendu = {};
  assert.equal(P.demarrer(rendu), false);
  assert.equal(P.mode(), 'aucun');
  assert.equal(P.sonde.actif, false);
  assert.equal(P.sonde.appels, 0);
  assert.equal(P.arreter(), false);
});

test('changement de rendu : la sonde re-detecte', () => {
  P.reinitialiser();
  let a = 0; let b = 0; let valeurB = null;
  const renduA = { profile() { a += 1; } };
  const renduB = { setProfiling(v) { b += 1; valeurB = v; } };
  P.demarrer(renduA);
  assert.equal(P.mode(), 'profile');
  P.demarrer(renduB);
  assert.equal(P.mode(), 'setProfiling');
  assert.equal(a, 1);
  assert.equal(b, 1);
  assert.equal(valeurB, true);
  assert.equal(P.sonde.rendu, renduB);
});

test('10000 allers-retours : meme objet sonde, compteurs exacts', () => {
  P.reinitialiser();
  let nb = 0;
  const rendu = { profile() { nb += 1; } };
  const s = P.sonde;
  for (let i = 0; i < 10000; i += 1) {
    assert.equal(typeof P.demarrer(rendu), 'boolean');
    P.arreter();
  }
  assert.strictEqual(P.sonde, s);
  assert.equal(nb, 10000);
  assert.equal(P.sonde.appels, 10000);
});
