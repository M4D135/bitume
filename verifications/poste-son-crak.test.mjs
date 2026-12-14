import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-crak.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-crak.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'carbone', ''];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require') }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME), ['poste']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-crak', 'temoin']);
  return contexte.BITUME.poste['son-crak'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function rms(c, a, b) {
  let e = 0;
  for (let i = a; i < b; i++) e += c[i] * c[i];
  return Math.sqrt(e / (b - a));
}
function verifier(son, taux, force) {
  const { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const n = Math.round(taux * .050), total = Math.round(taux * .150);
  let crete = 0;
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, total);
    let somme = 0;
    for (let i = 0; i < total; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x) && Math.abs(x) < .9, 'amplitude finie et bornée');
      if (i >= n || force === 0) assert.equal(x, 0, 'silence exact');
      somme += x; crete = Math.max(crete, Math.abs(x));
    }
    assert.ok(Math.abs(somme / total) < 1e-8, 'composante continue négligeable');
    assert.equal(canal[0], 0); assert.equal(canal[n - 1], 0);
    if (force > 0) {
      const attaque = rms(canal, 0, Math.round(taux * .005));
      const queue = rms(canal, Math.round(taux * .040), n);
      assert.ok(attaque > .02 * force, 'attaque audible');
      assert.ok(queue < .08 * attaque, 'résonance fortement amortie');
    }
  }
  assert.notEqual(gauche.buffer, droite.buffer);
  if (force > 0) {
    assert.ok(Math.abs(crete - .82 * force ** .85) < 1e-6);
    assert.notEqual(empreinte({ gauche, droite: gauche }), empreinte(son), 'stéréo distincte');
  } else assert.equal(crete, 0);
  return crete;
}

test('son-crak : registre isolé, autonomie et taille', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|AudioContext)\b/);
  verifier(creer(), 48000, .7);
});

test('son-crak : amplitudes, silence 100 ms et absence de NaN/DC', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of graines) for (const force of [0, .1, .6, 1]) {
      verifier(creer({ taux, graine, force, variante: 'fibre' }), taux, force);
    }
  }
});

test('son-crak : déterminisme, variantes, options et tableaux indépendants', () => {
  const a = charger(), b = charger();
  const signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine, force: .8, taux: 44100, variante: 2 });
    const initial = a(o), h = empreinte(initial);
    signatures.add(h);
    a({ graine: 80 });
    assert.equal(empreinte(a(o)), h);
    assert.equal(empreinte(b(o)), h);
    assert.notEqual(empreinte(a({ ...o, variante: 3 })), h);
    initial.gauche.fill(1); initial.droite.fill(-1);
    assert.equal(empreinte(a(o)), h);
  }
  assert.equal(signatures.size, graines.length);
  const defaut = empreinte(a());
  for (const o of [null, {}, false, { taux: NaN, force: Infinity, graine: {}, variante: [] }]) {
    assert.equal(empreinte(a(o)), defaut);
  }
  verifier(a({ taux: 1, force: 8 }), 8000, 1);
  verifier(a({ taux: 1e12, force: -1 }), 192000, 0);
});

test('son-crak : intensité progressive et attaque large bande', () => {
  const creer = charger(), taux = 48000;
  let derniere = -1;
  for (const force of [0, .05, .2, .5, 1]) {
    const son = creer({ taux, force, graine: 46 });
    const crete = verifier(son, taux, force);
    assert.ok(crete > derniere); derniere = crete;
    if (!force) continue;
    const c = son.gauche, n = Math.round(.005 * taux);
    let diff = 0, signal = 0;
    for (let i = 1; i < n; i++) { diff += (c[i] - c[i - 1]) ** 2; signal += c[i] ** 2; }
    assert.ok(diff / signal > .08, 'composante transitoire haute fréquence');
  }
});

test('son-crak : moins de 60 ms de calcul par seconde générée', t => {
  // Le chronomètre vit uniquement dans le test. Échauffement et médiane pour
  // limiter le bruit de mesure ; inclut les allocations des deux canaux.
  const creer = charger();
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 50; i++) creer({ taux, graine: i, force: 1 });
    const mesures = [];
    for (let k = 0; k < 5; k++) {
      const depart = performance.now();
      for (let i = 0; i < 100; i++) creer({ taux, graine: i, force: 1 });
      mesures.push((performance.now() - depart) / 15);
    }
    const mediane = mesures.sort((a, b) => a - b)[2];
    t.diagnostic(`${taux} Hz : ${mediane.toFixed(2)} ms/s`);
    assert.ok(mediane < 60, 'budget de calcul : ' + mediane.toFixed(2) + ' ms/s');
  }
});
