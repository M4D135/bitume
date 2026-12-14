import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/reflet-route-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/reflet-route-c.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), document: undefined, window: undefined,
    performance: Object.freeze({ now: interdit('performance.now') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['reflet-route-c', 'temoin']);
  const api = contexte.BITUME.poste['reflet-route-c'];
  assert.deepEqual(Object.keys(api).sort(), ['film', 'rugosite']);
  return api;
}
const niveaux = [0, .05, .15, .35, .5, .67, .85, 1];
const bornes = (n, a, b) => assert.ok(Number.isFinite(n) && n >= a && n <= b, String(n));
function grille(fn) {
  for (let i = 0; i < 50; i++) for (let j = 0; j < 42; j++) {
    fn(i * .431 - 8.3, j * .217 - 4.1);
  }
}

test('registre autonome, taille et fonctions scalaires', () => {
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Date|document|window|fetch|Image|require|import|export)\b|Math\s*\.\s*random/);
  const { film, rugosite } = charger();
  assert.equal(typeof film(0, 0, .5), 'number');
  assert.equal(typeof rugosite(0, 0, .5), 'number');
});

test('valeurs finies, bornes, sec et saturation monotone', () => {
  const { film, rugosite } = charger();
  grille((x, z) => {
    let fp = 0, rp = 1;
    for (const m of niveaux) {
      const f = film(x, z, m), r = rugosite(x, z, m);
      bornes(f, 0, 1); bornes(r, .075, .95);
      assert.ok(f >= fp - 1e-12 && r <= rp + 1e-12);
      if (m === 0) { assert.equal(f, 0); bornes(r, .71, .95); }
      fp = f; rp = r;
    }
  });
  for (const x of [NaN, Infinity, -Infinity, undefined, null, 1e308, -1e308]) {
    for (const z of [0, NaN, -Infinity, 1e308]) {
      for (const m of [NaN, undefined, Infinity, -1, 0, .5, 1, 2]) {
        bornes(film(x, z, m), 0, 1); bornes(rugosite(x, z, m), .075, .95);
      }
    }
  }
  assert.equal(film(1, 2, 2), film(1, 2, 1));
  assert.equal(film(1, 2, -1), 0);
  assert.equal(rugosite(NaN, NaN, NaN), rugosite(0, 0, 0));
});

test('plaques sèches et humides, traînées longitudinales et microrelief', () => {
  const { film, rugosite } = charger();
  let n = 0, sec = 0, plein = 0, dx = 0, dz = 0, grain = 0, moyen = 0;
  let tresHumide = 0, secR = 0, humideR = 0;
  grille((x, z) => {
    const f = film(x, z, .5);
    n++; sec += f < .1; plein += f > .85;
    dx += Math.abs(film(x + .35, z, .5) - f);
    dz += Math.abs(film(x, z + .35, .5) - f);
    grain += Math.abs(rugosite(x + .009, z, 0) - rugosite(x, z, 0));
    moyen += f; tresHumide += film(x, z, 1);
    secR += rugosite(x, z, 0); humideR += rugosite(x, z, 1);
  });
  bornes(sec / n, .12, .65); bornes(plein / n, .04, .40);
  assert.ok(dz > dx * 1.12, 'plus de variation transversale que longitudinale');
  assert.ok(grain / n > .015, 'granulat perceptible au centimètre');
  bornes(moyen / n, .20, .60); assert.ok(tresHumide / n > .85);
  assert.ok(humideR < .40 * secR);
});

test('continuité spatiale et en humidité, y compris aux joints de bruit', () => {
  const { film, rugosite } = charger();
  const epsilon = 1e-6;
  grille((x, z) => {
    for (const fn of [film, rugosite]) {
      for (const m of [.15, .5, .85]) {
        const v = fn(x, z, m);
        assert.ok(Math.abs(fn(x + epsilon, z, m) - v) < .001);
        assert.ok(Math.abs(fn(x, z + epsilon, m) - v) < .001);
        assert.ok(Math.abs(fn(x, z, m + epsilon) - v) < .0001);
      }
    }
  });
  for (const fn of [film, rugosite]) for (const x of [-10, -1, 0, 1, 10]) {
    assert.ok(Math.abs(fn(x - epsilon, 0, .5) - fn(x + epsilon, 0, .5)) < .001);
  }
});

test('déterminisme indépendant de l’ordre des appels et de la VM', () => {
  const a = charger(), b = charger();
  function empreinte(api) {
    const h = createHash('sha256');
    grille((x, z) => {
      for (const m of niveaux) h.update(JSON.stringify([api.film(x, z, m), api.rugosite(x, z, m)]));
    });
    return h.digest('hex');
  }
  const attendu = empreinte(a);
  a.rugosite(987.654, -321.987, .321); a.film(-455, 8, .97);
  assert.equal(empreinte(a), attendu);
  assert.equal(empreinte(b), attendu);
});
