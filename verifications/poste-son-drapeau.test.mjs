import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-drapeau.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-drapeau.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), require: interdit('require'), Image: interdit('Image'),
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-drapeau', 'temoin']);
  return contexte.BITUME.poste['son-drapeau'].creer;
}
function verifier(son, taux, silence = false) {
  const n = taux * 8, { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(gauche.buffer, droite.buffer);
  let energie = 0, crete = 0, croise = 0, eg = 0, ed = 0;
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, n);
    let somme = 0;
    for (let i = 0; i < n; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x));
      const a = Math.abs(x);
      if (a > crete) crete = a;
      somme += x; energie += x * x;
    }
    assert.ok(Math.abs(somme / n) < 1e-7, 'pas de composante continue');
    assert.ok(Math.abs(canal[0] - canal[n - 1]) < 1e-6, 'raccord sans saut');
  }
  assert.ok(crete < .9, 'crête bornée');
  if (silence) assert.equal(crete, 0);
  else {
    assert.ok(crete > 0);
    for (let i = 0; i < n; i++) {
      croise += gauche[i] * droite[i]; eg += gauche[i] ** 2; ed += droite[i] ** 2;
    }
    const correlation = croise / Math.sqrt(eg * ed);
    assert.ok(correlation > .65 && correlation < .99999, 'stéréo cohérente mais non dupliquée');
  }
  return { rms: Math.sqrt(energie / (2 * n)), crete };
}

test('drapeau : registre isolé, autonomie et taille du module', () => {
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b/);
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
});

test('drapeau : 8 s, amplitudes, absence de NaN et raccord stéréo', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    verifier(creer({ taux, graine: taux, force: 1 }), taux);
    verifier(creer({ taux, graine: 46, force: .35 }), taux);
  }
});

test('drapeau : force bornée, silence et intensité croissante aux extrêmes', () => {
  const creer = charger(), taux = 16000;
  for (const graine of [0, 46, -17, 'rafale']) {
    verifier(creer({ taux, graine, force: 0 }), taux, true);
    const faible = verifier(creer({ taux, graine, force: .1 }), taux);
    const fort = verifier(creer({ taux, graine, force: 1 }), taux);
    assert.ok(fort.rms > 3 * faible.rms);
    assert.equal(empreinte(creer({ taux, graine, force: 2 })), empreinte(creer({ taux, graine, force: 1 })));
    assert.equal(empreinte(creer({ taux, graine, force: -1 })), empreinte(creer({ taux, graine, force: 0 })));
  }
});

test('drapeau : graine, variante, indépendance et options non mutées', () => {
  const a = charger(), b = charger(), taux = 16000;
  const empreintes = new Set();
  for (const graine of [0, 1, 46, -17, 0xffffffff, 'drapeau', '']) {
    const o = Object.freeze({ taux, graine, force: .7, variante: 'tissu' });
    const son = a(o), attendu = empreinte(son);
    empreintes.add(attendu);
    assert.notEqual(empreinte(a({ ...o, variante: 'autre' })), attendu);
    assert.equal(empreinte(b(o)), attendu);
    son.gauche[0] = 123; son.droite[0] = 123;
    assert.equal(empreinte(a(o)), attendu);
  }
  assert.equal(empreintes.size, 7);
});

test('drapeau : valeurs invalides et valeurs par défaut déterministes', () => {
  const creer = charger();
  const defaut = empreinte(creer());
  for (const o of [null, {}, false, { taux: NaN, force: Infinity, graine: NaN, variante: {} }]) {
    assert.equal(empreinte(creer(o)), defaut);
  }
  assert.equal(creer({ taux: 100, force: 0 }).gauche.length, 8000 * 8);
  assert.equal(creer({ taux: 300000, force: 0 }).gauche.length, 192000 * 8);
});

test('drapeau : alternance irrégulière de rafales et de répit', () => {
  const creer = charger(), taux = 24000, pas = taux / 10;
  for (const graine of [0, 46, 'rafale']) {
    const { gauche } = creer({ taux, graine, force: .8 });
    const rms = [];
    for (let i = 0; i < gauche.length; i += pas) {
      let e = 0;
      for (let j = i; j < i + pas; j++) e += gauche[j] ** 2;
      rms.push(Math.sqrt(e / pas));
    }
    const tries = rms.slice().sort((a, b) => a - b);
    assert.ok(tries[70] > 4 * tries[10], 'le tissu claque puis se calme');
    assert.ok(rms.filter(x => x > tries[60]).length > 10, 'plusieurs rafales');
  }
});

test('drapeau : moins de 60 ms de calcul par seconde synthétisée', () => {
  const creer = charger();
  for (const taux of [48000, 96000, 192000]) {
    creer({ taux, force: 1, graine: 46 });
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      creer({ taux, force: 1, graine: 46 + i });
      mesures.push((performance.now() - t) / 8);
    }
    const meilleur = Math.min(...mesures);
    assert.ok(meilleur < 60, taux + ' Hz : ' + meilleur.toFixed(2) + ' ms/s');
  }
});
