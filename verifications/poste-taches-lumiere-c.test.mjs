import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/taches-lumiere-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/taches-lumiere-c.js' });
const nom = 'taches-lumiere-c';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    document: undefined, window: undefined, performance: undefined, crypto: undefined },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  const eclat = contexte.BITUME.poste[nom].eclat;
  assert.equal(typeof eclat, 'function');
  return eclat;
}
const empreinte = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');

function champ(eclat, temps, vent) {
  const valeurs = [];
  for (let i = 0; i < 80; i++) for (let j = 0; j < 80; j++) {
    valeurs.push(eclat(-21.7 + i * .53, -18.3 + j * .47, temps, vent));
  }
  return valeurs;
}

test('taches-lumiere-c : registre isolé, autonomie et taille', () => {
  charger();
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|new)\b|\bMath\s*\.\s*random/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.doesNotMatch(code, /\b(?:Array|Object|Map|Set|Float32Array|Float64Array)\s*\(/);
});

test('taches-lumiere-c : transmission finie, bornée et contrastée', () => {
  const f = charger();
  for (const [t, v] of [[0, 0], [1.73, .5], [3600, 1], [-9, 1]]) {
    const a = champ(f, t, v);
    assert.ok(a.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
    const noir = a.filter(x => x < .015).length / a.length;
    const clair = a.filter(x => x > .4).length / a.length;
    assert.ok(noir > .25 && noir < .85, 'ombres et intervalles');
    assert.ok(clair > .025 && clair < .25, 'trouées lumineuses localisées');
    assert.ok(Math.max(...a) > .80, 'noyaux très lumineux');
  }
  for (const x of [NaN, Infinity, -Infinity, undefined, null, '1']) {
    assert.equal(f(x, 0, 0, 1), 0);
    assert.equal(f(0, x, 0, 1), 0);
  }
  for (const x of [Number.MAX_VALUE, -Number.MAX_VALUE, 1e12, -1e12]) {
    const a = f(x, -x, Number.MAX_VALUE, 1);
    assert.ok(Number.isFinite(a) && a >= 0 && a <= 1);
  }
});

test('taches-lumiere-c : déterminisme, absence de dérive et valeurs par défaut', () => {
  const f = charger(), g = charger();
  const a = empreinte(champ(f, 2.3, .7));
  champ(f, 48, 1);
  assert.equal(empreinte(champ(f, 2.3, .7)), a);
  assert.equal(empreinte(champ(g, 2.3, .7)), a);
  assert.equal(empreinte(champ(f, 0, 0)), empreinte(champ(f, 123, 0)));
  for (let i = -10; i <= 10; i++) {
    assert.equal(f(i, .7), f(i, .7, 0, 0));
    assert.equal(f(i, .7, NaN, NaN), f(i, .7));
    assert.equal(f(i, .7, 5, -1), f(i, .7, 5, 0));
    assert.equal(f(i, .7, 5, 4), f(i, .7, 5, 1));
  }
});

test('taches-lumiere-c : continuité spatiale et temporelle, pénombre sans marches', () => {
  const f = charger(), eps = .00001;
  let max = 0;
  for (let i = -45; i <= 45; i++) for (let j = -35; j <= 35; j++) {
    const x = i * .313, z = j * .217, t = 1.81;
    const a = f(x, z, t, 1);
    for (const b of [f(x + eps, z, t, 1), f(x, z + eps, t, 1), f(x, z, t + eps, 1)]) {
      max = Math.max(max, Math.abs(a - b));
    }
  }
  assert.ok(max < .001, 'variation infinitésimale : ' + max);
  for (const pas of [.94, 2.8]) for (let i = -9; i <= 9; i++) for (let j = -25; j <= 25; j++) {
    const x = i * pas, z = j * .221;
    assert.ok(Math.abs(f(x - eps, z, 2, 0) - f(x + eps, z, 2, 0)) < .001);
    assert.ok(Math.abs(f(z, x - eps, 2, 0) - f(z, x + eps, 2, 0)) < .001);
  }
});

test('taches-lumiere-c : balancement local, progressif et non uniforme', () => {
  const f = charger();
  const a = champ(f, 0, 1), b = champ(f, 1, 1), c = champ(f, .01, 1);
  const ecarts = a.map((v, i) => b[i] - v);
  assert.ok(ecarts.some(v => v > .04) && ecarts.some(v => v < -.04));
  assert.ok(ecarts.filter(v => Math.abs(v) > .005).length > .1 * a.length);
  assert.ok(a.every((v, i) => Math.abs(v - c[i]) < .06), 'pas de scintillement par image');
  assert.ok(ecarts.reduce((s, v) => s + Math.abs(v), 0) / a.length < .12, 'pas de réinitialisation du champ');
});

test('taches-lumiere-c : échelle métrique, points voisins corrélés, sans motif de grille', () => {
  const f = charger();
  let proche = 0, loin = 0, cellules = 0;
  for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) {
    const x = i * .51, z = j * .43, a = f(x, z);
    proche += Math.abs(a - f(x + .03, z + .03));
    loin += Math.abs(a - f(x + 2.8, z));
    cellules++;
  }
  assert.ok(proche / cellules < .03);
  assert.ok(loin / cellules > .06 && loin > proche * 4);
});
