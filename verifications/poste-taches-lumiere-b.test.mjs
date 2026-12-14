import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/taches-lumiere-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/taches-lumiere-b.js' });
const nom = 'taches-lumiere-b';
const empreinte = valeurs => createHash('sha256').update(JSON.stringify(valeurs)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const effet = contexte.BITUME.poste[nom];
  assert.equal(typeof effet.eclat, 'function');
  return { contexte, effet, eclat: effet.eclat };
}

function echantillon(f, temps, vent) {
  const valeurs = [];
  for (let i = -38; i <= 38; i++) for (let j = -26; j <= 26; j++) {
    valeurs.push(f(i * .31 + .037, j * .29 - .071, temps, vent));
  }
  return valeurs;
}

function verifier(a) {
  for (const v of a) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'éclat borné et fini');
}

const moyenne = a => a.reduce((s, v) => s + v, 0) / a.length;
const distance = (a, b) => moyenne(a.map((v, i) => Math.abs(v - b[i])));

test('taches-lumiere-b : module autonome, registre préservé et budget de code', () => {
  const { contexte, effet } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.deepEqual(Object.keys(effet), ['eclat']);
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  // Le chemin d'échantillonnage ne crée ni tableau, ni objet, ni fermeture.
  const calcul = code.slice(code.indexOf('function hachage'), code.indexOf('B.poste['));
  assert.doesNotMatch(calcul, /\bnew\s|\[|=\s*\{|=>/);
});

test('taches-lumiere-b : valeurs finies, cas limites et replis déterministes', () => {
  const { eclat: f } = charger();
  for (const t of [-1e6, -7, 0, 3.2, 1e6]) {
    for (const w of [0, .35, 1]) verifier(echantillon(f, t, w));
  }
  for (const invalide of [NaN, Infinity, -Infinity, undefined, null, '2', {}, []]) {
    assert.equal(f(invalide, 2, 0, 1), 0);
    assert.equal(f(2, invalide, 0, 1), 0);
    assert.equal(f(2, 3, invalide, .6), f(2, 3, 0, .6));
    assert.equal(f(2, 3, 1, invalide), f(2, 3, 1, 0));
  }
  for (const x of [-Number.MAX_VALUE, Number.MAX_VALUE, -1e20, 1e20, 0]) {
    for (const z of [-Number.MAX_VALUE, Number.MAX_VALUE, 0]) verifier([f(x, z, Number.MAX_VALUE, 1)]);
  }
  assert.equal(f(2, 3), f(2, 3, 0, 0));
  assert.equal(f(2, 3, 5, -2), f(2, 3, 5, 0));
  assert.equal(f(2, 3, 5, 2), f(2, 3, 5, 1));
});

test('taches-lumiere-b : pénombres, trouées lumineuses et distribution non uniforme', () => {
  const { eclat: f } = charger();
  const a = echantillon(f, 2, .5);
  const m = moyenne(a);
  const ecart = Math.sqrt(moyenne(a.map(v => (v - m) ** 2)));
  assert.ok(m > .045 && m < .50, 'couvert forestier majoritairement ombragé');
  assert.ok(ecart > .12, 'contraste');
  assert.ok(a.filter(v => v < .04).length > .15 * a.length, 'ombre profonde');
  assert.ok(a.filter(v => v > .65).length > .012 * a.length, 'soleil direct');
  assert.ok(a.filter(v => v > .10 && v < .60).length > .10 * a.length, 'pénombre progressive');
  assert.ok(Math.max(...a) > .85);
  assert.ok(new Set(a.map(v => Math.round(v * 1000))).size > 200, 'nombreuses intensités');
});

test('taches-lumiere-b : continuité spatiale, absence de saut aux limites de cellules', () => {
  const { eclat: f } = charger();
  const pas = .0001;
  for (let i = -420; i <= 420; i++) for (let j = -8; j <= 8; j++) {
    const x = i * .0731, z = j * 1.23 + i * .013;
    const v = f(x, z, 2.7, 1);
    assert.ok(Math.abs(f(x + pas, z, 2.7, 1) - v) < .006);
    assert.ok(Math.abs(f(x, z + pas, 2.7, 1) - v) < .006);
  }
});

test('taches-lumiere-b : dérive douce avec le vent, immobilité sans vent', () => {
  const { eclat: f } = charger();
  const calme = echantillon(f, 0, 0);
  assert.equal(empreinte(calme), empreinte(echantillon(f, 73, 0)));
  const a = echantillon(f, 2, .85), b = echantillon(f, 2 + 1 / 60, .85);
  const c = echantillon(f, 4, .85);
  assert.ok(distance(a, b) < .008, 'variation faible à 60 images/s');
  assert.ok(Math.max(...a.map((v, i) => Math.abs(v - b[i]))) < .065, 'pas de clignotement');
  assert.ok(distance(a, c) > .005, 'déplacement visible en deux secondes');
  assert.ok(distance(a, c) < .20, 'les trouées ne se téléportent pas');
});

test('taches-lumiere-b : motif non carrelé, échelles et axes différents', () => {
  const { eclat: f } = charger();
  let differences = 0, longitudinal = 0, lateral = 0;
  for (let i = -65; i <= 65; i++) for (let j = -19; j <= 19; j++) {
    const x = i * .39, z = j * .41, a = f(x, z, 0, 0);
    differences += Math.abs(a - f(x + 24, z + 24, 0, 0));
    longitudinal += Math.abs(a - f(x + .24, z - .18, 0, 0));
    lateral += Math.abs(a - f(x + .18, z + .24, 0, 0));
  }
  assert.ok(differences / (131 * 39) > .075, 'pas de répétition sur 24 m');
  assert.ok(longitudinal < lateral, 'ellipse solaire préférentiellement oblique');
});

test('taches-lumiere-b : déterminisme entre VM et après appels intercalés', () => {
  const a = charger(), b = charger();
  const attendu = empreinte(echantillon(a.eclat, 10.37, .82));
  echantillon(a.eclat, -23.5, 1);
  assert.equal(empreinte(echantillon(a.eclat, 10.37, .82)), attendu);
  assert.equal(empreinte(echantillon(b.eclat, 10.37, .82)), attendu);
});
