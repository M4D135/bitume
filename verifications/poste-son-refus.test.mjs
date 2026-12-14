import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-refus.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-refus.js' });
const tauxEssai = [8000, 22050, 44100, 48000, 96000, 192000];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(new Uint8Array(gauche.buffer)).update(new Uint8Array(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    AudioContext: interdit('AudioContext'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['son-refus'].creer };
}

function verifier(son, taux, force = 1) {
  const n = Math.round(taux * .2), m = Math.round(n / 2);
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const canal of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, n);
    let crete = 0;
    for (const x of canal) {
      assert.ok(Number.isFinite(x));
      crete = Math.max(crete, Math.abs(x));
    }
    assert.ok(crete < .9);
    assert.ok(force ? crete > .1 * force : crete === 0);
    for (const [a, b] of [[0, m], [m, n]]) {
      assert.equal(canal[a], 0);
      assert.equal(canal[b - 1], 0);
      let somme = 0, energie1 = 0, energie2 = 0;
      const quart = Math.floor((b - a) / 4);
      for (let i = a; i < b; i++) {
        somme += canal[i];
        if (i < a + quart) energie1 += canal[i] ** 2;
        if (i >= b - quart) energie2 += canal[i] ** 2;
      }
      assert.ok(Math.abs(somme / (b - a)) < 1e-7, 'pas de continu par note');
      assert.ok(energie2 <= .04 * energie1, 'atténuation rapide');
      assert.ok(Math.abs(canal[a + 1]) < .002 && Math.abs(canal[b - 2]) < .002, 'bords sans clic');
    }
  }
}

// Corrélation sinusoïdale : retrouve les fondamentales et harmoniques sans FFT externe.
function amplitude(canal, taux, debut, fin, hz) {
  let re = 0, im = 0;
  for (let i = debut; i < fin; i++) {
    const p = 2 * Math.PI * hz * (i - debut) / taux;
    re += canal[i] * Math.cos(p);
    im += canal[i] * Math.sin(p);
  }
  return Math.hypot(re, im) / (fin - debut);
}
function fondamentale(canal, taux, a, b) {
  let f = 0, max = 0;
  for (let hz = 275; hz <= 455; hz++) {
    const v = amplitude(canal, taux, a, b, hz);
    if (v > max) { f = hz; max = v; }
  }
  return f;
}

test('son-refus : autonomie, registre et taille', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-refus', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  verifier(creer(), 48000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|AudioContext)\b|\bMath\s*\.\s*random/);
});

test('son-refus : durée, amplitudes, continuité et atténuation', () => {
  const { creer } = charger();
  for (const taux of tauxEssai) for (const variante of [0, 1, 2]) {
    for (const force of [0, .3, 1]) verifier(creer({ taux, variante, force }), taux, force);
  }
});

test('son-refus : tierce mineure descendante et carré adouci', () => {
  const { creer } = charger(), taux = 48000;
  for (const [variante, attendu] of [[0, 392], [1, 349.228231433], [2, 440]]) {
    const { gauche } = creer({ taux, variante });
    const f1 = fondamentale(gauche, taux, 0, 4800), f2 = fondamentale(gauche, taux, 4800, 9600);
    assert.ok(Math.abs(f1 - attendu) <= 2 && Math.abs(f2 - attendu * 2 ** (-3 / 12)) <= 2);
    assert.ok(Math.abs(12 * Math.log2(f1 / f2) - 3) < .12);
    const a1 = amplitude(gauche, taux, 0, 4800, attendu);
    const a2 = amplitude(gauche, taux, 0, 4800, 2 * attendu);
    const a3 = amplitude(gauche, taux, 0, 4800, 3 * attendu);
    assert.ok(a2 / a1 < .03 && a3 / a1 > .14 && a3 / a1 < .24);
  }
});

test('son-refus : déterminisme, variantes, options et tableaux indépendants', () => {
  const { creer } = charger(), autre = charger().creer;
  const defaut = empreinte(creer());
  for (const o of [null, false, {}, { taux: NaN, force: Infinity, graine: NaN }, { taux: -1, variante: 'x' }]) {
    assert.equal(empreinte(creer(o)), defaut);
  }
  const graines = [0, 1, -17, 0xffffffff, 'refus', ''];
  const resultats = graines.map(graine => {
    const o = Object.freeze({ graine, taux: 44100, force: .8 });
    const son = creer(o), hash = empreinte(son);
    creer({ graine: 123, variante: 2 });
    assert.equal(empreinte(creer(o)), hash);
    assert.equal(empreinte(autre(o)), hash);
    son.gauche[10] = 123;
    assert.notEqual(son.droite[10], 123);
    assert.equal(empreinte(creer(o)), hash);
    return hash;
  });
  assert.equal(new Set(resultats).size, graines.length);
  assert.notEqual(empreinte(creer({ variante: 1 })), defaut);
  assert.equal(empreinte(creer({ force: 9 })), defaut);
  verifier(creer({ force: -1 }), 48000, 0);
});

test('son-refus : coût médian inférieur à 60 ms par seconde audio', () => {
  const { creer } = charger();
  for (const taux of [48000, 192000]) {
    const o = { taux, graine: 17 };
    for (let i = 0; i < 10; i++) creer(o);
    const mesures = [];
    for (let passe = 0; passe < 5; passe++) {
      const debut = performance.now();
      for (let i = 0; i < 10; i++) creer(o);
      mesures.push((performance.now() - debut) / 2);
    }
    mesures.sort((a, b) => a - b);
    console.log(taux + ' Hz : ' + mesures[2].toFixed(2) + ' ms/s audio');
    assert.ok(mesures[2] < 60, 'budget CPU : ' + mesures[2] + ' ms/s');
  }
});
