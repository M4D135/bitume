// Vérification du retrait de la forme ’pilote-buste-205’ et de la trace du module importé.
// Aucune simulation : on ne fait que lire le dictionnaire des formes une fois le module chargé.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Nombre de triangles du buste de la monoplace, mesuré avant le retrait : la branche supprimée
// ne doit pas l’avoir modifié.
const FACES_BUSTE_ATTENDUES = 224;

const B = await import('../src/voiture.js').then(() => globalThis.BITUME);
const FORMES = B.voiture.FORMES;

describe('pilote-buste-205', () => {
  it('n’existe plus dans FORMES', () => {
    assert.ok(!Object.prototype.hasOwnProperty.call(FORMES, 'pilote-buste-205'),
      'la clé pilote-buste-205 a disparu du dictionnaire des formes');
  });

  it('le buste de la monoplace est intact', () => {
    const buste = FORMES['pilote-buste'];
    assert.ok(Array.isArray(buste) && buste.length > 0, 'la forme pilote-buste est construite');
    assert.equal(buste.length, FACES_BUSTE_ATTENDUES,
      'même nombre de triangles que la valeur mesurée avant le changement');
    for (const t of buste) assert.equal(t.length, 6, 'chaque élément reste un triangle');
  });

  it('aucune clé de FORMES ne porte le jet 205', () => {
    const jets = Object.keys(FORMES).filter(k => k.indexOf('205') !== -1);
    assert.deepEqual(jets, [], 'aucun vestige du module src/voiture-205.js dans FORMES');
  });
});
