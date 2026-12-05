import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Les deux mains posées sur la jante : les matrices de phalanges doivent rester
// finies et reproductibles d’une pose à l’autre, sans modèle importé.
test('les deux mains en position de conduite sur la monoplace donnent des phalanges finies', async () => {
  const source = await readFile(new URL('../src/voiture.js', import.meta.url), 'utf8');
  assert.equal(source.includes('voiture205'), false, 'plus de référence au modèle 205');
  const B = globalThis.BITUME;
  delete B.voiture205;
  await import('../src/voiture.js');
  const M = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const mod = B.habitacle ?? B.cockpit;
  const e = {}, sortie = [], ev = { p: [0, 0, 0] };
  B.poserBrasConduite(e, mod, M, ev, sortie, false, 0, { passage: 1 });
  assert.ok(sortie.length > 0, 'aucun objet produit');
  for (const o of sortie) {
    for (let k = 0; k < 9; k++) assert.ok(Number.isFinite(o.r[k]), `matrice non finie en ${k}`);
    for (let k = 0; k < 3; k++) assert.ok(Number.isFinite(o.p[k]), `position non finie en ${k}`);
  }
  const e2 = {}, sortie2 = [], ev2 = { p: [0, 0, 0] };
  B.poserBrasConduite(e2, mod, M, ev2, sortie2, false, 0, { passage: 1 });
  assert.equal(sortie2.length, sortie.length);
  for (let i = 0; i < sortie.length; i++)
    assert.deepEqual(Array.from(sortie2[i].r), Array.from(sortie[i].r), `phalange ${i} modifiée`);
});
