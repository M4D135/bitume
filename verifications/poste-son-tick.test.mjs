import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-tick.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-tick.js' });
const tauxUsuels = [11025, 16000, 22050, 32000, 44100, 48000, 88200, 96000, 192000, 384000];
const empreinte = signal => createHash('sha256').update(new Uint8Array(signal.gauche.buffer))
  .update(new Uint8Array(signal.droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array, BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const poste = contexte.BITUME.poste['son-tick'];
  assert.equal(typeof poste?.creer, 'function');
  return { contexte, creer: poste.creer };
}

const crete = s => s.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
const moyenne = s => s.reduce((a, x) => a + x, 0) / s.length;
const energie = s => s.reduce((a, x) => a + x*x, 0);

function verifier(signal, taux, force = 1) {
  const { gauche, droite } = signal;
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.notEqual(gauche.buffer, droite.buffer);
  assert.equal(gauche.length, Math.max(1, Math.round(taux * .015)));
  assert.equal(droite.length, gauche.length);
  assert.deepEqual(gauche, droite, 'comptage centré, sans panoramique');
  for (const canal of [gauche, droite]) {
    assert.ok(canal.every(Number.isFinite), 'ni NaN ni infini');
    assert.ok(crete(canal) < .9, 'aucune saturation');
    assert.ok(Math.abs(moyenne(canal)) < 1e-8, 'composante continue supprimée');
    assert.equal(canal[0], 0, 'raccord initial avec le silence');
    assert.equal(canal.at(-1), 0, 'raccord final avec le silence');
    const cible = taux <= 8000 ? 0 : .22 * force;
    assert.ok(Math.abs(crete(canal) - cible) < 3e-8, 'volume calibré');
  }
}

function puissance(s, taux, f) {
  let re = 0, im = 0;
  for (let i = 0; i < s.length; i++) {
    const a = 2 * Math.PI * f * i / taux;
    re += s[i] * Math.cos(a);
    im += s[i] * Math.sin(a);
  }
  return re*re + im*im;
}

test('son-tick : module autonome et ajout limité au registre', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-tick', 'temoin']);
  assert.deepEqual(Object.keys(creer()).sort(), ['droite', 'gauche']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('son-tick : durée, amplitude, DC et raccords pour chaque taux et force', () => {
  const { creer } = charger();
  for (const taux of [...tauxUsuels, 1, 8000, 8001]) {
    for (const force of [0, .1, .5, 1]) verifier(creer({ taux, force }), taux, force);
  }
});

test('son-tick : attaque immédiate, décroissance sèche et unique porteuse 4 kHz', () => {
  const { creer } = charger();
  for (const taux of [16000, 22050, 44100, 48000, 96000, 192000]) {
    const s = creer({ taux }).gauche;
    const avant = s.subarray(0, Math.ceil(taux * .0004));
    assert.ok(crete(avant) >= .9 * crete(s), 'pic dans les 0,4 premières ms');
    assert.ok(energie(s.subarray(0, Math.round(taux * .005))) / energie(s) > .96, 'pas de réverbération');
    assert.ok(crete(s.subarray(Math.round(taux * .013))) < .002, 'extinction de la queue');
    let maximum = -Infinity, dominante = 0;
    for (let f = 3000; f <= 5000; f += 10) {
      const p = puissance(s, taux, f);
      if (p > maximum) { maximum = p; dominante = f; }
    }
    assert.ok(Math.abs(dominante - 4000) <= 30, 'porteuse à 4 kHz : ' + dominante);
    assert.ok(puissance(s, taux, 1000) < maximum * .005, 'hors bande faible');
    if (taux > 16000) assert.ok(puissance(s, taux, 8000) < maximum * .005, 'pas de deuxième harmonique');
  }
});

test('son-tick : silence total entre deux impulsions séparées de 35 ms', () => {
  const { creer } = charger();
  const taux = 48000, a = creer({ taux }).gauche, intervalle = Math.round(taux * .050);
  const sequence = new Float32Array(intervalle + a.length);
  sequence.set(a, 0); sequence.set(a, intervalle);
  assert.ok(sequence.subarray(a.length, intervalle).every(x => x === 0));
  assert.equal(sequence[a.length - 1], 0);
  assert.equal(sequence[intervalle], 0);
});

test('son-tick : options invalides, NaN, bornage et valeurs par défaut', () => {
  const { creer } = charger();
  const defaut = empreinte(creer());
  for (const o of [undefined, null, false, 0, 'tick', {}]) assert.equal(empreinte(creer(o)), defaut);
  for (const taux of [undefined, null, NaN, Infinity, -1, 0, 48000.5, '48000', 384001])
    assert.equal(empreinte(creer({ taux })), defaut);
  for (const force of [undefined, null, NaN, Infinity, -Infinity, '1', 42])
    assert.equal(empreinte(creer({ force })), defaut);
  verifier(creer({ force: -1 }), 48000, 0);
});

test('son-tick : déterminisme inter-VM, graine/variante neutres, force linéaire', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ taux: 48000, graine: 'tick', force: .5, variante: 2 });
  const attendu = empreinte(a.creer(options));
  for (const graine of [0, 1, -17, 'autre', null, NaN]) {
    a.creer({ taux: 44100, force: 0 });
    assert.equal(empreinte(a.creer({ ...options, graine, variante: graine })), attendu);
    assert.equal(empreinte(b.creer(options)), attendu);
  }
  assert.equal(options.force, .5);
  const plein = a.creer({ taux: 48000 }).gauche, demi = a.creer(options).gauche;
  for (let i = 0; i < plein.length; i++) assert.ok(Math.abs(plein[i] * .5 - demi[i]) < 1e-8);
});

test('son-tick : tampons indépendants entre canaux et créations', () => {
  const { creer } = charger();
  const a = creer(), b = creer(), attendu = empreinte(b);
  a.gauche[1] = 123;
  assert.notEqual(a.droite[1], 123);
  a.droite[1] = -123;
  assert.equal(empreinte(b), attendu);
  assert.equal(empreinte(creer()), attendu);
});

test('son-tick : coût moyen inférieur à 60 ms par seconde à 48, 96, 192 et 384 kHz', () => {
  // Contexte VM non instrumenté pour mesurer le calcul réel, hors chargement.
  const contexte = vm.createContext({ Float32Array });
  script.runInContext(contexte);
  const creer = contexte.BITUME.poste['son-tick'].creer;
  const n = 300;
  for (const taux of [48000, 96000, 192000, 384000]) {
    const options = { taux };
    for (let i = 0; i < 80; i++) creer(options);
    const mesures = [];
    for (let r = 0; r < 3; r++) {
      const debut = performance.now();
      for (let i = 0; i < n; i++) creer(options);
      mesures.push((performance.now() - debut) / (n * .015));
    }
    mesures.sort((a, b) => a - b);
    const mediane = mesures[1];
    console.log('son-tick : ' + taux + ' Hz, ' + mediane.toFixed(2) + ' ms/s');
    assert.ok(mediane < 60, 'budget de synthèse : ' + mediane.toFixed(2) + ' ms/s');
  }
});
