import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halo-soleil-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/halo-soleil-a.js' });
const deg = Math.PI / 180;
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    performance: Object.freeze({ now: interdit('performance.now') }) },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['halo-soleil-a', 'temoin']);
  return contexte.BITUME.poste['halo-soleil-a'];
}
const p = charger();
const zero = c => c.every(v => v === 0);
const invalide = [undefined, null, NaN, Infinity, -Infinity, '0', {}, []];

test('halo : contrat autonome, taille et fonctions pures', () => {
  assert.deepEqual(Object.keys(p).sort(), ['profil', 'scintille']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random|\bimport\b/);
});

test('halo : RGB linéaire fini, borné, radial et décroissant', () => {
  for (let h = -8; h <= 90; h += 2) {
    let prec = p.profil(0, h * deg);
    for (let i = 0; i <= 1600; i++) {
      const a = i * .2 / 1600, c = p.profil(a, h * deg);
      assert.ok(Array.isArray(c) && c.length === 3 && Object.isFrozen(c));
      assert.strictEqual(c, p.profil(-a, h * deg));
      for (let k = 0; k < 3; k++) {
        assert.ok(Number.isFinite(c[k]) && c[k] >= 0 && c[k] <= 1);
        assert.ok(c[k] <= prec[k] + 1e-12);
      }
      assert.ok(c[0] >= c[1] && c[1] >= c[2]);
      prec = c;
    }
  }
});

test('halo : cœur crème, couronne ambre, voile et échelle angulaire', () => {
  const h = 8 * deg, c = p.profil(0, h), m = p.profil(1.4 * deg, h), v = p.profil(4 * deg, h);
  assert.ok(c[0] > .95 && c[1] > .8 && c[2] > .6);
  assert.ok(m[0] > .1 && m[0] < .3 && m[0] > 1.6 * m[1] && m[1] > 2 * m[2]);
  assert.ok(v[0] > .015 && v[0] < .06);
  assert.ok(zero(p.profil(11 * deg, h)) && zero(p.profil(0, -6 * deg)));
  assert.ok(p.profil(0, -2 * deg)[0] < c[0]);
  assert.ok(p.profil(3 * deg, 60 * deg)[0] < p.profil(3 * deg, h)[0]);
});

test('halo : échantillonnage fin et absence de ressaut radial visible', () => {
  let max = 0;
  for (const h of [0, 8, 25, 60]) {
    let a = p.profil(0, h * deg);
    for (let i = 1; i <= 20000; i++) {
      const b = p.profil(.19 * i / 20000, h * deg);
      for (let k = 0; k < 3; k++) max = Math.max(max, Math.abs(b[k] - a[k]));
      a = b;
    }
  }
  assert.ok(max < .016, 'saut linéaire maximal : ' + max);
});

test('halo : entrées invalides et triplets préalloués immuables', () => {
  for (const x of invalide) {
    assert.ok(zero(p.profil(x, .1)));
    assert.strictEqual(p.profil(.01, x), p.profil(.01, 10 * deg));
    assert.equal(p.scintille(x), p.scintille(0));
  }
  const c = p.profil(.01, .1);
  assert.throws(() => { c[0] = 123; }, TypeError);
  for (let i = 0; i < 1000; i++) {
    p.profil(i * .0001, .2);
    assert.strictEqual(p.profil(.01, .1), c);
  }
});

test('halo : scintillement lent, borné et non constant', () => {
  let min = 1, max = 0, prec = p.scintille(0);
  for (let i = 0; i <= 60000; i++) {
    const v = p.scintille(i / 100);
    assert.ok(Number.isFinite(v) && v >= .879999 && v <= 1.000001);
    assert.ok(Math.abs(v - prec) <= .00034);
    min = Math.min(min, v); max = Math.max(max, v); prec = v;
  }
  assert.ok(max - min > .08);
  assert.ok(Number.isFinite(p.scintille(Number.MAX_VALUE)));
});

test('halo : déterminisme intercalé et entre VM', () => {
  const q = charger();
  const mesures = module => Array.from({ length: 256 }, (_, i) => [
    module.profil(i * .0008, (i % 70 - 6) * deg), module.scintille(i * .273)
  ]);
  const attendu = empreinte(mesures(p));
  p.profil(.12, 1); p.scintille(-67);
  assert.equal(empreinte(mesures(p)), attendu);
  assert.equal(empreinte(mesures(q)), attendu);
});
