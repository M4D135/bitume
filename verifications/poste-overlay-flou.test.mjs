import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/overlay-flou.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/overlay-flou.js' });
const proche = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, a + ' ≠ ' + b);
const empreinte = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  let allocations = 0;
  function compter(T) {
    return new Proxy(T, { construct(cible, args) { allocations++; return Reflect.construct(cible, args); } });
  }
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), XMLHttpRequest: interdit('XMLHttpRequest'),
    Float32Array: compter(Float32Array), Float64Array: compter(Float64Array),
    require: interdit('require'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['overlay-flou', 'temoin']);
  return { f: contexte.BITUME.poste['overlay-flou'], allocations: () => allocations };
}

const sommeSym = (a) => a[0] + 2 * a.slice(1).reduce((s, v) => s + v, 0);

test('overlay-flou : module autonome, budget et durée', () => {
  const { f } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(f.duree, 250);
  assert.equal(f.rayonMax, 20);
  assert.equal(f.assombrissementMax, .4);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|Image|XMLHttpRequest|WebSocket|require|importScripts)\b|Math\s*\.\s*random|\bimport\s*\(/);
});

test('overlay-flou : extrémités, monotonie, simultanéité et entrées non finies', () => {
  const { f } = charger(), e = f.creer();
  for (const t of [undefined, null, NaN, -Infinity, -10, 0, '125', {}, false]) {
    f.evaluer(t, e);
    assert.equal(e.rayon, 0);
    assert.equal(e.assombrissement, 0);
    assert.equal(e.gain, 1);
    assert.equal(e.poids[0], 1);
    assert.equal(e.nombrePaires, 1);
  }
  let precedent = 0;
  for (let t = 0; t <= 250; t += .25) {
    assert.equal(f.evaluer(t, e), e);
    assert.ok(e.rayon >= precedent && e.rayon <= 20);
    assert.equal(e.rayon, f.rayon(t));
    assert.equal(e.assombrissement, f.assombrissement(t));
    proche(e.assombrissement, e.rayon * .02);
    proche(e.gain, 1 - e.assombrissement);
    precedent = e.rayon;
  }
  f.evaluer(125, e);
  assert.equal(e.rayon, 10);
  assert.equal(e.assombrissement, .2);
  for (const t of [250, 251, Infinity]) {
    f.evaluer(t, e);
    assert.equal(e.rayon, 20);
    assert.equal(e.assombrissement, .4);
    assert.equal(e.gain, .6);
    assert.equal(e.limite, 20);
  }
  assert.ok(f.rayon(1) < .001 && 20 - f.rayon(249) < .001);
});

test('overlay-flou : noyau positif, gaussien, normalisé et paires GPU équivalentes', () => {
  const { f } = charger(), e = f.creer();
  let precedent = 0;
  for (let t = 0; t <= 250; t += .125) {
    f.evaluer(t, e);
    assert.ok([...e.poids, ...e.poidsPaires, ...e.decalages].every(Number.isFinite));
    proche(sommeSym(e.poids), 1);
    proche(sommeSym(e.poidsPaires), 1);
    assert.equal(e.poids.length, 21);
    assert.ok(e.nombrePaires >= 1 && e.nombrePaires <= 11);
    for (let i = 1; i <= 20; i++) {
      assert.ok(e.poids[i] >= 0 && e.poids[i] <= e.poids[i - 1]);
      if (i > e.limite) assert.equal(e.poids[i], 0);
    }
    let variance = 0;
    for (let i = 1; i <= 20; i++) variance += 2 * i * i * e.poids[i];
    assert.ok(variance >= precedent - 1e-12, 'diffusion monotone');
    precedent = variance;
    for (let j = 1; j <= 10; j++) {
      const i = 2 * j - 1, w = e.poidsPaires[j], d = e.decalages[j];
      if (w === 0) { assert.equal(d, 0); continue; }
      assert.ok(d >= i && d <= i + 1);
      proche(w * (1 - (d - i)), e.poids[i]);
      proche(w * (d - i), e.poids[i + 1]);
    }
  }
  proche(e.poids[10] / e.poids[0], Math.exp(-.5));
  proche(e.poids[20] / e.poids[0], Math.exp(-2));
  assert.equal(e.nombrePaires, 11); // 21 lectures par passe, centre compris
});

test('overlay-flou : raccords continus aux rayons entiers', () => {
  const { f } = charger(), e = f.creer();
  for (let r = 1; r < 20; r++) {
    let a = 0, b = 250;
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (f.rayon(m) < r) a = m; else b = m;
    }
    f.evaluer(a - 1e-5, e);
    const avant = Array.from(e.poids);
    f.evaluer(b + 1e-5, e);
    for (let i = 0; i <= 20; i++) proche(e.poids[i], avant[i], 1e-6);
  }
});

test('overlay-flou : fond uniforme, bords prolongés, alpha et gain unique', () => {
  const { f } = charger(), e = f.creer({ largeur: 7, hauteur: 3 });
  const src = new Float32Array(7 * 3 * 4), dst = new Float32Array(src.length);
  const rgba = [.8, .4, .2, .9];
  for (let i = 0; i < src.length; i++) src[i] = rgba[i % 4];
  f.filtrer(src, dst, e);
  assert.deepEqual(src, dst);
  for (const t of [40, 125, 250]) {
    f.evaluer(t, e);
    assert.equal(f.filtrer(src, dst, e), dst);
    for (let i = 0; i < dst.length; i++) proche(dst[i], rgba[i % 4] * (i % 4 === 3 ? 1 : e.gain), 1e-7);
  }
  const mono = f.creer({ largeur: 1, hauteur: 1, canaux: 3 });
  f.evaluer(250, mono);
  const pixel = new Float32Array([1, .5, 0]);
  f.filtrer(pixel, pixel, mono);
  proche(pixel[0], .6, 1e-7);
  proche(pixel[1], .3, 1e-7);
  assert.equal(pixel[2], 0);
});

test('overlay-flou : réponse impulsionnelle 2D et rayon effectif', () => {
  const { f } = charger(), l = 45, c = 22;
  const e = f.creer({ largeur: l, hauteur: l, canaux: 3 });
  const src = new Float32Array(l * l * 3), dst = new Float32Array(src.length);
  src[(c * l + c) * 3] = 1;
  f.evaluer(250, e);
  f.filtrer(src, dst, e);
  let energie = 0;
  for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) {
    const dx = Math.abs(x - c), dy = Math.abs(y - c), i = (y * l + x) * 3;
    const attendu = dx <= 20 && dy <= 20 ? .6 * e.poids[dx] * e.poids[dy] : 0;
    proche(dst[i], attendu, 1e-9);
    assert.equal(dst[i + 1], 0); assert.equal(dst[i + 2], 0);
    energie += dst[i];
  }
  proche(energie, .6, 1e-7);
});

test('overlay-flou : réentrance, déterminisme et zéro nouvelle allocation de tampon', () => {
  const a = charger(), b = charger(), e = a.f.creer({ largeur: 9, hauteur: 6 }), autre = b.f.creer({ largeur: 9, hauteur: 6 });
  const src = new Float32Array(216), dst = new Float32Array(216), dst2 = new Float32Array(216);
  for (let i = 0; i < src.length; i++) src[i] = (i % 29) / 29;
  const tampon = e.tampon, poids = e.poids, paires = e.poidsPaires, decalages = e.decalages;
  const initial = a.allocations();
  const avant = empreinte(src);
  for (const t of [0, 7, 42, 250, 125, 0, 42, NaN, 250]) {
    a.f.evaluer(t, e); b.f.evaluer(t, autre);
    assert.equal(empreinte(e.poids), empreinte(autre.poids));
    a.f.filtrer(src, dst, e); b.f.filtrer(src, dst2, autre);
    assert.deepEqual(dst, dst2);
    assert.equal(e.tampon, tampon); assert.equal(e.poids, poids);
    assert.equal(e.poidsPaires, paires); assert.equal(e.decalages, decalages);
    assert.ok(dst.every(Number.isFinite));
    assert.equal(a.allocations(), initial);
  }
  assert.equal(empreinte(src), avant);
  assert.notEqual(e.poids, autre.poids);
  const inplace = src.slice();
  a.f.filtrer(inplace, inplace, e);
  assert.deepEqual(inplace, dst);
  a.f.evaluer(0, e);
  const partage = new Float32Array(src.length + 1);
  partage.set(src);
  a.f.filtrer(partage.subarray(0, src.length), partage.subarray(1), e);
  assert.deepEqual(partage.subarray(1), src);
});

test('overlay-flou : dimensions invalides et mode GPU sans tampon image', () => {
  const { f } = charger(), e = f.creer();
  assert.equal(e.tampon.length, 0);
  for (const options of [{ largeur: 1 }, { largeur: -1, hauteur: 2 }, { largeur: NaN, hauteur: 1 }, { largeur: 2.5, hauteur: 1 }, { canaux: 5 }]) {
    assert.throws(() => f.creer(options), { name: 'RangeError' });
  }
  assert.throws(() => f.filtrer(new Float32Array(0), new Float32Array(0), e), { name: 'RangeError' });
});
