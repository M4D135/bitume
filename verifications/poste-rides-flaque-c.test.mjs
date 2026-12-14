import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rides-flaque-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/rides-flaque-c.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit,
    fetch: interdit, Image: interdit, require: interdit, document: interdit,
    BITUME: { poste: { temoin }, temoin } }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['rides-flaque-c', 'temoin']);
  return contexte.BITUME.poste['rides-flaque-c'].normale;
}
const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Échantillonnage déterministe : positions, temps, pluies et coordonnées négatives.
function points(n, visiter) {
  let s = 0x8357a91b;
  const u = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) visiter(16 * u() - 8, 16 * u() - 8, 20 * u() - 10, u());
}

test('module autonome, taille et signature ; aucun tableau créé par appel', () => {
  const normale = charger();
  assert.equal(typeof normale, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Array|Float32Array|Math\s*\.\s*random|Date|document|window|fetch|Image|require)\b/);
  const a = new Float32Array(4), b = [0, 0, 0];
  a[3] = 123;
  assert.equal(normale(.12, -.3, 2, 1, a), a);
  const copie = [...a];
  assert.equal(normale(.15, .16, 3, 1, b), b);
  assert.deepEqual([...a], copie);
  assert.equal(a[3], 123);
});

test('normales finies, unitaires, dirigées vers le haut et de faible amplitude', () => {
  const normale = charger(), sortie = new Float64Array(3);
  let max = 0, rides = 0, calme = 0;
  points(24000, (x, z, t, p) => {
    normale(x, z, t, p, sortie);
    assert.ok(sortie.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...sortie) - 1) < 1e-12);
    assert.ok(sortie[1] > .96);
    const pente = Math.hypot(sortie[0], sortie[2]);
    max = Math.max(max, pente);
    if (pente > .006) rides++;
    if (pente < 1e-8) calme++;
  });
  assert.ok(max > .035 && max < .25, 'microrelief visible mais faible : ' + max);
  assert.ok(rides > 500 && calme > 3000, 'rides distinctes et intervalles calmes');
});

test('sec, bornes de pluie et valeurs non finies', () => {
  const normale = charger(), a = [0, 0, 0], b = [0, 0, 0];
  points(1000, (x, z, t) => {
    for (const p of [0, -1, NaN, Infinity, undefined]) {
      assert.deepEqual(normale(x, z, t, p, a), [0, 1, 0]);
    }
    assert.deepEqual(normale(x, z, t, 3, a), normale(x, z, t, 1, b));
  });
  for (const v of [NaN, Infinity, -Infinity, Number.MAX_VALUE]) {
    for (const args of [[v, 0, 0], [0, v, 0], [0, 0, v]]) {
      assert.ok(normale(...args, 1, a).every(Number.isFinite));
    }
  }
});

test('déterminisme, indépendance des appels et des contextes', () => {
  const f = charger(), g = charger(), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  points(2000, (x, z, t, p) => {
    f(x, z, t, p, a);
    f(z, x, -t, 1 - p, c);
    assert.deepEqual(f(x, z, t, p, b), a);
    assert.deepEqual(g(x, z, t, p, c), a);
  });
});

test('continuité spatiale, temporelle et de pluie, y compris les jointures de maille', () => {
  const f = charger(), a = [0, 0, 0], b = [0, 0, 0];
  const eps = 1e-6;
  points(6000, (x, z, t, p) => {
    for (const [xx, zz, tt, pp] of [[x + eps, z, t, p], [x, z + eps, t, p],
      [x, z, t + eps, p], [x, z, t, p + eps]]) {
      assert.ok(ecart(f(x, z, t, p, a), f(xx, zz, tt, pp, b)) < .0003);
    }
    const bord = Math.round(x / .21) * .21;
    assert.ok(ecart(f(bord - eps, z, t, p, a), f(bord + eps, z, t, p, b)) < .0003);
    const bordZ = Math.round(z / .21) * .21;
    assert.ok(ecart(f(x, bordZ - eps, t, p, a), f(x, bordZ + eps, t, p, b)) < .0003);
  });
});

test('activité croissante avec la pluie et évolution temporelle des anneaux', () => {
  const f = charger(), a = [0, 0, 0], b = [0, 0, 0];
  let faible = 0, fort = 0, change = 0;
  points(12000, (x, z, t) => {
    f(x, z, t, .2, a); faible += a[0] ** 2 + a[2] ** 2;
    f(x, z, t, 1, a); fort += a[0] ** 2 + a[2] ** 2;
    f(x, z, t + .13, 1, b); if (ecart(a, b) > .005) change++;
  });
  assert.ok(fort > 3 * faible && faible > 0);
  assert.ok(change > 1000);
});
