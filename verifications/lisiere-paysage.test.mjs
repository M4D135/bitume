import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const sujets = Array.from({ length: 14 }, (_, i) => ({
  x: 2 + i * 2, z: 8, y: i === 1 ? 36 : 5, graine: Math.imul(i + 1, 0x9e3779b1) >>> 0,
  cap: .42, echelle: 1, essence: 'chene', rang: 0
}));
const tri = [[[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]];
const poste = {
  arbres: { creer: () => ['tronc', 'or'].map(nom => ({ nom, tri, mat: 26.375, couleur: [.35, .29, .13] })) },
  lisiere: { planter: () => sujets.slice() }
};
const BITUME = { poste, saisons: { teinte: (s, nom, c) => c } };
runInNewContext(readFileSync(new URL('../src/lisiere-route.js', import.meta.url), 'utf8'), { BITUME, FRender: { forme() {} } });
function planter(id) {
  const c = { theme: 'foret', n: 2, pas: 2, largeur: 8, x: [0, 2], y: [0, 0], z: [0, 0], graine: 11 };
  return BITUME.lisiereRoute.construire(c, { liste: [], sol: () => 0 }, [], {}, {}, { id }, 'low');
}
test('Lisière déterministe, mêmes racines et même port aux trois distances', () => {
  const lots = planter('automne');
  assert.deepEqual(lots, planter('automne'));
  assert.equal(lots.length, 1);
  const [lot] = lots;
  assert.equal(lot.objets.length, sujets.length * 2);
  assert.equal(lot.observe.niveaux.length, 2);
  assert.ok(new Set(lot.objets.map(o => o.s[1])).size > 10);
  assert.ok(new Set(lot.objets.map(o => o.r[0])).size > 10);
  const ete = planter('ete')[0];
  for (const [i, a] of sujets.entries()) {
    const bois = lot.objets[i * 2], feuilles = lot.objets[i * 2 + 1];
    assert.deepEqual([...bois.p], [a.x, a.y - .12, a.z]);
    assert.deepEqual(bois.color, ete.objets[i * 2].color);
    assert.notDeepEqual(feuilles.color, ete.objets[i * 2 + 1].color);
    assert.equal(feuilles.mat, 27.125);
    for (const niveau of [lot.objets, ...lot.observe.niveaux, ete.objets]) {
      for (const o of niveau.slice(i * 2, i * 2 + 2)) {
        for (const cle of ['p', 's', 'r']) assert.deepEqual(o[cle], bois[cle]);
        assert.ok(o.s.every(t => t > 0) && o.color.every(t => t >= 0));
      }
    }
    for (const y of [bois.p[1], bois.p[1] + bois.s[1] * 16])
      assert.ok(Math.hypot(a.x - lot.centre[0], y - lot.centre[1], a.z - lot.centre[2]) < lot.rayon);
  }
  assert.equal(planter('hiver').length, 0);
});
