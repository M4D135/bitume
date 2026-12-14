import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/parallaxe-couche.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/parallaxe-couche.js' });
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, String(a) + " != " + String(b));
const valeurs = a => Array.from(a);
const zeros = [0, 0, 0, 0, 0, 0];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  let allocations = 0;
  class Tableau extends Float32Array {
    constructor(...args) { super(...args); allocations++; }
  }
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin }, Math: Object.freeze(math), Float32Array: Tableau,
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['parallaxe-couche', 'temoin']);
  return { p: contexte.BITUME.poste['parallaxe-couche'], allocations: () => allocations };
}

test('parallaxe : module autonome, budget et fonctions disponibles', () => {
  const { p } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  for (const nom of ['creer', 'calculer', 'interpoler', 'actualiser']) assert.equal(typeof p[nom], 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('parallaxe : trois profondeurs, amplitude en pixels et interpolation linéaire', () => {
  const { p } = charger();
  const out = new Float32Array(6);
  assert.equal(p.calculer(out, 1, 0), out);
  assert.deepEqual(valeurs(out), [-3, 0, 1.5, 0, 6, 0]);
  assert.deepEqual(valeurs(p.calculer(out, 0, -1)), [0, 3, 0, -1.5, 0, -6]);
  assert.deepEqual(valeurs(p.calculer(out, 1, 0, .5)), [-1.5, 0, .75, 0, 3, 0]);
  assert.deepEqual(valeurs(p.calculer(out, 1, 1, 0)), zeros);
  p.calculer(out, 1, 1);
  proche(Math.hypot(out[0], out[1]), 3);
  proche(Math.hypot(out[2], out[3]), 1.5);
  proche(Math.hypot(out[4], out[5]), 6);
  proche(out[2], (out[0] + out[4]) / 2);
  proche(out[3], (out[1] + out[5]) / 2);
  assert.equal(p.interpoler(-3, 6, .5), 1.5);
});

test('parallaxe : entrée linéaire 120 ms et retour doux 200 ms, sans dépassement', () => {
  const { p } = charger();
  const a = p.creer();
  assert.deepEqual(valeurs(a.decalages), zeros);
  assert.deepEqual(valeurs(p.actualiser(a, 1, 0, true, 30)), [-.75, 0, .375, 0, 1.5, 0]);
  assert.deepEqual(valeurs(p.actualiser(a, 1, 0, true, 30)), [-1.5, 0, .75, 0, 3, 0]);
  assert.deepEqual(valeurs(p.actualiser(a, 1, 0, true, 60)), [-3, 0, 1.5, 0, 6, 0]);
  let precedent = 6;
  for (let t = 10; t <= 200; t += 10) {
    const v = p.actualiser(a, 1, 0, false, 10);
    assert.ok(v[4] >= 0 && v[4] <= precedent);
    if (t === 10) assert.ok(6 - v[4] < 6 * .05);
    if (t === 50) proche(v[4], 5.0625);
    if (t === 100) proche(v[4], 3);
    precedent = v[4];
  }
  assert.deepEqual(valeurs(a.decalages), zeros);
  assert.deepEqual(valeurs(p.actualiser(a, -1, 1, false, 1000)), zeros);
});

test('parallaxe : interruptions et changement de direction continus', () => {
  const { p } = charger();
  const a = p.creer();
  const debut = valeurs(p.actualiser(a, 1, 0, true, 60));
  assert.deepEqual(valeurs(p.actualiser(a, 0, 0, false, 0)), debut);
  const retour = valeurs(p.actualiser(a, 0, 0, false, 50));
  assert.deepEqual(valeurs(p.actualiser(a, -1, 0, true, 0)), retour);
  assert.deepEqual(valeurs(p.actualiser(a, -1, 0, true, 120)), [3, 0, -1.5, 0, -6, 0]);
  assert.deepEqual(valeurs(p.actualiser(a, 0, 1, true, 0)), [3, 0, -1.5, 0, -6, 0]);
  assert.deepEqual(valeurs(p.actualiser(a, 0, 1, true, 120)), [0, -3, 0, 1.5, 0, 6]);
});

test('parallaxe : entrées invalides, valeurs finies, bornes et durées nulles', () => {
  const { p } = charger();
  const a = p.creer({ entree: NaN, retour: -1 });
  assert.equal(a.entree, 120); assert.equal(a.retour, 200);
  const out = new Float32Array(6);
  for (const x of [NaN, Infinity, -Infinity, undefined, null, '1', -2, 0, 2, 1e308]) {
    for (const y of [NaN, -2, 0, .3, 2]) {
      for (const v of [p.calculer(out, x, y), p.actualiser(a, x, y, true, 120)]) {
        assert.ok(v.every(Number.isFinite));
        for (let k = 0; k < 3; k++) assert.ok(Math.hypot(v[2*k], v[2*k+1]) <= [3, 1.5, 6][k] + 1e-6);
      }
    }
  }
  const avant = valeurs(a.decalages);
  for (const dt of [NaN, Infinity, -5, undefined]) assert.deepEqual(valeurs(p.actualiser(a, 1, 1, true, dt)), avant);
  const instant = p.creer({ entree: 0, retour: 0 });
  assert.deepEqual(valeurs(p.actualiser(instant, 1, 0, true, 0)), [-3, 0, 1.5, 0, 6, 0]);
  assert.deepEqual(valeurs(p.actualiser(instant, 0, 0, false, 0)), zeros);
});

test('parallaxe : indépendance, déterminisme et découpage temporel', () => {
  const { p } = charger(); const q = charger().p;
  const options = Object.freeze({ entree: 120, retour: 200 });
  const a = p.creer(options), b = p.creer(options), c = q.creer(options);
  assert.notEqual(a.decalages, b.decalages);
  for (const [x, y, h, dt] of [[.5, -.8, true, 15], [.5, -.8, true, 70], [1, 1, false, 40], [-1, 0, true, 120]]) {
    const v = valeurs(p.actualiser(a, x, y, h, dt));
    p.actualiser(b, -x, y, !h, dt);
    assert.deepEqual(valeurs(q.actualiser(c, x, y, h, dt)), v);
  }
  const d = p.creer(), e = p.creer();
  p.actualiser(d, 1, .2, true, 120);
  for (let i = 0; i < 12; i++) p.actualiser(e, 1, .2, true, 10);
  assert.deepEqual(valeurs(d.decalages), valeurs(e.decalages));
  p.actualiser(d, 0, 0, false, 100);
  for (let i = 0; i < 10; i++) p.actualiser(e, 0, 0, false, 10);
  assert.deepEqual(valeurs(d.decalages), valeurs(e.decalages));
  assert.deepEqual(options, { entree: 120, retour: 200 });
});

test('parallaxe : tampon réutilisé à chaque image, aucune nouvelle allocation typée', () => {
  const { p, allocations } = charger();
  const a = p.creer(), out = a.decalages;
  assert.equal(allocations(), 1);
  for (let i = 0; i < 20000; i++) {
    assert.equal(p.actualiser(a, Math.sin(i), Math.cos(i), i % 30 < 20, 16), out);
    assert.equal(p.calculer(out, .5, -.5), out);
  }
  assert.equal(allocations(), 1);
});
