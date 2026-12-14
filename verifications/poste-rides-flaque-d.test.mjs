import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rides-flaque-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/rides-flaque-d.js' });

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    document: undefined, window: undefined, require: interdit('require'),
    performance: Object.freeze({ now: interdit('performance.now') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['rides-flaque-d', 'temoin']);
  const { normale } = contexte.BITUME.poste['rides-flaque-d'];
  assert.equal(typeof normale, 'function');
  return normale;
}

const a = new Float64Array(3), b = new Float64Array(3);
const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('registre autonome, tampon fourni exclusivement, source sous 14 Ko', () => {
  const normale = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Array|Float32Array|Float64Array|Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);
  for (const sortie of [new Float32Array(4), new Float64Array(4), [0, 0, 0, 0]]) {
    sortie[3] = 123;
    assert.equal(normale(.12, -.3, 3.42, .8, sortie), sortie);
    assert.equal(sortie[3], 123);
    assert.ok(Math.abs(Math.hypot(sortie[0], sortie[1], sortie[2]) - 1) < 1e-6);
  }
});

test('normales finies, unitaires, faibles, ciel orienté et pluie active', () => {
  const normale = charger();
  let max = 0, faible = 0, forte = 0, actifs = 0;
  for (let t = -3; t <= 4; t++) for (let j = -23; j <= 23; j++) for (let i = -29; i <= 29; i++) {
    const x = i * .039 + .007, z = j * .043 - .015, temps = t * .173 + .19;
    normale(x, z, temps, 1, a);
    assert.ok(a.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-12 && a[1] > .94);
    const pente = Math.hypot(a[0], a[2]);
    if (pente > .003) actifs++;
    max = Math.max(max, pente);
    forte += pente * pente;
    normale(x, z, temps, .2, b);
    faible += b[0] * b[0] + b[2] * b[2];
  }
  assert.ok(max > .035 && max < .26, 'pente observée : ' + max);
  assert.ok(actifs > 1000, 'rides distinctes et suffisamment présentes');
  assert.ok(forte > faible * 3 && faible > 0);
});

test('absence de pluie et valeurs hors domaine : horizontale, sans NaN', () => {
  const normale = charger();
  for (const pluie of [0, -.2, NaN, Infinity, -Infinity, undefined]) {
    assert.deepEqual(Array.from(normale(.12, -.2, 1.23, pluie, a)), [0, 1, 0]);
  }
  for (const v of [NaN, Infinity, -Infinity, Number.MAX_VALUE, -Number.MAX_VALUE]) {
    assert.deepEqual(Array.from(normale(v, 0, 0, 1, a)), [0, 1, 0]);
    assert.deepEqual(Array.from(normale(0, v, 0, 1, a)), [0, 1, 0]);
    assert.deepEqual(Array.from(normale(0, 0, v, 1, a)), [0, 1, 0]);
  }
  normale(.17, -.22, -.31, 1, a);
  normale(.17, -.22, -.31, 5, b);
  assert.equal(ecart(a, b), 0);
});

test('continuité aux frontières spatiales, temporelles et de pluie', () => {
  const normale = charger();
  const e = 1e-7;
  for (let i = -10; i <= 10; i++) for (let j = -13; j <= 13; j++) {
    const x = i * .22, z = j * .029 + .003, t = j * .119;
    normale(x - e, z, t, .85, a); normale(x + e, z, t, .85, b);
    assert.ok(ecart(a, b) < 3e-5, 'frontière x');
    normale(z, x - e, t, .85, a); normale(z, x + e, t, .85, b);
    assert.ok(ecart(a, b) < 3e-5, 'frontière z');
    normale(z, x, i * .46 - e, .85, a); normale(z, x, i * .46 + e, .85, b);
    assert.ok(ecart(a, b) < 3e-5, 'frontière temps');
    const p = (j + 13) / 26;
    normale(z, x, t, p - e, a); normale(z, x, t, p + e, b);
    assert.ok(ecart(a, b) < 3e-5, 'frontière pluie');
  }
});

test('champ différentiable : dérivées croisées compatibles avec une hauteur', () => {
  const normale = charger(), e = 1e-5;
  let courbure = 0;
  for (let i = -15; i <= 15; i++) for (let j = -14; j <= 14; j++) {
    const x = i * .031, z = j * .037, t = 3.42;
    normale(x, z - e, t, 1, a); normale(x, z + e, t, 1, b);
    const dxz = (-b[0] / b[1] + a[0] / a[1]) / (2 * e);
    normale(x - e, z, t, 1, a); normale(x + e, z, t, 1, b);
    const dzx = (-b[2] / b[1] + a[2] / a[1]) / (2 * e);
    assert.ok(Math.abs(dxz - dzx) < .02, 'dérivées croisées');
    courbure = Math.max(courbure, Math.abs(dxz));
  }
  assert.ok(courbure > .1);
});

test('déterminisme inter-VM et temporel ; aucun état partagé entre sorties', () => {
  const f = charger(), g = charger();
  let evolution = 0;
  for (let i = -300; i <= 300; i++) {
    const x = i * .041, z = i * -.051, t = i * .027, p = .9;
    f(x, z, t, p, a);
    const attendu = Array.from(a);
    g(x, z, t, p, b);
    assert.deepEqual(Array.from(b), attendu);
    f(x + 2, z - 7, t + .4, .5, b);
    assert.deepEqual(Array.from(a), attendu);
    f(x, z, t + .15, p, b);
    evolution += ecart(a, b);
    f(x, z, t, p, b);
    assert.deepEqual(Array.from(b), attendu);
  }
  assert.ok(evolution > 1, 'apparitions et disparitions dans le temps');
});
