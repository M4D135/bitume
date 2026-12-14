import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-ouverture.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-ouverture.js' });
const nom = 'son-ouverture';
const graines = [0, 1, 46, -17, 0xffffffff, 'ambre', ''];
function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste[nom].creer };
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifier(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  let crete = 0;
  for (const canal of [son.gauche, son.droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, Math.round(taux * .52));
    assert.equal(canal[0], 0); assert.equal(canal[canal.length - 1], 0);
    assert.ok(Math.abs(canal[1]) < .001 && Math.abs(canal[canal.length - 2]) < .001);
    let somme = 0;
    for (const v of canal) {
      assert.ok(Number.isFinite(v) && Math.abs(v) < .9, 'amplitude finie et bornée');
      somme += v; crete = Math.max(crete, Math.abs(v));
    }
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'composante continue retirée');
  }
  assert.ok(Math.abs(crete - .6 * force) < 1e-6, 'crête proportionnelle à la force');
}
function energie(canal, taux, debut, duree, f) {
  const a = Math.round(debut * taux), n = Math.round(duree * taux);
  const coef = 2 * Math.cos(2 * Math.PI * f / taux);
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const w = .5 - .5 * Math.cos(2 * Math.PI * i / (n - 1));
    const z = canal[a + i] * w + coef * x - y; y = x; x = z;
  }
  return Math.max(0, x * x + y * y - coef * x * y);
}
function bande(canal, taux, debut, duree, min, max, pas) {
  let somme = 0;
  for (let f = min; f <= max; f += pas) somme += energie(canal, taux, debut, duree, f);
  return somme;
}

test('son-ouverture : module autonome, taille et interface', () => {
  const { contexte, creer } = charger();
  assert.equal(typeof creer, 'function');
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(), 48000);
});
test('son-ouverture : échantillons, durée, zéro continu, crête et extrémités', () => {
  const { creer } = charger();
  for (const taux of [8000, 16000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'ambre']) verifier(creer({ taux, graine }), taux);
  }
  for (const force of [0, .1, .5, 1]) verifier(creer({ force }), 48000, force);
});
test('son-ouverture : déterminisme, variantes, options et buffers indépendants', () => {
  const a = charger(), b = charger(), signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 44100, graine, force: .5, variante: 'verre' });
    const son = a.creer(o), signature = empreinte(son);
    a.creer({ graine: 123 });
    assert.equal(empreinte(a.creer(o)), signature);
    assert.equal(empreinte(b.creer(o)), signature);
    assert.notEqual(empreinte(a.creer({ ...o, variante: 'ambre' })), signature);
    son.gauche[10] = 123; son.droite[11] = 123;
    assert.equal(empreinte(a.creer(o)), signature);
    signatures.add(signature);
  }
  assert.equal(signatures.size, graines.length);
  const normal = empreinte(a.creer());
  for (const o of [null, {}, false, 'x', { taux: NaN, force: Infinity, graine: null, variante: {} }]) {
    assert.equal(empreinte(a.creer(o)), normal);
  }
  verifier(a.creer({ taux: -1, force: -1 }), 8000, 0);
  verifier(a.creer({ taux: 1e10, force: 8 }), 192000);
});
test('son-ouverture : souffle ascendant, résonance cristalline et stéréo', () => {
  const { creer } = charger(), taux = 48000;
  let basDebut = 0, hautDebut = 0, basFin = 0, hautFin = 0;
  let cristal = 0, horsCristal = 0, difference = 0, energieG = 0;
  for (const graine of [1, 46, 2026]) {
    const { gauche: g, droite: d } = creer({ taux, graine });
    basDebut += bande(g, taux, .05, .06, 180, 680, 50);
    hautDebut += bande(g, taux, .05, .06, 1800, 4600, 50);
    basFin += bande(g, taux, .33, .06, 180, 680, 50);
    hautFin += bande(g, taux, .33, .06, 1800, 4600, 50);
    for (const f of [2360, 3180, 4160]) {
      cristal += bande(g, taux, .445, .065, f - 60, f + 60, 15);
      horsCristal += bande(g, taux, .445, .065, f + 150, f + 270, 15);
    }
    for (let i = 0; i < g.length; i++) { difference += (g[i] - d[i]) ** 2; energieG += g[i] ** 2; }
  }
  assert.ok(basDebut > 2 * hautDebut, 'départ dans le grave');
  assert.ok(hautFin > 5 * basFin, 'arrivée dans l’aigu');
  assert.ok(cristal > 10 * horsCristal && cristal > 0, 'trois modes résonants après le souffle');
  assert.ok(difference / energieG > .005 && difference / energieG < .5, 'stéréo corrélée mais non identique');
});
test('son-ouverture : moins de 60 ms de calcul par seconde à 48 kHz', () => {
  // VM standard pour mesurer le DSP, sans surcoût des garde-fous du bac à sable.
  const contexte = vm.createContext({ Float32Array });
  script.runInContext(contexte);
  const creer = contexte.BITUME.poste[nom].creer;
  for (let i = 0; i < 12; i++) creer({ taux: 48000, graine: i });
  const mesures = [];
  for (let essai = 0; essai < 3; essai++) {
    const debut = performance.now();
    for (let i = 0; i < 16; i++) creer({ taux: 48000, graine: i });
    mesures.push((performance.now() - debut) / (16 * .52));
  }
  mesures.sort((a, b) => a - b);
  assert.ok(mesures[1] < 60, 'coût médian : ' + mesures[1].toFixed(2) + ' ms/s');
});
