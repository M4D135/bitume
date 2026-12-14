import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-clic-doux.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-clic-doux.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'ambre', ''];
const tauxTestes = [8000, 16000, 22050, 44100, 48000, 96000, 192000];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-clic-doux', 'temoin']);
  return contexte.BITUME.poste['son-clic-doux'].creer;
}

function rms(a) {
  let e = 0;
  for (const x of a) e += x * x;
  return Math.sqrt(e / a.length);
}

function puissance(a, taux, f) {
  let re = 0, im = 0;
  for (let i = 0; i < a.length; i++) {
    const w = 2 * Math.PI * f * i / taux;
    re += a[i] * Math.cos(w); im += a[i] * Math.sin(w);
  }
  return re * re + im * im;
}

test('clic doux : module autonome, API et taille', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.deepEqual(Object.keys(creer()).sort(), ['droite', 'gauche']);
});

test('clic doux : 40 ms, échantillons finis, crête, DC et volume constant', () => {
  const creer = charger();
  for (const taux of tauxTestes) for (const graine of graines) {
    const { gauche, droite } = creer({ taux, graine });
    assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
    assert.notEqual(gauche.buffer, droite.buffer);
    assert.equal(gauche.length, Math.round(.040 * taux));
    assert.equal(droite.length, gauche.length);
    for (const a of [gauche, droite]) {
      let dc = 0;
      for (const x of a) { assert.ok(Number.isFinite(x) && Math.abs(x) < .9); dc += x; }
      assert.ok(Math.abs(dc / a.length) < 1e-8);
      assert.ok(Math.abs(rms(a) - .028) < 1e-7);
      assert.ok(Math.abs(a[0]) === 0 && Math.abs(a[a.length - 1]) === 0);
      assert.ok(rms(a.slice(Math.round(.020 * taux))) < rms(a.slice(0, Math.round(.004 * taux))) / 20);
    }
    assert.deepEqual(gauche, droite);
  }
});

test('clic doux : spectre centré près de 2 kHz et queue amortie', () => {
  const creer = charger();
  for (const taux of [16000, 44100, 48000, 96000]) for (const graine of [0, 46, 'ambre']) {
    const { gauche: a } = creer({ taux, graine });
    let max = 0, sommet = 0;
    for (let f = 500; f <= 3500; f += 25) {
      const p = puissance(a, taux, f);
      if (p > max) { max = p; sommet = f; }
    }
    assert.ok(sommet >= 1700 && sommet <= 2300, 'pic spectral : ' + sommet);
    assert.ok(puissance(a, taux, 300) < max / 8);
    assert.ok(puissance(a, taux, 3900) < max / 8);
    const queue = a.slice(Math.round(.025 * taux), Math.round(.033 * taux));
    assert.ok(rms(queue) > 1e-6 && rms(queue) < .004);
  }
});

test('clic doux : déterminisme, options invalides, indépendance des buffers', () => {
  const creer = charger(), autre = charger();
  const defaut = empreinte(creer());
  for (const options of [null, false, 0, {}, { taux: NaN }, { taux: Infinity }, { graine: NaN }, { graine: {} }]) {
    assert.equal(empreinte(creer(options)), defaut);
  }
  for (const taux of [-1, 1, 8000, 192000, 1e12]) {
    const n = Math.round(.040 * Math.min(192000, Math.max(8000, taux)));
    assert.equal(creer({ taux }).gauche.length, n);
  }
  const signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 48000, graine });
    const a = creer(o), attendu = empreinte(a);
    signatures.add(attendu);
    creer({ graine: 123, taux: 22050 });
    assert.equal(empreinte(creer(o)), attendu);
    assert.equal(empreinte(autre(o)), attendu);
    assert.equal(empreinte(creer({ ...o, force: 0, variante: 'autre' })), attendu);
    a.gauche[0] = 123;
    assert.equal(a.droite[0], 0);
    assert.equal(empreinte(creer(o)), attendu);
  }
  assert.equal(signatures.size, graines.length);
});

test('clic doux : coût de synthèse inférieur à 60 ms par seconde produite', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 50; i++) creer({ taux, graine: i });
    let meilleur = Infinity;
    for (let essai = 0; essai < 3; essai++) {
      const debut = performance.now();
      for (let i = 0; i < 50; i++) creer({ taux, graine: i });
      meilleur = Math.min(meilleur, (performance.now() - debut) / 2);
    }
    assert.ok(meilleur < 60, taux + ' Hz : ' + meilleur.toFixed(2) + ' ms/s');
  }
});
