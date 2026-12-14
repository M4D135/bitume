import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-hover.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-hover.js' });
const tauxValides = [11025, 16000, 22050, 44100, 44117, 48000, 96000, 192000, 384000];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Float32Array,
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: { now: interdit('performance.now') }, crypto: { getRandomValues: interdit('crypto.getRandomValues') }
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("aléa interdit"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-hover', 'temoin']);
  return contexte.BITUME.poste['son-hover'].creer;
}
const empreinte = son => createHash('sha256').update(Buffer.from(son.gauche.buffer))
  .update(Buffer.from(son.droite.buffer)).digest('hex');
function verifier(son, taux, force = 1) {
  const { gauche, droite } = son;
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.notEqual(gauche.buffer, droite.buffer);
  assert.equal(gauche.length, Math.round(taux * .02));
  assert.equal(droite.length, gauche.length);
  let crete = 0, somme = 0;
  for (let i = 0; i < gauche.length; i++) {
    assert.ok(Number.isFinite(gauche[i]) && Number.isFinite(droite[i]));
    assert.equal(gauche[i], droite[i]);
    assert.ok(Math.abs(gauche[i] + gauche[gauche.length - 1 - i]) < 1e-10);
    crete = Math.max(crete, Math.abs(gauche[i]));
    somme += gauche[i];
  }
  assert.ok(Math.abs(somme) < 1e-9, 'aucune composante continue');
  assert.ok(Math.abs(crete - (taux <= 10000 ? 0 : .2 * force)) < 1e-7);
  assert.ok(crete < .9);
  if (gauche.length > 2) {
    assert.equal(gauche[0], 0);
    assert.equal(gauche.at(-1), 0);
    assert.ok(Math.abs(gauche[1]) < .001 && Math.abs(gauche.at(-2)) < .001, 'raccord doux au silence');
  }
}
function energie(signal, taux, frequence) {
  let re = 0, im = 0;
  for (let i = 0; i < signal.length; i++) {
    const a = 2 * Math.PI * frequence * i / taux;
    re += signal[i] * Math.cos(a);
    im += signal[i] * Math.sin(a);
  }
  return re * re + im * im;
}

test('son-hover : registre autonome et source bornée', () => {
  charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
test('son-hover : durée, amplitude, finitude et symétrie sans clic', () => {
  const creer = charger();
  for (const taux of tauxValides) for (const force of [0, .1, .5, 1]) verifier(creer({ taux, force }), taux, force);
});
test('son-hover : porteuse 5 kHz et confinement spectral', () => {
  const creer = charger();
  for (const taux of tauxValides) {
    const { gauche } = creer({ taux });
    const pic = energie(gauche, taux, 5000);
    assert.ok(pic > 0);
    for (let f = 4500; f <= 5250; f += 25) {
      if (f !== 5000) assert.ok(energie(gauche, taux, f) < pic, 'dominante à 5 kHz : ' + taux);
    }
    for (const f of [100, 1000, 3000, 4500, 5500]) {
      assert.ok(energie(gauche, taux, f) < pic * 1e-5, 'hors bande : ' + f);
    }
  }
});
test('son-hover : déterminisme, options intactes et tampons indépendants', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 44100, graine: 'hover', force: .75, variante: 'fin' });
  const premier = a(o), attendu = empreinte(premier);
  a({ taux: 96000, graine: 19, force: .3 });
  assert.equal(empreinte(b(o)), attendu);
  assert.equal(empreinte(a(o)), attendu);
  assert.equal(empreinte(a({ ...o, graine: 42, variante: 'autre' })), attendu);
  premier.gauche[10] = .8;
  assert.notEqual(premier.gauche[10], premier.droite[10]);
  assert.equal(empreinte(a(o)), attendu);
});
test('son-hover : entrées invalides, force bornée et Nyquist', () => {
  const creer = charger(), defaut = empreinte(creer());
  for (const o of [null, false, 0, '', {}]) assert.equal(empreinte(creer(o)), defaut);
  for (const taux of [NaN, Infinity, -Infinity, -1, 0, '48000', null]) assert.equal(empreinte(creer({ taux })), defaut);
  for (const force of [NaN, Infinity, -Infinity, '1', null, 2]) assert.equal(empreinte(creer({ force })), defaut);
  verifier(creer({ force: -3 }), 48000, 0);
  for (const taux of [1, 8000, 10000]) verifier(creer({ taux }), taux);
  verifier(creer({ taux: 1e30 }), 384000);
});
test('son-hover : moins de 60 ms de calcul par seconde synthétisée', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 100; i++) creer({ taux });
    const n = 500;
    const debut = performance.now();
    for (let i = 0; i < n; i++) creer({ taux });
    const ms = (performance.now() - debut) / (n * .02);
    assert.ok(ms < 60, ms.toFixed(2) + ' ms/s à ' + taux + ' Hz');
    console.log(taux + ' Hz : ' + ms.toFixed(2) + ' ms/s');
  }
});
