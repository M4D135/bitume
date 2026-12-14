import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-haptic.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-haptic.js' });
const tauxUsuels = [1000, 8000, 22050, 44100, 48000, 96000, 192000, 384000];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array, BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-haptic', 'temoin']);
  return contexte.BITUME.poste['son-haptic'].creer;
}

function verifier(son, taux, force) {
  const { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.notEqual(gauche.buffer, droite.buffer);
  const n = Math.round(taux * .030);
  assert.equal(gauche.length, n);
  assert.equal(droite.length, n);
  assert.equal(gauche[0], 0);
  assert.equal(gauche[n - 1], 0);
  let somme = 0, pic = 0;
  for (let i = 0; i < n; i++) {
    assert.ok(Number.isFinite(gauche[i]) && Number.isFinite(droite[i]));
    assert.equal(gauche[i], droite[i]);
    somme += gauche[i];
    pic = Math.max(pic, Math.abs(gauche[i]));
  }
  assert.ok(pic < .9);
  assert.ok(Math.abs(pic - .56 * force) < 1e-6);
  assert.ok(Math.abs(somme / n) < 1e-7, 'composante continue négligeable');
  return gauche;
}

test('son-haptic : autonome, registre préservé et taille bornée', () => {
  verifier(charger()(), 48000, .65);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('son-haptic : 30 ms, stéréo, crête, DC et valeurs finies', () => {
  const creer = charger();
  for (const taux of tauxUsuels) for (const force of [0, .1, .65, 1]) {
    for (const graine of [0, -17, 'ferro']) verifier(creer({ taux, force, graine }), taux, force);
  }
});

test('son-haptic : porteuse 80 Hz et décroissance rapide', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 96000]) {
    const x = verifier(creer({ taux, force: 1 }), taux, 1);
    const zeros = [];
    for (let i = 2; i < x.length - 1; i++) {
      if (x[i - 1] * x[i] < 0 || (x[i] === 0 && x[i - 1] * x[i + 1] < 0)) {
        zeros.push(i - 1 + x[i - 1] / (x[i - 1] - x[i]));
      }
    }
    assert.ok(zeros.length >= 3);
    for (let i = 1; i < zeros.length; i++) {
      assert.ok(Math.abs(taux / (2 * (zeros[i] - zeros[i - 1])) - 80) < .1);
    }
    const pic = (debut, fin) => Math.max(...x.slice(Math.round(debut * taux), Math.round(fin * taux)).map(Math.abs));
    assert.ok(pic(.0125, .020) < .25 * pic(0, .006));
    assert.ok(pic(.025, .030) < .04 * pic(0, .006));
    assert.ok(Math.abs(x[1]) < .02 && Math.abs(x.at(-2)) < .001);
  }
});

test('son-haptic : déterministe, nuances de graine et variante', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 44100, graine: 'bitume', force: .8, variante: 'ferme' });
  const attendu = empreinte(a(o));
  assert.notEqual(empreinte(a({ ...o, graine: 'autre' })), attendu);
  assert.notEqual(empreinte(a({ ...o, variante: 'doux' })), attendu);
  assert.equal(empreinte(a(o)), attendu);
  assert.equal(empreinte(b(o)), attendu);
  const local = a(o); local.gauche[10] = 123;
  assert.notEqual(local.droite[10], 123);
  assert.equal(empreinte(a(o)), attendu);
});

test('son-haptic : défauts, bornage de force et entrées invalides', () => {
  const creer = charger(), attendu = empreinte(creer());
  for (const o of [undefined, null, false, 0, 'son', {}, { taux: NaN, force: NaN, graine: {}, variante: Infinity }, { taux: -1 }, { taux: 1e100 }]) {
    assert.equal(empreinte(creer(o)), attendu);
  }
  verifier(creer({ force: -3 }), 48000, 0);
  verifier(creer({ force: 8 }), 48000, 1);
});

test('son-haptic : moins de 60 ms de synthèse par seconde de son', () => {
  // Exécution normale (hors surcoût des accès globaux VM instrumentés).
  const registre = {};
  new Function('globalThis', source)(registre);
  const creer = registre.BITUME.poste['son-haptic'].creer;
  for (const taux of [48000, 96000, 192000, 384000]) {
    for (let i = 0; i < 100; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let essai = 0; essai < 3; essai++) {
      const debut = performance.now();
      for (let i = 0; i < 100; i++) creer({ taux, graine: i });
      mesures.push((performance.now() - debut) / 3);
    }
    const cout = Math.min(...mesures);
    assert.ok(cout < 60, taux + ' Hz : ' + cout.toFixed(2) + ' ms/s');
    console.log(taux + ' Hz : ' + cout.toFixed(2) + ' ms/s');
  }
});
