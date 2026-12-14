import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'raclement-glissiere-d';
const url = new URL('../src/poste/' + nom + '.js', import.meta.url);
const source = readFileSync(url, 'utf8');
const script = new vm.Script(source, { filename: url.pathname });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin },
    Float32Array, Date: interdit, fetch: interdit, require: interdit,
    Image: interdit, XMLHttpRequest: interdit, WebSocket: interdit,
    performance: { now: interdit }, crypto: { getRandomValues: interdit }
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("aléatoire interdit"); };', contexte);
  script.runInContext(contexte);
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = son => createHash('sha256')
  .update(Buffer.from(son.gauche.buffer)).update(Buffer.from(son.droite.buffer)).digest('hex');
function rms(a, debut = 0, fin = a.length) {
  let s = 0; for (let i = debut; i < fin; i++) s += a[i] * a[i];
  return Math.sqrt(s / (fin - debut));
}
function verifier(son, taux, silencieux = false) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const a of [son.gauche, son.droite]) {
    assert.ok(a instanceof Float32Array);
    assert.equal(a.length, Math.round(1.8 * taux));
    let crete = 0, somme = 0;
    for (const v of a) { assert.ok(Number.isFinite(v)); crete = Math.max(crete, Math.abs(v)); somme += v; }
    assert.ok(crete < .9, 'crête ' + crete);
    assert.ok(Math.abs(somme / a.length) < 1e-7, 'absence de composante continue');
    assert.equal(a[0], 0); assert.equal(a[a.length - 1], 0);
    assert.ok(Math.abs(a[1]) < .001 && Math.abs(a[a.length - 2]) < .001, 'extrémités sans clic');
    if (silencieux) assert.equal(crete, 0);
    else assert.ok(crete > .015 && rms(a) > .003);
  }
}

test('module autonome, taille et options absentes', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  const a = creer(); verifier(a, 48000);
  for (const o of [null, {}, false, { taux: NaN, force: Infinity, graine: NaN }])
    assert.equal(empreinte(creer(o)), empreinte(a));
});

test('durée, crêtes, NaN, continu, taux et forces', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    verifier(creer({ taux, graine: taux, force: 1, variante: 'gauche' }), taux);
    verifier(creer({ taux, graine: 'acier', force: .2, variante: 2 }), taux);
    verifier(creer({ taux, force: 0 }), taux, true);
  }
});

test('déterminisme, diversité, indépendance des tableaux', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 22050, graine: 'lisse', force: .8, variante: 3 });
  const a = creer(options), h = empreinte(a);
  assert.notEqual(empreinte(creer({ ...options, graine: 47 })), h);
  assert.notEqual(empreinte(creer({ ...options, variante: 4 })), h);
  assert.equal(empreinte(autre(options)), h);
  a.gauche[10] = 20;
  assert.equal(empreinte(creer(options)), h);
});

test('contact latéralisé, force croissante et résonance après le contact', () => {
  const creer = charger(), taux = 48000;
  const fen = (a, t, u) => rms(a, Math.round(t*taux), Math.round(u*taux));
  for (const variante of ['gauche', 'droite']) {
    const o = { taux, graine: 46, variante };
    const fort = creer({ ...o, force: 1 }), faible = creer({ ...o, force: .2 });
    const proche = fort[variante], loin = fort[variante === 'gauche' ? 'droite' : 'gauche'];
    assert.ok(fen(proche,.1,1.3) > fen(loin,.1,1.3));
    assert.ok(rms(proche) > 2 * rms(faible[variante]));
    assert.ok(fen(proche,1.5,1.62) > .002, 'lisse encore vibrante');
    assert.ok(fen(proche,1.69,1.8) < fen(proche,1.5,1.62), 'décroissance');
    let diff = 0; for (let i=1;i<proche.length;i++) diff += (proche[i]-loin[i])**2;
    assert.ok(Math.sqrt(diff/proche.length) > .01, 'stéréo non dupliquée');
  }
});

test('budget de calcul natif : médiane inférieure à 60 ms/s', async () => {
  await import(url.href);
  const creer = globalThis.BITUME.poste[nom].creer;
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 3; i++) creer({ taux, graine: i, force: 1 });
    const durees = [];
    for (let i = 0; i < 5; i++) {
      const debut = performance.now(); creer({ taux, graine: i, force: 1 });
      durees.push((performance.now() - debut) / 1.8);
    }
    durees.sort((a,b) => a-b);
    console.log(taux + ' Hz : ' + durees[2].toFixed(2) + ' ms/s');
    assert.ok(durees[2] < 60, 'coût médian ' + durees[2] + ' ms/s');
  }
});
