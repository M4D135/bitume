import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/taches-lumiere-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/taches-lumiere-a.js' });
const nom = 'taches-lumiere-a';
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
    Array: interdit('Array'), Float32Array: interdit('Float32Array'),
    Float64Array: interdit('Float64Array'), Map: interdit('Map'), Set: interdit('Set')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste[nom]), ['eclat']);
  return contexte.BITUME.poste[nom].eclat;
}

function echantillon(fn) {
  const valeurs = [];
  for (let i = 0; i < 80; i++) for (let j = 0; j < 42; j++) {
    valeurs.push(fn(i * .317 - 13, j * .283 - 6, i * .013, .72));
  }
  return valeurs;
}

test('effet autonome, budget de 14 Ko, évaluation scalaire sans allocation explicite', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof charger(), 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|Math\s*\.\s*random/);
  // Les seules accolades d'objet et crochets hors expressions sont ceux du registre.
  const corps = code.slice(code.indexOf('function hachage'), code.lastIndexOf('B.poste['));
  assert.doesNotMatch(corps, /\[|\b(?:return|=>)\s*\{|\.(?:map|filter|reduce|slice|push)\s*\(/);
});

test('valeurs finies et bornées, y compris entrées hors domaine', () => {
  const eclat = charger();
  for (const w of [-2, 0, .35, 1, 3]) for (const t of [-100, 0, 3.1, 7200]) {
    for (let i = 0; i < 90; i++) for (let j = 0; j < 19; j++) {
      const v = eclat(i * .217 - 10, j * .351 - 3, t, w);
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
    }
  }
  for (const x of [undefined, null, NaN, Infinity, -Infinity, 1e308, -1e308]) {
    assert.equal(eclat(x, 2, 3, 1), 0);
    assert.equal(eclat(2, x, 3, 1), 0);
    assert.ok(Number.isFinite(eclat(2, 3, x, x)));
  }
  assert.equal(eclat(1, 2, NaN, NaN), eclat(1, 2));
});

test('déterminisme, aucun état caché et vent nul exactement immobile', () => {
  const a = charger(), b = charger(), attendu = empreinte(echantillon(a));
  echantillon((x, z) => a(x + 99, z - 201, 49, 1));
  assert.equal(empreinte(echantillon(a)), attendu);
  assert.equal(empreinte(echantillon(b)), attendu);
  for (let i = 0; i < 150; i++) {
    const x = .273 * i, z = -.127 * i;
    assert.equal(a(x, z, 0, 0), a(x, z, 925, 0));
    assert.equal(a(x, z, 3, 2), a(x, z, 3, 1));
    assert.equal(a(x, z, 3, -1), a(x, z, 3, 0));
  }
});

test('continuité spatiale des pénombres et temporelle, sans saut de maille', () => {
  const eclat = charger(), eps = 1e-5;
  for (let i = 0; i < 160; i++) for (let j = 0; j < 35; j++) {
    const x = i * .167 - 13, z = j * .211 - 3, t = i * .059;
    const v = eclat(x, z, t, 1);
    assert.ok(Math.abs(v - eclat(x + eps, z, t, 1)) < .0008);
    assert.ok(Math.abs(v - eclat(x, z - eps, t, 1)) < .0008);
    assert.ok(Math.abs(v - eclat(x, z, t + eps, 1)) < .0008);
    const vent = .5;
    assert.ok(Math.abs(eclat(x, z, t, vent) - eclat(x, z, t, vent + eps)) < .0008);
  }
});

test('le vent déplace progressivement les taches, sans refaire le motif', () => {
  const eclat = charger();
  let changement = 0, variation = 0, image = 0;
  for (let i = 0; i < 60; i++) for (let j = 0; j < 30; j++) {
    const x = i * .273, z = j * .19 - 3;
    const a = eclat(x, z, 0, 1), b = eclat(x, z, 1, 1);
    changement += Math.abs(a - b) > .02;
    variation += Math.abs(a - b);
    image += a;
  }
  assert.ok(changement > 180);
  assert.ok(variation > 10 && variation < image);
});

test('densité de trouées, cœurs lumineux et cohérence à l’échelle métrique', () => {
  const eclat = charger();
  let sombre = 0, clair = 0, doux = 0, maximum = 0, proche = 0, loin = 0, n = 0;
  for (let i = 0; i < 120; i++) for (let j = 0; j < 80; j++) {
    const x = i * .221 - 12, z = j * .143 - 6, v = eclat(x, z, 0, 0);
    sombre += v < .05; clair += v > .55; doux += v >= .05 && v <= .55;
    maximum = Math.max(maximum, v);
    proche += Math.abs(v - eclat(x + .04, z, 0, 0));
    loin += Math.abs(v - eclat(x + 1.4, z, 0, 0)); n++;
  }
  assert.ok(sombre / n > .35 && sombre / n < .8);
  assert.ok(clair / n > .04 && clair / n < .35);
  assert.ok(doux / n > .15 && maximum > .9);
  assert.ok(proche < loin * .35);
});
