import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/refraction-fond.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/refraction-fond.js' });
const empreinte = (uv) => createHash('sha256').update(JSON.stringify(Array.from(uv))).digest('hex');
const proche = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) <= tol, a + ' != ' + b);

function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  let allocations = 0;
  const tableau = new Proxy(Float32Array, { construct(cible, args) {
    allocations++;
    return Reflect.construct(cible, args);
  } });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array: tableau,
    BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), document: undefined, window: undefined
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, effet: contexte.BITUME.poste['refraction-fond'], allocations: () => allocations };
}

test('réfraction : enveloppe autonome, registre et taille', () => {
  const { contexte, effet } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['refraction-fond', 'temoin']);
  assert.equal(typeof effet.creer, 'function');
  assert.equal(typeof effet.calculer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|import|export)\b|\bMath\s*\.\s*random\b/);
});

test('réfraction : normale unitaire, sens UV, amplitude maximale et force bornée', () => {
  const { effet } = charger(), e = effet.creer({ largeur: 1920, hauteur: 1080 });
  for (const [nx, ny, nz] of [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [.3, .4, Math.sqrt(.75)], [0, 0, 1]]) {
    for (const force of [0, .001, .018, .05, 2, -1]) {
      const uv = effet.calculer(e, .5, .5, nx, ny, nz, force);
      const f = Math.max(0, Math.min(.05, force));
      proche(uv[2], .5 + nx * f);
      proche(uv[3], .5 - ny * f);
      assert.ok(Math.hypot(uv[2] - .5, uv[3] - .5) <= .0500001);
    }
  }
  const a = empreinte(effet.calculer(e, .5, .5, 3, 4, 12, .05));
  for (const facteur of [1e-300, 1e300, 1 / 13]) {
    assert.equal(empreinte(effet.calculer(e, .5, .5, 3 * facteur, 4 * facteur, 12 * facteur, .05)), a);
  }
});

test('réfraction : dispersion rouge +1 px et bleu -1 px, toutes résolutions', () => {
  const { effet } = charger();
  for (const [largeur, hauteur] of [[320, 720], [1920, 1080], [3840, 2160], [7680, 4320]]) {
    const e = effet.creer({ largeur, hauteur });
    for (const f of [.001, .018, .05]) for (const n of [[0, 0, 1], [.8, -.6, 0], [-.8, .6, 0]]) {
      const uv = effet.calculer(e, .5, .5, ...n, f);
      proche((uv[0] - uv[2]) * largeur, 1, .001);
      proche((uv[2] - uv[4]) * largeur, 1, .001);
      assert.equal(uv[1], uv[3]);
      assert.equal(uv[3], uv[5]);
    }
    const uv = effet.calculer(e, .25, .75, .8, -.6, 0, 0);
    assert.deepEqual(Array.from(uv), [.25, .75, .25, .75, .25, .75]);
  }
});

test('réfraction : ni NaN ni infini, échantillonnage sans débordement', () => {
  const { effet } = charger();
  const valeurs = [NaN, Infinity, -Infinity, -10, -1, 0, .5, 1, 10, Number.MAX_VALUE, Number.MIN_VALUE];
  for (const options of [undefined, null, false, {}, { largeur: 0, hauteur: -2, force: 10 }, { largeur: NaN, hauteur: Infinity, force: NaN }]) {
    const e = effet.creer(options);
    assert.ok(e.largeur >= 1 && e.hauteur >= 1 && e.force >= 0 && e.force <= .05);
    for (const a of valeurs) for (const b of valeurs) {
      const uv = effet.calculer(e, a, b, a, b, -a, .05);
      assert.ok(uv.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
      const neutre = effet.calculer(e, a, b, 1, 1, 1, NaN);
      assert.ok(neutre.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
      assert.equal(neutre[0], neutre[2]);
      assert.equal(neutre[2], neutre[4]);
    }
  }
  const e = effet.creer({ largeur: 1920 });
  assert.deepEqual(Array.from(effet.calculer(e, 1, 0, 1, 1, 0, .05)), [1, 0, 1, 0, 1, 0]);
  assert.deepEqual(Array.from(effet.calculer(e, 0, 1, -1, -1, 0, .05)), [0, 1, 0, 1, 0, 1]);
});

test('réfraction : déterminisme, indépendance des états et saisons sans effet', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ largeur: 2560, hauteur: 1440, force: .018 });
  const x = a.effet.creer(options), y = b.effet.creer(options);
  const calcul = (effet, e) => empreinte(effet.calculer(e, .48, .71, -.2, .4, 1));
  const attendu = calcul(a.effet, x);
  assert.equal(calcul(b.effet, y), attendu);
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    const autre = a.effet.creer({ ...options, saison, graine: 46 });
    assert.equal(calcul(a.effet, autre), attendu);
    a.effet.calculer(autre, .1, .2, 1, -1, 0, .05);
    assert.equal(empreinte(x.uv), attendu);
    assert.equal(calcul(a.effet, x), attendu);
  }
  assert.deepEqual(options, { largeur: 2560, hauteur: 1440, force: .018 });
});

test('réfraction : tampon unique, aucun nouveau Float32Array après création', () => {
  const { effet, allocations } = charger(), e = effet.creer(), autre = effet.creer();
  const tampon = e.uv;
  assert.ok(tampon instanceof Float32Array);
  assert.equal(tampon.length, 6);
  assert.notEqual(tampon, autre.uv);
  assert.equal(allocations(), 2);
  for (let i = 0; i < 100000; i++) {
    const t = i / 100000;
    assert.equal(effet.calculer(e, t, 1 - t, Math.sin(i), Math.cos(i), .5, .05 * t), tampon);
  }
  assert.equal(allocations(), 2);
  assert.deepEqual(Array.from(autre.uv), [0, 0, 0, 0, 0, 0]);
});
