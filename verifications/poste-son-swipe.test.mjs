import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-swipe.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-swipe.js' });
const tauxUsuels = [8000, 44100, 48000, 96000, 192000];
const graines = [0, 1, 46, -17, 0xffffffff, 'transition', ''];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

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
    WebSocket: interdit('WebSocket'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    setInterval: interdit('setInterval'), Float32Array,
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-swipe', 'temoin']);
  return contexte.BITUME.poste['son-swipe'].creer;
}
function rms(x, taux, debut, fin) {
  let e = 0, a = Math.round(debut * taux), b = Math.round(fin * taux);
  for (let i = a; i < b; i++) e += x[i] * x[i];
  return Math.sqrt(e / (b - a));
}
function verifier(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const { gauche, droite } = son;
  assert.notEqual(gauche.buffer, droite.buffer);
  let crete = 0;
  for (const x of [gauche, droite]) {
    assert.ok(x instanceof Float32Array);
    assert.equal(x.length, Math.round(.24 * taux));
    assert.equal(Math.abs(x[0]), 0); assert.equal(Math.abs(x.at(-1)), 0);
    let somme = 0;
    for (const v of x) {
      assert.ok(Number.isFinite(v)); somme += v;
      crete = Math.max(crete, Math.abs(v));
    }
    assert.ok(Math.abs(somme / x.length) < 1e-8, 'composante continue');
    assert.ok(Math.abs(x[1]) < 1e-3 && Math.abs(x.at(-2)) < 1e-3, 'bords sans clic');
    if (force > 0) {
      assert.ok(rms(x, taux, .035, .155) > .035 * force, 'souffle présent');
      assert.ok(rms(x, taux, .180, .200) > .002 * force, 'queue audible');
      assert.ok(rms(x, taux, .220, .235) < rms(x, taux, .180, .200) * .65, 'queue décroissante');
      assert.ok(rms(x, taux, .225, .240) < rms(x, taux, .035, .155) * .12, 'extinction');
    }
  }
  assert.ok(crete < .9);
  assert.ok(Math.abs(crete - .66 * force) < 1e-6, 'volume normalisé');
}
// Médiane de puissance (Goertzel, fenêtre de Hann), indépendamment de la crête.
function mediane(x, taux, debut, fin) {
  const a = Math.round(debut * taux), n = Math.round(fin * taux) - a;
  const w = Float64Array.from({ length: n }, (_, i) => x[a + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (n - 1))));
  const puissances = [];
  for (let f = 100; f <= 4000; f += 50) {
    const c = 2 * Math.cos(2 * Math.PI * f / taux);
    let s1 = 0, s2 = 0;
    for (const v of w) { const s = v + c * s1 - s2; s2 = s1; s1 = s; }
    puissances.push(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2));
  }
  const total = puissances.reduce((a, b) => a + b, 0);
  let cumul = 0;
  for (let i = 0; i < puissances.length; i++) {
    cumul += puissances[i]; if (cumul >= total / 2) return 100 + 50 * i;
  }
  return 4000;
}

test('son-swipe : registre autonome et code limité à 14 Ko', () => {
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(), 48000);
});
test('son-swipe : durées, crêtes, DC, extinction et absence de NaN', () => {
  const creer = charger();
  for (const taux of tauxUsuels) for (const graine of graines) verifier(creer({ taux, graine }), taux);
});
test('son-swipe : montée spectrale et largeur stéréo', () => {
  const creer = charger(), taux = 48000;
  for (const graine of [0, 46, 20261214, 'transition']) {
    const { gauche, droite } = creer({ taux, graine });
    for (const x of [gauche, droite]) {
      const a = mediane(x, taux, .012, .050), b = mediane(x, taux, .065, .105), c = mediane(x, taux, .125, .167);
      assert.ok(a < 850 && b > a * 1.25 && c > b * 1.35 && c > 1700 && c < 3400, [a, b, c].join('/'));
    }
    let somme = 0, l = 0, d = 0;
    for (let i = 0; i < gauche.length; i++) { somme += gauche[i] * droite[i]; l += gauche[i] ** 2; d += droite[i] ** 2; }
    const correlation = somme / Math.sqrt(l * d);
    assert.ok(correlation > .4 && correlation < .99, 'stéréo compatible mono');
  }
});
test('son-swipe : graines et variantes déterministes, options intactes', () => {
  const a = charger(), b = charger();
  const hashes = graines.map(graine => {
    const o = Object.freeze({ graine, variante: 'ambre', force: .5, taux: 44100 });
    const h = empreinte(a(o)); a({ graine: 13 });
    assert.equal(empreinte(a(o)), h); assert.equal(empreinte(b(o)), h);
    assert.notEqual(empreinte(a({ ...o, variante: 'autre' })), h);
    return h;
  });
  assert.equal(new Set(hashes).size, graines.length);
});
test('son-swipe : entrées invalides, saturation de force et silence', () => {
  const creer = charger(), defaut = empreinte(creer());
  for (const o of [null, 0, false, 'son', {}, { taux: NaN, graine: Infinity, variante: {}, force: NaN }]) assert.equal(empreinte(creer(o)), defaut);
  for (const [taux, attendu] of [[0, 8000], [-1, 8000], [1e9, 192000], [44100.2, 44100]]) verifier(creer({ taux }), attendu);
  for (const force of [0, -4, .25, .75, 4]) verifier(creer({ force }), 48000, Math.max(0, Math.min(1, force)));
  const fort = creer(), faible = creer({ force: .25 });
  for (const k of ['gauche', 'droite']) for (let i = 0; i < fort[k].length; i++) assert.ok(Math.abs(fort[k][i] * .25 - faible[k][i]) < 1e-7);
});
test('son-swipe : tableaux indépendants', () => {
  const creer = charger(), a = creer(), b = creer(), h = empreinte(b);
  a.gauche.fill(1); a.droite.fill(-1);
  assert.equal(empreinte(b), h); assert.equal(empreinte(creer()), h);
});
test('son-swipe : budget de calcul inférieur à 60 ms par seconde audio', () => {
  const global = {};
  vm.compileFunction(source, ['globalThis'])(global);
  const creer = global.BITUME.poste['son-swipe'].creer;
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 10; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let j = 0; j < 5; j++) {
      const debut = performance.now();
      for (let i = 0; i < 20; i++) creer({ taux, graine: i });
      mesures.push((performance.now() - debut) / (20 * .24));
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[2] < 60, taux + ' Hz : ' + mesures[2].toFixed(2) + ' ms/s');
  }
});
