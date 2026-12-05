import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Aucune pose de bras ne doit dépendre d’un modèle importé : le module se charge
// sans B.voiture205 et le code ne contient plus de levier importé.
test('aucune pose de bras ne dépend d’un modèle importé', async () => {
  const source = await readFile(new URL('../src/voiture.js', import.meta.url), 'utf8');
  for (const motif of ['voiture205', 'poserAvantBras205', 'priseLevier', 'pommeau'])
    assert.equal(source.includes(motif), false, `reste : ${motif}`);
  const B = globalThis.BITUME;
  delete B.voiture205;
  await import('../src/voiture.js');
  assert.equal(B.voiture205, undefined, 'le modèle importé ne doit pas réapparaître');
  const M = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const e = {}, sortie = [], ev = { p: [0, 0, 0] };
  B.poserBrasConduite(e, B.habitacle ?? B.cockpit, M, ev, sortie, false, 0, { passage: 1 });
  for (const o of sortie) for (let k = 0; k < 9; k++) assert.ok(Number.isFinite(o.r[k]));
});
