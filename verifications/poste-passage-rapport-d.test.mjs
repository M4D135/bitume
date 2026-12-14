import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/passage-rapport-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/passage-rapport-d.js' });
const graines = [0, 1, -17, 628, 0xffffffff, 'boîte', ''];
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, require: interdit, Image: interdit, setTimeout: interdit },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['passage-rapport-d', 'temoin']);
  return contexte.BITUME.poste['passage-rapport-d'].creer;
}
const empreinte = s => createHash('sha256').update(Buffer.from(s.gauche.buffer)).update(Buffer.from(s.droite.buffer)).digest('hex');
function rms(a, taux, debut, fin) {
  let energie = 0, n = 0;
  for (let i = Math.floor(debut * taux); i < Math.floor(fin * taux); i++) { energie += a[i] ** 2; n++; }
  return Math.sqrt(energie / n);
}
function verifier(s, taux) {
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
  for (const a of [s.gauche, s.droite]) {
    assert.equal(Object.prototype.toString.call(a), '[object Float32Array]');
    assert.equal(a.length, Math.round(.6 * taux));
    let somme = 0, pic = 0;
    for (const x of a) { assert.ok(Number.isFinite(x)); somme += x; pic = Math.max(pic, Math.abs(x)); }
    assert.ok(pic > .03 && pic < .9, 'crête utile et bornée');
    assert.ok(Math.abs(somme / a.length) < 1e-7, 'pas de composante continue');
    assert.equal(a[0], 0); assert.ok(a.at(-1) === 0);
    assert.ok(Math.abs(a[1]) < .001 && Math.abs(a.at(-2)) < .001, 'raccords doux');
    const avant = rms(a, taux, .035, .09), coupe = rms(a, taux, .145, .158), apres = rms(a, taux, .28, .40);
    assert.ok(coupe < avant * .8, 'coupure audible');
    assert.ok(apres > avant * .65, 'reprise audible');
  }
  assert.notDeepEqual(s.gauche, s.droite, 'stéréo distincte');
}

test('module autonome, taille et paramètres par défaut', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const creer = charger();
  const defaut = empreinte(creer());
  for (const o of [null, {}, false, { taux: NaN, force: Infinity, graine: null }]) assert.equal(empreinte(creer(o)), defaut);
  verifier(creer(), 48000);
});
test('durée, crête, DC, coupure, reprise et stéréo', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 96000]) for (const force of [0, .8, 1]) verifier(creer({ taux, force, graine: 628 }), taux);
});
test('déterminisme inter-VM, options intactes, graines et variantes', () => {
  const creer = charger(), autre = charger(), hashes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 8000, graine, force: .8, variante: 2 });
    const a = creer(o), h = empreinte(a); hashes.add(h);
    verifier(a, 8000); creer({ graine: 999, taux: 8000 });
    assert.equal(empreinte(creer(o)), h); assert.equal(empreinte(autre(o)), h);
    a.gauche[0] = 123; assert.equal(empreinte(creer(o)), h);
    assert.notEqual(empreinte(creer({ ...o, variante: 3 })), h);
  }
  assert.equal(hashes.size, graines.length);
});
test('budget de calcul natif : médiane de 7 créations après échauffement', () => {
  script.runInThisContext();
  const creer = globalThis.BITUME.poste['passage-rapport-d'].creer;
  for (const taux of [48000, 96000]) {
    for (let i = 0; i < 5; i++) creer({ taux, graine: i });
    const durees = [];
    for (let i = 0; i < 7; i++) { const t = performance.now(); creer({ taux, graine: i }); durees.push(performance.now() - t); }
    durees.sort((a, b) => a - b);
    console.log(`taux ${taux} : ${durees[3].toFixed(2)} ms / 0,6 s`);
    assert.ok(durees[3] < 36, `taux ${taux} : ${durees[3].toFixed(2)} ms / 0,6 s`);
  }
});
