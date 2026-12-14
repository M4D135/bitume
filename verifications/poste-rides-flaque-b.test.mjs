import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rides-flaque-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/rides-flaque-b.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), document: undefined, window: undefined },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['rides-flaque-b', 'temoin']);
  return contexte.BITUME.poste['rides-flaque-b'].normale;
}
const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function verifier(n, epsilon = 1e-12) {
  assert.ok(n.every(Number.isFinite), 'ni NaN ni infini');
  assert.ok(Math.abs(Math.hypot(...n) - 1) < epsilon, 'normale unitaire');
  assert.ok(n[1] >= 1 / Math.sqrt(1 + .11 ** 2) - epsilon, 'pente faible, face vers le haut');
}

test('rides : registre isolé, fichier autonome et budget 14 Ko', () => {
  assert.equal(typeof charger(), 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
});

test('rides : tampon réutilisé (tableau et Float32Array), normales et pluie bornées', () => {
  const f = charger(), a = [0, 0, 0, 19], b = new Float32Array(4);
  b[3] = 19;
  for (let i = 0; i < 16000; i++) {
    const x = Math.sin(i * 1.717) * 47, z = Math.cos(i * 2.337) * 39, t = i * .013 - 40;
    const p = (i % 23) / 17;
    assert.equal(f(x, z, t, p, a), a);
    assert.equal(f(x, z, t, p, b), b);
    verifier(a.slice(0, 3)); verifier(b.slice(0, 3), 1e-7);
    assert.ok(ecart(a, b) < 1e-7);
    assert.equal(a[3], 19); assert.equal(b[3], 19);
    if (p >= 1) assert.deepEqual(a.slice(0, 3), f(x, z, t, 1, []));
  }
});

test('rides : repos à sec, replis finis et absence de mutation externe', () => {
  const f = charger(), n = [3, 4, 5];
  for (const p of [0, -1, NaN, Infinity, undefined]) {
    assert.deepEqual(f(.3, -.2, 1, p, n), [0, 1, 0]);
  }
  for (const mauvais of [NaN, Infinity, -Infinity, undefined, Number.MAX_VALUE]) {
    assert.deepEqual(f(mauvais, 0, 0, 1, n), [0, 1, 0]);
    assert.deepEqual(f(0, mauvais, 0, 1, n), [0, 1, 0]);
    assert.deepEqual(f(0, 0, mauvais, 1, n), [0, 1, 0]);
  }
  assert.throws(() => f(0, 0, 0, 1), /Tampon/);
});

test('rides : continuité spatiale et temporelle, y compris les coutures de hachage', () => {
  const f = charger(), a = [], b = [], e = 1e-7;
  for (let i = -1500; i < 1500; i++) {
    const x = (i % 19) * .30, z = Math.sin(i * 1.318) * 2, t = i * .019;
    assert.ok(ecart(f(x - e, z, t, 1, a), f(x + e, z, t, 1, b)) < 2e-5, 'couture x');
    assert.ok(ecart(f(z, x - e, t, 1, a), f(z, x + e, t, 1, b)) < 2e-5, 'couture z');
    const k = (i % 37) * .82;
    assert.ok(ecart(f(x, z, k - e, 1, a), f(x, z, k + e, 1, b)) < 2e-5, 'couture temps');
    assert.ok(ecart(f(x + .013, z, t - e, 1, a), f(x + .013, z, t + e, 1, b)) < 2e-5, 'naissance et mort');
    assert.ok(ecart(f(x + .031, z, t, .5 - e, a), f(x + .031, z, t, .5 + e, b)) < 2e-5, 'pluie continue');
  }
});

test('rides : déterminisme intercalé et entre VM, sans alias des résultats', () => {
  const f = charger(), g = charger();
  for (let i = 0; i < 500; i++) {
    const x = Math.sin(i) * 7, z = Math.cos(i) * 8, t = i / 73 - 2;
    const a = f(x, z, t, .8, []), b = f(x, z, t, .8, []);
    f(19, 3, 8, 1, []);
    assert.deepEqual(f(x, z, t, .8, []), a);
    assert.deepEqual(g(x, z, t, .8, []), a);
    a[0] = 42; assert.notEqual(b[0], 42);
  }
});

test('rides : activité locale, densité croissante et absence de motif périodique court', () => {
  const f = charger(), a = [], b = [], c = [], d = [];
  let fort = 0, faible = 0, actifs = 0, distincts = 0, change = 0;
  for (let i = 0; i < 10000; i++) {
    const x = Math.sin(i * 2.414) * 5, z = Math.cos(i * 1.273) * 5, t = i * .011;
    f(x, z, t, 1, a); f(x, z, t, .2, b);
    f(x + .30, z, t, 1, c); f(x, z, t + .82, 1, d);
    const s = a[0] ** 2 + a[2] ** 2;
    fort += s; faible += b[0] ** 2 + b[2] ** 2;
    if (s > 1e-8) actifs++;
    if (ecart(a, c) > 1e-5) distincts++;
    if (ecart(a, d) > 1e-5) change++;
  }
  assert.ok(actifs > 1000 && actifs < 9500, 'ronds locaux et plages calmes');
  assert.ok(fort > 3 * faible && faible > 0, 'intensité progressive');
  assert.ok(distincts > 2000 && change > 2000, 'pas de répétition de cellule ou de tranche');
});
