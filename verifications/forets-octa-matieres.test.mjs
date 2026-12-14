import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/botanique.js';
import '../src/forets.js';
import '../src/forets-octa.js';

const {forets, foretsOcta} = globalThis.BITUME;

function parcelle(typeForet, varianteForet, x, nu = false) {
  return forets.rehydrater({
    foret: true, typeForet, varianteForet, nu, lisiere: typeForet === 0,
    centre: [x, 8, 24], rayon: 32, objets: [], loin: [],
    semisProgressif: {semis: new Float32Array([
      x, 8, 24, .12, .37, -.08, 26, 13, 30, .15, .28, .085
    ])}
  });
}

function verifierMatieres(bois, feuilles, original) {
  assert.ok(bois.length > 0 && feuilles.length > 0);
  assert.equal(bois.length + feuilles.length, original.length);
  assert.deepEqual(bois, original.filter(objet => Math.floor(objet.mat)===26));
  assert.deepEqual(feuilles, original.filter(objet => objet.mat === 27));
}

test('les lots octa conservent les objets proches, lointains et d’ombre, et les indices existants', () => {
  const feuillu = parcelle(0, 0, 24);
  const hiver = parcelle(0, 1, 150, true);
  const sapin = parcelle(2, 2, 260);
  const decor = {lots: Object.freeze([{objets: []}, feuillu, hiver, {objets: []}, sapin])};
  const prairie = {prairieProche: true, objets: []};
  const originaux = Object.freeze([...decor.lots, prairie]);
  const lots = foretsOcta.lotsPrincipaux(decor, originaux);

  assert.equal(lots.length, originaux.length + 2);
  for (const i of [0, 2, 3, 5]) assert.strictEqual(lots[i], originaux[i]);
  assert.ok(hiver.preparerLoin().length > 0);
  assert.ok(hiver.preparerLoin().every(objet => Math.floor(objet.mat)===26));

  for (const [indice, couronne] of [[1, originaux.length], [4, originaux.length + 1]]) {
    const original = originaux[indice], bois = lots[indice], feuilles = lots[couronne];
    for (const morceau of [bois, feuilles]) assert.deepEqual(morceau.centre, original.centre);
    const proche = original.preparerDetail();
    const procheBois = bois.preparerDetail(), procheFeuilles = feuilles.preparerDetail();
    assert.deepEqual(procheBois.objets, proche.objets);
    assert.deepEqual(procheFeuilles.objets, []);
    verifierMatieres(procheBois.loin, procheFeuilles.loin, proche.loin);
    verifierMatieres(bois.preparerLoin(), feuilles.preparerLoin(), original.preparerLoin());
    verifierMatieres(bois.objetsOmbreLointaine(), feuilles.objetsOmbreLointaine(),
      original.objetsOmbreLointaine());
  }
});
