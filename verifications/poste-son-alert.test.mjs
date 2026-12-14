import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-alert.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-alert.js' });
const tauxTest = [8000, 11025, 22050, 44100, 44101, 48000, 96000, 192000];
const empreinte = a => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-alert', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  return contexte.BITUME.poste['son-alert'].creer;
}

function puissance(a, taux, hz) {
  let re = 0, im = 0;
  const debut = Math.round(.02 * taux), fin = Math.round(.06 * taux);
  for (let i = debut; i < fin; i++) {
    const p = 2 * Math.PI * hz * i / taux;
    re += a[i] * Math.cos(p);
    im += a[i] * Math.sin(p);
  }
  return re * re + im * im;
}

test('son-alert : module autonome et budget de code', () => {
  assert.equal(typeof charger(), 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
});

test('son-alert : cadence, durée, amplitude, DC et boucle sans clic', () => {
  const creer = charger();
  for (const taux of tauxTest) {
    const { gauche, droite } = creer({ taux, force: 1 });
    const n = Math.round(taux * .08);
    const debuts = [0, Math.round(taux * .12), Math.round(taux * .24)];
    assert.equal(Object.prototype.toString.call(gauche), '[object Float32Array]');
    assert.equal(Object.prototype.toString.call(droite), '[object Float32Array]');
    assert.equal(gauche.length, 2 * taux);
    assert.equal(droite.length, gauche.length);
    assert.notEqual(gauche.buffer, droite.buffer);
    assert.equal(empreinte(gauche), empreinte(droite));
    let crete = 0, somme = 0;
    for (let i = 0; i < gauche.length; i++) {
      const x = gauche[i];
      assert.ok(Number.isFinite(x) && Math.abs(x) < .9);
      crete = Math.max(crete, Math.abs(x));
      somme += x;
      if (!debuts.some(d => i >= d && i < d + n)) assert.equal(x, 0);
    }
    assert.ok(crete > .60 && crete <= .721);
    assert.ok(Math.abs(somme / gauche.length) < 1e-12);
    for (const d of debuts) {
      assert.equal(gauche[d], 0);
      assert.equal(gauche[d + n - 1], 0);
      assert.ok(Math.abs(gauche[d + 1]) < .003);
      assert.ok(Math.abs(gauche[d + n - 2]) < .003);
      assert.equal(empreinte(gauche.subarray(d, d + n)), empreinte(gauche.subarray(0, n)));
      for (let i = 0; i < n; i++) assert.ok(gauche[d + i] === -gauche[d + n - 1 - i]);
    }
    assert.equal(gauche.at(-1), gauche[0]);
    assert.ok(Math.abs(n / taux - .08) <= 1 / taux);
    assert.ok(Math.abs((debuts[1] - n) / taux - .04) <= 1 / taux);
    assert.ok(Math.abs((debuts[2] - debuts[1] - n) / taux - .04) <= 1 / taux);
    const cible = puissance(gauche, taux, 3000);
    for (const hz of [800, 1500, 2900, 3100, 3500]) assert.ok(cible > 100 * puissance(gauche, taux, hz));
  }
});

test('son-alert : force, taux hors domaine et valeurs par défaut', () => {
  const creer = charger(), attendu = empreinte(creer().gauche);
  for (const o of [undefined, null, false, 0, {}, { taux: NaN }, { taux: 6000 }, { taux: Infinity }, { taux: 1e9 }, { force: NaN }, { force: Infinity }]) {
    assert.equal(empreinte(creer(o).gauche), attendu);
  }
  assert.equal(creer({ taux: 44100.2 }).gauche.length, 88200);
  for (const force of [0, -1]) assert.ok(creer({ force }).gauche.every(x => x === 0));
  const a = creer({ force: 1 }).gauche, b = creer({ force: .5 }).gauche;
  assert.equal(empreinte(a), empreinte(creer({ force: 4 }).gauche));
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] * .5 - b[i]) < 1e-7);
});

test('son-alert : déterminisme, signature fixe et indépendance des buffers', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 44101, graine: 'ambre', force: .7, variante: 2 });
  const a = creer(options), attendu = empreinte(a.gauche);
  creer({ taux: 8000, force: 0 });
  assert.equal(empreinte(autre(options).gauche), attendu);
  assert.equal(empreinte(creer({ ...options, graine: 47, variante: 8 }).gauche), attendu);
  a.gauche[10] = .9;
  assert.equal(empreinte(a.droite), attendu);
  assert.equal(empreinte(creer(options).gauche), attendu);
});

test('son-alert : coût de synthèse inférieur à 60 ms par seconde', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    creer({ taux });
    const temps = [];
    for (let i = 0; i < 7; i++) {
      const debut = performance.now();
      creer({ taux });
      temps.push((performance.now() - debut) / 2);
    }
    temps.sort((a, b) => a - b);
    assert.ok(temps[3] < 60, taux + ' Hz : ' + temps[3] + ' ms/s');
  }
});
