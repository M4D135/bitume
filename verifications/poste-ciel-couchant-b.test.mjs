import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/ciel-couchant-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/ciel-couchant-b.js' });
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const distance = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
const rayon = (az, h) => [Math.cos(h) * Math.cos(az), Math.sin(h), Math.cos(h) * Math.sin(az)];
const soleil = Object.freeze(rayon(.50, .16));
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['ciel-couchant-b', 'temoin']);
  const f = contexte.BITUME.poste['ciel-couchant-b'].couleur;
  assert.equal(typeof f, 'function');
  return f;
}
function verifier(rgb) {
  assert.equal(rgb.length, 3);
  for (const v of rgb) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'RGB linéaire borné : ' + v);
}

test('ciel : registre autonome, budget de source et dépendances interdites', () => {
  const f = charger();
  verifier(f());
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
});

test('ciel : sphère complète, cinq couvertures, trois positions solaires', () => {
  const f = charger(), sortie = new Float64Array(3);
  for (const s of [soleil, rayon(-2.2, .06), rayon(2.7, 1.1)]) {
    for (const c of [0, .13, .46, .8, 1]) {
      for (let j = 0; j <= 36; j++) for (let i = 0; i < 72; i++) {
        assert.equal(f(rayon(i * Math.PI / 36, (j / 36 - .5) * Math.PI), s, c, sortie), sortie);
        verifier(sortie);
      }
    }
  }
});

test('ciel : repli NaN, vecteurs extrêmes, bornage de couverture', () => {
  const f = charger();
  for (const v of [undefined, null, [], {}, [0, 0, 0], [NaN, Infinity, -Infinity],
    [Number.MAX_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE], [Number.MIN_VALUE, 0, 0]]) {
    for (const c of [undefined, null, NaN, Infinity, -Infinity, -10, 10]) verifier(f(v, v, c));
  }
  const d = rayon(.83, .25);
  assert.equal(distance(f(d, soleil, -10), f(d, soleil, 0)), 0);
  assert.equal(distance(f(d, soleil, 10), f(d, soleil, 1)), 0);
  assert.equal(distance(f(d, soleil), f(d, soleil, .46)), 0);
  assert.ok(distance(f(d, soleil, .5), f(d.map(x => x * 2e120), soleil.map(x => x * 1e-120), .5)) < 1e-12);
  assert.ok(distance(f(d, soleil, .5), f({ x: d[0], y: d[1], z: d[2] }, soleil, .5)) < 1e-12);
});

test('ciel : horizon continu, couture 2pi, zénith et voisinages du bruit', () => {
  const f = charger(), e = 1e-6;
  for (const c of [0, .46, 1]) {
    for (let i = 0; i < 80; i++) {
      const a = i * Math.PI / 40;
      assert.ok(distance(f(rayon(a, e), soleil, c), f(rayon(a, -e), soleil, c)) < .0001);
      assert.ok(distance(f(rayon(a, Math.PI / 2 - e), soleil, c), f([0, 1, 0], soleil, c)) < .0001);
      for (const h of [.07, .15, .29, .45, .72, 1.1]) {
        const d = rayon(a, h);
        const rgb = f(d, soleil, c);
        assert.ok(distance(rgb, f(rayon(a + e, h), soleil, c)) < .001);
        assert.ok(distance(rgb, f(rayon(a, h + e), soleil, c)) < .001);
        assert.ok(distance(rgb, f(d, soleil, c + e)) < .0001);
        assert.ok(distance(rgb, f(d, rayon(.50 + e, .16 - e), c)) < .001);
        assert.ok(distance(f(rayon(-Math.PI, h), soleil, c), f(rayon(Math.PI, h), soleil, c)) < 1e-12);
      }
    }
  }
});

test('ciel : signature automnale, horizon chaud et anisotropie solaire', () => {
  const f = charger();
  const horizon = f(rayon(.50, 0), soleil, 0), zenith = f([0, 1, 0], soleil, 0);
  const dos = f(rayon(.50 + Math.PI, 0), soleil, 0);
  assert.ok(horizon[0] > zenith[0] + .3 && horizon[0] > dos[0] + .2);
  assert.ok(horizon[0] > horizon[1] && horizon[1] > horizon[2]);
  assert.ok(zenith[0] > zenith[1] && zenith[1] > zenith[2] && zenith[0] - zenith[2] < .05);
  assert.ok(f(soleil, soleil, 0)[0] > .75);
});

test('ciel : couverture effective et nuages irréguliers plutôt que répétitifs', () => {
  const f = charger();
  const residus = [], hauteurs = [];
  for (let i = 0; i < 180; i++) {
    const a = i * Math.PI / 90, d = rayon(a, .20), h = rayon(a, 1.0);
    residus.push(distance(f(d, soleil, .73), f(d, soleil, 0)));
    hauteurs.push(distance(f(h, soleil, .73), f(h, soleil, 0)));
  }
  const moyenne = a => a.reduce((s, v) => s + v, 0) / a.length;
  assert.ok(Math.max(...residus) > .07 && Math.min(...residus) < .02);
  assert.ok(moyenne(residus) > 3 * moyenne(hauteurs));
  assert.ok(new Set(residus.map(x => x.toFixed(5))).size > 100);
  for (const decalage of [45, 60, 90]) {
    assert.ok(moyenne(residus.map((v, i) => Math.abs(v - residus[(i + decalage) % 180]))) > .015);
  }
});

test('ciel : déterminisme, pureté par défaut, sortie préallouée réutilisable', () => {
  const a = charger(), b = charger(), d = Object.freeze(rayon(.7, .23));
  const premier = a(d, soleil, .46), hash = empreinte(premier);
  const sortie = new Float64Array(3);
  for (let i = 0; i < 1000; i++) assert.equal(a(rayon(i * .123, .31), soleil, .7, sortie), sortie);
  assert.equal(empreinte(premier), hash);
  assert.equal(empreinte(a(d, soleil, .46)), hash);
  assert.equal(empreinte(b(d, soleil, .46)), hash);
  assert.equal(a(d, soleil, .46, sortie), sortie);
  assert.equal(distance(sortie, premier), 0);
  premier[0] = 123;
  assert.equal(empreinte(a(d, soleil, .46)), hash);
  assert.equal(distance(sortie, a(d, soleil, .46)), 0);
});
