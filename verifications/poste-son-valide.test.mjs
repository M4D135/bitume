import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-valide.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-valide.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-valide', 'temoin']);
  return contexte.BITUME.poste['son-valide'].creer;
}
function verifier(son, taux, silencieux = false) {
  let crete = 0;
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const canal of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, Math.round(.25 * taux));
    assert.equal(canal[0], 0); assert.equal(canal.at(-1), 0);
    assert.ok(Math.abs(canal[1]) < .001 && Math.abs(canal.at(-2)) < .001);
    let somme = 0, pic = 0;
    for (const x of canal) {
      assert.ok(Number.isFinite(x));
      pic = Math.max(pic, Math.abs(x)); somme += x;
    }
    assert.ok(pic < .9, 'crête ' + pic);
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'composante continue');
    if (silencieux) assert.equal(pic, 0); else assert.ok(pic > 0);
    crete = Math.max(crete, pic);
  }
  return crete;
}
// Projection complexe sous fenêtre de Hann : vérifie les deux fondamentales
// dans les plages isolées, et leur coexistence dans la plage commune.
function energie(canal, taux, f, debut, fin) {
  let re = 0, im = 0;
  const a = Math.round(debut * taux), b = Math.round(fin * taux), n = b - a;
  for (let j = 0; j < n; j++) {
    const w = .5 - .5 * Math.cos(2 * Math.PI * j / (n - 1));
    const phi = 2 * Math.PI * f * (a + j) / taux;
    const x = canal[a + j] * w;
    re += x * Math.cos(phi); im += x * Math.sin(phi);
  }
  return Math.hypot(re, im) / n;
}

test('son-valide : module autonome et taille', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof charger(), 'function');
  assert.doesNotMatch(source, /Math\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|import|export)\b/);
});
test('son-valide : durée, amplitudes, silence aux bords et DC', () => {
  const creer = charger(); let pic = 0;
  for (const taux of [8000, 16000, 22050, 44100, 48000, 96000, 192000]) {
    for (const variante of [0, 1, 2]) {
      for (const graine of [0, 46, -17, 0xffffffff, 'ambre']) {
        pic = Math.max(pic, verifier(creer({ taux, graine, variante, force: 1 }), taux));
      }
    }
  }
  verifier(creer({ force: 0 }), 48000, true);
  assert.ok(pic > .3);
  console.log('Crête maximale sur 105 combinaisons :', pic.toFixed(6));
});
test('son-valide : deux sinus, quinte montante juste et recouvrement', () => {
  const creer = charger(), taux = 48000;
  for (const [variante, f] of [392, 440, 349.228].entries()) {
    const c = creer({ taux, variante, force: 1 }).gauche, q = 1.5 * f;
    const e = (freq, a, b) => energie(c, taux, freq, a, b);
    assert.ok(e(f, .02, .065) > 20 * e(q, .02, .065));
    assert.ok(e(q, .18, .23) > 20 * e(f, .18, .23));
    assert.ok(e(f, .095, .135) > .015 && e(q, .095, .135) > .015);
    assert.ok(e(2*f, .02, .065) < .02 * e(f, .02, .065));
    assert.ok(e(2*q, .18, .23) < .02 * e(q, .18, .23));
  }
});
test('son-valide : déterminisme, variantes, options non modifiées et tableaux indépendants', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 44100, graine: 'ambre', force: .7, variante: 2 });
  const son = a(o), h = empreinte(son);
  a({ graine: 123 });
  assert.equal(empreinte(a(o)), h); assert.equal(empreinte(b(o)), h);
  assert.notEqual(empreinte(a({ ...o, graine: 7 })), h);
  assert.notEqual(empreinte(a({ ...o, variante: 1 })), h);
  son.gauche[10] = 123;
  assert.equal(empreinte(a(o)), h);
  assert.notEqual(son.droite[10], 123);
});
test('son-valide : repli hors domaine et force proportionnelle', () => {
  const creer = charger(), h = empreinte(creer());
  for (const o of [null, false, {}, { taux: NaN, force: Infinity, variante: NaN, graine: {} }]) {
    assert.equal(empreinte(creer(o)), h);
  }
  verifier(creer({ taux: -1, force: -1 }), 8000, true);
  verifier(creer({ taux: 1e9, force: 2 }), 192000);
  const a = creer({ force: 1 }), b = creer({ force: .5 });
  for (let i = 0; i < a.gauche.length; i++) assert.ok(Math.abs(.5 * a.gauche[i] - b.gauche[i]) < 1e-7);
});
test('son-valide : budget CPU inférieur à 60 ms par seconde de son', () => {
  const creer = charger(), taux = 192000;
  for (let i = 0; i < 12; i++) creer({ taux, graine: i });
  const mesures = [];
  for (let j = 0; j < 5; j++) {
    const debut = performance.now();
    for (let i = 0; i < 16; i++) creer({ taux, graine: i, variante: i % 3 });
    mesures.push((performance.now() - debut) / 4);
  }
  mesures.sort((a, b) => a - b);
  console.log('CPU médian à 192 kHz :', mesures[2].toFixed(2), 'ms/s');
  assert.ok(mesures[2] < 60, 'CPU : ' + mesures[2] + ' ms/s');
});
