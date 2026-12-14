import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-cliquette.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-cliquette.js' });
const graines = [0, 1, 46, 20261214, -17, 0x7fffffff, 0xffffffff, 'loquet', ''];
const tauxSupportes = [8000, 22050, 44100, 48000, 96000, 192000];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(new Uint8Array(gauche.buffer)).update(new Uint8Array(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin }, Float32Array,
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const creer = contexte.BITUME.poste['son-cliquette'].creer;
  assert.equal(typeof creer, 'function');
  return { contexte, creer };
}

function pic(a, taux, debut = 0, fin = 30) {
  let p = 0;
  for (let i = Math.round(debut * taux / 1000); i < Math.round(fin * taux / 1000); i++) {
    p = Math.max(p, Math.abs(a[i]));
  }
  return p;
}

function verifier(son, taux, force, variante) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  for (const canal of [son.gauche, son.droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, Math.round(.03 * taux));
    assert.ok(canal.every(Number.isFinite), 'ni NaN ni infini');
    assert.ok(pic(canal, taux) < .9, 'crête bornée');
    assert.ok(Math.abs(canal.reduce((s, x) => s + x, 0) / canal.length) < 1e-8, 'sans DC');
    assert.equal(canal[0], 0, 'départ silencieux');
    assert.equal(pic(canal, taux, 26, 30), 0, 'aucune queue en fin de son');
  }
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  const max = Math.max(pic(son.gauche, taux), pic(son.droite, taux));
  assert.ok(Math.abs(max - force * (variante === 1 ? .78 : .72)) < 1e-6, 'force calibrée');
}

test('cliquette : module autonome, taille et registre préservé', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-cliquette', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(), 48000, .75, 0);
});

test('cliquette : stéréo, 30 ms, amplitudes et DC sur graines, forces et taux', () => {
  const { creer } = charger();
  for (const taux of tauxSupportes) for (const graine of graines) {
    for (const variante of [0, 1]) for (const force of [0, .1, .75, 1]) {
      verifier(creer({ taux, graine, force, variante }), taux, force, variante);
    }
  }
});

test('cliquette : choc principal et deux réflexions faibles, sans résonance tardive', () => {
  const { creer } = charger();
  for (const taux of tauxSupportes) for (const graine of graines) for (const variante of [0, 1]) {
    const { gauche, droite } = creer({ taux, graine, force: 1, variante });
    for (const canal of [gauche, droite]) {
      const a = pic(canal, taux, 0, 4), b = pic(canal, taux, 6.8, 10), c = pic(canal, taux, 14, 17);
      assert.ok(b > .06 * a && b < .35 * a, 'premier écho discret');
      assert.ok(c > .015 * a && c < .18 * a && c < b, 'second écho plus faible');
      assert.ok(pic(canal, taux, 22, 30) < .007 * a, 'amortissement rapide');
    }
    assert.ok(gauche.some((v, i) => v !== droite[i]), 'stéréo non dupliquée');
  }
});

test('cliquette : déterminisme intercalé, nouvelles VM et graines distinctes', () => {
  const a = charger(), b = charger();
  const signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 44100, graine, force: .8, variante: 0 });
    const h = empreinte(a.creer(o));
    a.creer({ graine: 999, taux: 96000, variante: 1 });
    assert.equal(empreinte(a.creer(o)), h);
    assert.equal(empreinte(b.creer(o)), h);
    assert.deepEqual(o, { taux: 44100, graine, force: .8, variante: 0 });
    signatures.add(h);
  }
  assert.equal(signatures.size, graines.length);
});

test('cliquette : variantes et paramètres hors domaine', () => {
  const { creer } = charger();
  const h = empreinte(creer());
  for (const o of [undefined, null, false, 0, 'loquet', {}]) assert.equal(empreinte(creer(o)), h);
  for (const v of [undefined, null, NaN, Infinity, -Infinity, {}, []]) {
    assert.equal(empreinte(creer({ taux: v, graine: v, force: v, variante: v })), h);
  }
  assert.equal(empreinte(creer({ variante: 'ouverture' })), h);
  const ferme = empreinte(creer({ variante: 1 }));
  assert.notEqual(ferme, h);
  for (const variante of ['fermeture', 'fermer']) assert.equal(empreinte(creer({ variante })), ferme);
  verifier(creer({ taux: -1, force: -3 }), 8000, 0, 0);
  verifier(creer({ taux: 1e9, force: 3, variante: 1 }), 192000, 1, 1);
});

test('cliquette : chaque appel possède ses propres échantillons', () => {
  const { creer } = charger();
  const a = creer(), b = creer(), h = empreinte(b);
  a.gauche.fill(123);
  a.droite.fill(-123);
  assert.equal(empreinte(b), h);
  assert.equal(empreinte(creer()), h);
});

test('cliquette : coût de synthèse inférieur à 60 ms/s à 48 kHz', () => {
  // Mesure native, après échauffement : pas de coût de passage entre VM.
  const global = {};
  vm.compileFunction(source, ['globalThis'])(global);
  const creer = global.BITUME.poste['son-cliquette'].creer;
  for (let i = 0; i < 250; i++) creer({ graine: i, taux: 48000 });
  let meilleur = Infinity;
  for (let essai = 0; essai < 3; essai++) {
    const depart = performance.now();
    for (let i = 0; i < 500; i++) creer({ graine: i, taux: 48000, variante: i % 2, force: 1 });
    meilleur = Math.min(meilleur, (performance.now() - depart) / 15);
  }
  assert.ok(meilleur < 60, meilleur.toFixed(2) + ' ms/s');
});
