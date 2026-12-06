import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { preparerBanc } from '../tools/qualification/pilote-thorax.mjs';

// Aucune pose de bras ne doit dépendre d'un modèle importé : le module se charge
// sans B.voiture205 et le code ne contient plus de levier importé ni de branche
// « véhicule importé » (volant, balais, conducteur et glaces propres au modèle).
test('aucune pose de bras ne dépend d’un modèle importé', async () => {
  const source = await readFile(new URL('../src/voiture.js', import.meta.url), 'utf8');
  for (const motif of ['voiture205', 'poserAvantBras205', 'priseLevier', 'poserBrasConduite',
    'mod.vehicule', 'mod.balais', 'mod.conducteur', 'mod.sansRetro'])
    assert.equal(source.includes(motif), false, `reste : ${motif}`);
  const { V, modele, contexte } = preparerBanc();
  assert.equal(contexte.BITUME.voiture205, undefined, 'le modèle importé ne doit pas réapparaître');
  const ev = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 20,
    pilote: { volant: 0, rapportAvant: 2, rapport: 3, passage: 1 } };
  const etat = { regime: 9000, volant: 0, rapport: 3, kmh: 120, passage: 1, rapportAvant: 2,
    derriere: [], ciel: [.66, .77, .88], brume: [.62, .70, .76] };
  for (const vue of ['poser', 'cockpit']) {
    const sortie = [];
    if (vue === 'poser') V.poser(modele, ev, sortie, { detail: 'complet' });
    else V.cockpit(modele, ev, sortie, etat);
    assert.ok(sortie.length > 0, vue + ' : aucun objet produit');
    for (const o of sortie) {
      for (let k = 0; k < o.r.length; k++) assert.ok(Number.isFinite(o.r[k]), vue + ' : matrice non finie');
      for (let k = 0; k < o.p.length; k++) assert.ok(Number.isFinite(o.p[k]), vue + ' : position non finie');
    }
  }
});