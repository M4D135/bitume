import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/souffle-atmo.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/souffle-atmo.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin } }, Date: interdit, fetch: interdit,
    Image: interdit, XMLHttpRequest: interdit, WebSocket: interdit, require: interdit,
    performance: { now: interdit }, crypto: { getRandomValues: interdit } },
    { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw Error("Math.random interdit"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['souffle-atmo', 'temoin']);
  return contexte.BITUME.poste['souffle-atmo'].creer;
}
const empreinte = a => createHash('sha256').update(Buffer.from(a.gauche.buffer)).update(Buffer.from(a.droite.buffer)).digest('hex');
function rms(a, taux, debut, duree = .2) {
  let s = 0, n = Math.round(duree * taux), d = Math.round(debut * taux);
  for (let i = d; i < d + n; i++) s += a[i] * a[i];
  return Math.sqrt(s / n);
}
function verifier(a, taux, force = 1) {
  for (const v of [a.gauche, a.droite]) {
    assert.equal(Object.prototype.toString.call(v), '[object Float32Array]');
    assert.equal(v.length, taux * 10);
    let somme = 0, pic = 0, saut = 0;
    for (let i = 0; i < v.length; i++) {
      assert.ok(Number.isFinite(v[i]));
      somme += v[i]; pic = Math.max(pic, Math.abs(v[i]));
      if (i > 0 && (i < taux / 5 || i > v.length - taux / 5)) saut = Math.max(saut, Math.abs(v[i] - v[i - 1]));
    }
    assert.ok(pic <= .840001 * force && pic < .9);
    assert.ok(Math.abs(somme / v.length) < 1e-7, 'pas de composante continue');
    assert.ok(Math.abs(v[0] - v.at(-1)) <= saut * 1.15 + 1e-7, 'raccord comparable aux pas adjacents du ralenti');
    if (force) {
      assert.ok(pic > .1 * force);
      assert.ok(rms(v, taux, 4.7) > 2 * rms(v, taux, .2));
      assert.ok(rms(v, taux, 8.9) < .75 * rms(v, taux, 4.7));
    }
  }
  if (force) assert.notEqual(empreinte({ gauche: a.gauche, droite: a.gauche }), empreinte(a));
}
// Analyse de Goertzel du taux de combustion (12 impulsions / 720 degrés).
function dominante(v, taux, t, fmin, fmax) {
  const n = Math.round(taux * .2), d = Math.round(t * taux);
  let best = -1, freq = 0;
  for (let f = fmin; f <= fmax; f += 5) {
    const c = 2 * Math.cos(2 * Math.PI * f / taux);
    let a = 0, b = 0;
    for (let j = 0; j < n; j++) { const q = v[d + j] + c * a - b; b = a; a = q; }
    const p = a * a + b * b - c * a * b;
    if (p > best) { best = p; freq = f; }
  }
  return freq;
}

test('module autonome, taille et options par défaut', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source, /\bMath\s*\.\s*random\b|\bDate\b|\b(?:document|window|fetch|require|importScripts)\b/);
  const creer = charger();
  const a = creer(); verifier(a, 48000);
  assert.equal(empreinte(a), empreinte(creer({})));
});
test('durée, crête, continuité et niveaux sur plusieurs taux et graines', () => {
  const creer = charger();
  for (const [taux, graine] of [[8000, 0], [22050, -17], [44100, 'v12'], [48000, 150], [96000, 0xffffffff]]) {
    verifier(creer({ taux, graine }), taux);
  }
});
test('accélération et décélération de la fréquence de combustion', () => {
  const taux = 8000, v = charger()({ taux, graine: 150 }).gauche;
  const ralenti = dominante(v, taux, .25, 30, 250);
  const haut = dominante(v, taux, 4.85, 200, 1500);
  const retour = dominante(v, taux, 9.5, 30, 250);
  assert.ok(ralenti >= 95 && ralenti <= 110, 'ralenti ' + ralenti);
  assert.ok(haut >= 730 && haut <= 820, 'pleine charge ' + haut);
  assert.ok(Math.abs(retour - ralenti) <= 5);
});
test('déterminisme, variante, force, options invalides et tableaux indépendants', () => {
  const creer = charger(), taux = 8000, o = Object.freeze({ taux, graine: 'V12', variante: 2 });
  const a = creer(o), h = empreinte(a);
  assert.notEqual(h, empreinte(creer({ ...o, variante: 3 })));
  assert.notEqual(h, empreinte(creer({ ...o, graine: 'autre' })));
  assert.equal(h, empreinte(creer(o)));
  assert.equal(h, empreinte(charger()(o)));
  const faible = creer({ ...o, force: .25 }); verifier(faible, taux, .25);
  assert.ok(Math.abs(faible.gauche[1234] - a.gauche[1234] * .25) < 1e-7);
  verifier(creer({ ...o, force: -1 }), taux, 0);
  const defaut = empreinte(creer({ taux }));
  assert.equal(defaut, empreinte(creer({ taux, graine: NaN, force: Infinity, variante: {} })));
  a.gauche.fill(0); assert.equal(h, empreinte(creer(o)));
});
test('synthèse sous 60 ms par seconde de son à 48 kHz', () => {
  const creer = charger();
  creer({ taux: 8000 });
  const t = performance.now(); creer({ taux: 48000, graine: 150 });
  const ms = (performance.now() - t) / 10;
  assert.ok(ms < 60, ms.toFixed(2) + ' ms/s');
  console.log('Synthèse : ' + ms.toFixed(2) + ' ms/s');
});
