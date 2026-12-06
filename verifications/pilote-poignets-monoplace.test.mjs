import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { preparerBanc } from '../tools/qualification/pilote-thorax.mjs';

// Les deux mains posées sur la jante : les poses des bras et des gants doivent rester
// finies et reproductibles d'une pose à l'autre, sans modèle importé.
test('les deux mains en position de conduite sur la monoplace donnent des phalanges finies', async () => {
  const source = await readFile(new URL('../src/voiture.js', import.meta.url), 'utf8');
  assert.equal(source.includes('voiture205'), false, 'plus de référence au modèle 205');
  const { V, modele, contexte } = preparerBanc();
  assert.equal(contexte.BITUME.voiture205, undefined, 'le modèle importé ne doit pas réapparaître');
  const ev = { p: [0, 0, 0], cap: 0, tangage: 0, roulis: 0, braquage: 0, roule: 0, v: 20,
    pilote: { volant: 0, rapportAvant: 2, rapport: 3, passage: 1 } };
  const sortie = [];
  V.poser(modele, ev, sortie, { detail: 'complet' });
  assert.ok(sortie.length > 0, 'aucun objet produit');
  const R = modele.objetsRendu.pilote;
  const instantané = () => {
    const liste = [];
    for (const v of R.variantes) for (const p of v.pieces)
      if (/^(gant|bras|avant-bras|manche-joint|coude|epaule)-/.test(p.role))
        liste.push(Array.from(p.objet.p).concat(Array.from(p.objet.r)));
    return liste;
  };
  const premier = instantané();
  assert.ok(premier.length > 0, 'aucune phalange produite');
  for (const poses of premier)
    for (const v of poses) assert.ok(Number.isFinite(v), 'position ou matrice non finie');
  V.poser(modele, ev, sortie, { detail: 'complet' });
  assert.deepEqual(instantané(), premier, 'phalange modifiée entre deux poses identiques');
});