import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/botanique.js';
import '../src/forets.js';
import '../src/forets-octa.js';
import '../src/ombres.js';

const {foretsOcta} = globalThis.BITUME;
const L = foretsOcta.lumiere;

test('seuilImposteur — variantes 0 à 3', () => {
  assert.equal(L.seuilImposteur(0), 135);
  assert.equal(L.seuilImposteur(1), 143);
  assert.equal(L.seuilImposteur(2), 151);
  assert.equal(L.seuilImposteur(3), 159);
});

test('poidsImposteur — valeurs ponctuelles', () => {
  // variante 0 : seuil 135, bande 20 → demi-bande 10
  assert.equal(L.poidsImposteur(124, 0), 0);
  assert.equal(L.poidsImposteur(135, 0), 0.5);
  assert.equal(L.poidsImposteur(146, 0), 1);
  assert.equal(L.poidsImposteur(0, 0), 0);
  assert.equal(L.poidsImposteur(400, 0), 1);
  // autres variantes : au seuil → 0.5
  assert.equal(L.poidsImposteur(143, 1), 0.5);
  assert.equal(L.poidsImposteur(151, 2), 0.5);
  assert.equal(L.poidsImposteur(124, 2), 0);
  assert.equal(L.poidsImposteur(162, 2), 1);
});

test('poidsImposteur — monotonie et bornes [0,1]', () => {
  for (let v = 0; v <= 2; v++) {
    let prec = -1;
    for (let d = 0; d <= 300; d += 0.5) {
      const p = L.poidsImposteur(d, v);
      assert.ok(p >= prec, `décroissance v=${v} d=${d}`);
      assert.ok(p >= 0 && p <= 1, `hors bornes v=${v} d=${d} → ${p}`);
      prec = p;
    }
  }
});

test('poidsRendu — dur ou interpolé selon msaa', () => {
  // sans msaa : exactement 0 ou 1 sur la plage testée
  for (let d = 100; d <= 200; d += 0.5) {
    for (let v = 0; v <= 2; v++) {
      const r = L.poidsRendu(d, v, false);
      assert.ok(r === 0 || r === 1, `pas binaire v=${v} d=${d} → ${r}`);
    }
  }
  // avec msaa : interpolation douce
  assert.equal(L.poidsRendu(135, 0, true), 0.5);
  // sans msaa : dur au seuil
  assert.equal(L.poidsRendu(135, 0, false), 1);
  assert.equal(L.poidsRendu(134.9, 0, false), 0);
});

test('TEINTES — structure et compensationTeinte', () => {
  assert.deepStrictEqual(L.TEINTES, [[3.4, 4.6, 3.4], [2.7, 3.45, 2.7], [2, 2.3, 2]]);
  assert.strictEqual(L.compensationTeinte(2), L.TEINTES[2]);
  // hors plage → repli sur TEINTES[2]
  assert.strictEqual(L.compensationTeinte(9), L.TEINTES[2]);
});

test('appliquerTeinte — mutation en place et bornage', () => {
  const c = [.5, .5, .5];
  const r = L.appliquerTeinte(c, 0);
  assert.strictEqual(r, c); // même instance, aucune allocation
  assert.ok(Math.abs(r[0] - (.5 + 3.4 / 255)) < 1e-9);
  assert.ok(Math.abs(r[1] - (.5 + 4.6 / 255)) < 1e-9);
  assert.ok(Math.abs(r[2] - (.5 + 3.4 / 255)) < 1e-9);
  // bornage : valeur basse remontée à 0, haute plafonnée à 1
  const b = L.appliquerTeinte([0, 1, .5], 2);
  assert.ok(Math.abs(b[0] - 2 / 255) < 1e-9);
  assert.equal(b[1], 1);
  assert.ok(Math.abs(b[2] - (.5 + 2 / 255)) < 1e-9);
});

test('WGSL_POIDS et assemblerPoids', () => {
  assert.equal(L.WGSL_POIDS,
    'fn poids(d: f32, seuil: f32) -> f32 { return clamp((d - seuil) / 20.0 + 0.5, 0.0, 1.0); }');
  assert.equal(L.assemblerPoids(1), L.WGSL_POIDS);
  assert.ok(L.assemblerPoids(0).includes('select(0.0, 1.0, d >= seuil)'));
});

const {ombres} = globalThis.BITUME;

test('porteeOmbre — valeurs ponctuelles et bornage', () => {
  assert.equal(ombres.porteeOmbre(0), 155);
  assert.equal(ombres.porteeOmbre(1), 163);
  assert.equal(ombres.porteeOmbre(2), 171);
  assert.equal(ombres.porteeOmbre(-4), 155);
  assert.equal(ombres.porteeOmbre(7), 171);
});

test('porteeOmbre — alignement avec seuilImposteur + 20', () => {
  for (let v = 0; v <= 2; v++) {
    assert.equal(ombres.porteeOmbre(v), L.seuilImposteur(v) + 20);
  }
});

test('porteeVegetation — cas limites et sélection', () => {
  assert.equal(ombres.porteeVegetation([]), 0);
  assert.equal(ombres.porteeVegetation(null), 0);
  assert.equal(ombres.porteeVegetation([{mat: 27}]), 0);
  assert.equal(ombres.porteeVegetation([{typeForet: 0, varianteForet: 2}, {typeForet: 2, varianteForet: 0}]), 171);
  assert.equal(ombres.porteeVegetation([{typeForet: 1, varianteForet: 1}]), 163);
});

test('reglages.gainImposteur', () => {
  assert.equal(ombres.reglages.gainImposteur, 0.94);
});
