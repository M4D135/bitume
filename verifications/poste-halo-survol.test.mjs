import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halo-survol.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/halo-survol.js' });
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + ' != ' + b);
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    setTimeout: interdit('setTimeout'), require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['halo-survol', 'temoin']);
  return contexte.BITUME.poste['halo-survol'];
}

test('halo : contrat autonome, taille et palette ambre linéaire', () => {
  const h = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(h.rayon, 12);
  assert.equal(h.opaciteMax, .6);
  assert.equal(h.apparition, 100);
  assert.equal(h.disparition, 200);
  const srgb = c => Math.round(255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055));
  assert.deepEqual(Array.from(h.couleur, srgb), [255, 181, 74]);
  assert.ok(Object.isFrozen(h) && Object.isFrozen(h.couleur));
  assert.equal(h.creer(), h);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket|setTimeout|setInterval)\b|\bMath\s*\.\s*random|\bnew\s/);
});

test('halo : montée 100 ms et extinction 200 ms, sans dépassement', () => {
  const h = charger();
  assert.equal(h.opacite(true, 0), 0);
  assert.equal(h.opacite(true, 100), .6);
  assert.equal(h.opacite(false, 0), .6);
  assert.equal(h.opacite(false, 200), 0);
  proche(h.opacite(true, 50), .3);
  proche(h.opacite(false, 100), .3);
  let montee = 0, descente = .6;
  for (let t = 0; t <= 400; t += .25) {
    const a = h.opacite(true, t), b = h.opacite(false, t);
    assert.ok(a >= montee && a <= .6 && b <= descente && b >= 0);
    montee = a; descente = b;
  }
  assert.ok(h.opacite(true, 99) < .6 && h.opacite(false, 199) > 0);
});

test('halo : inversions de survol continues, même avant la fin', () => {
  const h = charger();
  for (let t = 0; t <= 100; t++) {
    const a = h.opacite(true, t);
    assert.equal(h.opacite(false, 0, a), a);
    const b = h.opacite(false, 73, a);
    assert.equal(h.opacite(true, 0, b), b);
    assert.equal(h.opacite(true, 100, b), .6);
    assert.equal(h.opacite(false, 200, a), 0);
  }
});

test('halo : profil extérieur doux et borné à 12 px', () => {
  const h = charger();
  assert.equal(h.alpha(-.01, .6), 0);
  assert.equal(h.alpha(0, .6), .6);
  assert.equal(h.alpha(12, .6), 0);
  assert.equal(h.alpha(30, .6), 0);
  assert.ok(h.alpha(11.9, .6) > 0);
  assert.ok(h.profil(.001) > .99999 && h.profil(11.999) < .000001);
  let precedent = 1;
  for (let i = 0; i <= 1200; i++) {
    const d = i / 100, p = h.profil(d), a = h.alpha(d, .6);
    assert.ok(p <= precedent + 1e-12 && p >= 0 && p <= 1);
    assert.ok(a >= 0 && a <= .6);
    proche(h.alpha(d, .3), a / 2);
    precedent = p;
  }
});

test('halo : cotes, coins et symétrie du rectangle arrondi', () => {
  const h = charger(), d = h.distanceRectangle;
  proche(d(0, 0, 80, 30, 10), -30);
  proche(d(80, 0, 80, 30, 10), 0);
  proche(d(0, 42, 80, 30, 10), 12);
  proche(d(80, 30, 80, 30, 10), Math.SQRT2 * 10 - 10);
  proche(d(83, 34, 80, 30, 0), 5);
  for (let x = 0; x < 100; x++) proche(d(x, 34, 80, 30, 10), d(-x, -34, 80, 30, 10));
});

test('halo : entrées non finies et valeurs hors domaine', () => {
  const h = charger();
  for (const n of [NaN, Infinity, -Infinity, undefined, null, {}, '12']) {
    assert.ok(Number.isFinite(h.opacite(true, n, n)));
    assert.ok(Number.isFinite(h.alpha(n, n)));
    assert.ok(Number.isFinite(h.distanceRectangle(n, 0, 80, 30, n)));
    assert.equal(h.alpha(n, .6), 0);
  }
  assert.equal(h.alpha(0, 99), .6);
  assert.equal(h.alpha(0, -1), 0);
  assert.equal(h.opacite(true, -10), 0);
  assert.equal(h.alpha(h.distanceRectangle(0, 0, 0, 30), .6), 0);
  assert.equal(h.alpha(h.distanceRectangle(Number.MAX_VALUE, Number.MAX_VALUE, 1, 1), .6), 0);
});

test('halo : déterminisme inter-VM, sans état et résultats scalaires', () => {
  const a = charger(), b = charger();
  for (let i = 0; i < 2000; i++) {
    const t = i % 271, d = (i % 181) / 10 - 3, survol = i % 2 === 0;
    const avant = a.alpha(d, a.opacite(survol, t));
    a.alpha(6, a.opacite(!survol, 100, .27));
    assert.equal(a.alpha(d, a.opacite(survol, t)), avant);
    assert.equal(b.alpha(d, b.opacite(survol, t)), avant);
    assert.equal(typeof avant, 'number');
  }
  assert.equal(a.creer(), a.creer({ saison: 'hiver', graine: 123 }));
});
