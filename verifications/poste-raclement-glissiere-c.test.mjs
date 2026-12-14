import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'raclement-glissiere-c';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  const math = vm.runInContext('Math', contexte);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  Object.freeze(math);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste[nom]?.creer, 'function');
  return { contexte, creer: contexte.BITUME.poste[nom].creer };
}

function verifier(son, taux, silencieux = false) {
  const n = Math.round(taux * 1.8);
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const canal of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, n);
    assert.equal(canal[0], 0); assert.equal(canal[n - 1], 0);
    let somme = 0, energie = 0, pic = 0, fin = 0;
    for (let i = 0; i < n; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; energie += x * x; pic = Math.max(pic, Math.abs(x));
      if (i >= n - Math.round(taux * .1)) fin += x * x;
    }
    assert.ok(pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(somme / n) < 1e-5, 'absence de composante continue');
    if (silencieux) assert.equal(pic, 0);
    else {
      assert.ok(Math.sqrt(energie / n) > .015, 'son présent');
      assert.ok(fin < .004 * energie, 'queue amortie avant la fin');
    }
  }
  if (!silencieux) assert.notEqual(Buffer.compare(Buffer.from(son.gauche.buffer), Buffer.from(son.droite.buffer)), 0);
}

test('module autonome, taille et registre isolé', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(), 48000);
  assert.equal(empreinte(creer()), empreinte(creer({})));
});

test('durée 1,8 s, stéréo, amplitudes, silence et DC sur plusieurs taux', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'acier']) verifier(creer({ taux, graine }), taux);
    verifier(creer({ taux, force: 0 }), taux, true);
  }
  verifier(creer({ taux: NaN, force: Infinity, graine: null, variante: null }), 48000);
});

test('déterminisme, graines et variantes indépendantes, force proportionnelle', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ taux: 44100, graine: 'lisse', variante: 2, force: 1 });
  const reference = a.creer(options), hash = empreinte(reference);
  assert.notEqual(empreinte(a.creer({ ...options, graine: 'autre' })), hash);
  assert.notEqual(empreinte(a.creer({ ...options, variante: 3 })), hash);
  assert.equal(empreinte(a.creer(options)), hash);
  assert.equal(empreinte(b.creer(options)), hash);
  const faible = a.creer({ ...options, force: .25 });
  for (const canal of ['gauche', 'droite']) {
    for (let i = 0; i < faible[canal].length; i++) assert.ok(Math.abs(faible[canal][i] - .25 * reference[canal][i]) < 1e-7);
  }
});

test('friction large bande, rebonds et extinction progressive', () => {
  const taux = 48000, { gauche: x } = charger().creer({ taux, graine: 46 });
  const rms = (a, b) => {
    let s = 0;
    const debut = Math.round(a * taux), fin = Math.round(b * taux);
    for (let i = debut; i < fin; i++) s += x[i] * x[i];
    return Math.sqrt(s / (fin - debut));
  };
  const pic = (a, b) => {
    let p = 0;
    for (let i = Math.round(a * taux); i < Math.round(b * taux); i++) p = Math.max(p, Math.abs(x[i]));
    return p;
  };
  const corps = rms(.10, 1.4);
  assert.ok(rms(1.70, 1.8) < .06 * corps);
  assert.ok(rms(.12, .19) > .25 * corps, 'frottement entre deux chocs');
  let rebonds = 0;
  for (const t of [.025, .24, .52, .78, 1.035, 1.285]) {
    if (pic(Math.max(0, t - .03), t + .05) > 2.2 * corps) rebonds++;
  }
  assert.ok(rebonds >= 3, 'plusieurs attaques métalliques');
  let energie = 0, differences = 0;
  for (let i = 1; i < Math.round(1.5 * taux); i++) {
    energie += x[i] ** 2; differences += (x[i] - x[i - 1]) ** 2;
  }
  assert.ok(differences / energie > .05, 'grain et aigus présents');
});

test('budget de synthèse : moins de 60 ms par seconde à chaud', () => {
  // Mesure native hors instrumentation VM, avec échauffement JIT.
  const natif = new vm.Script(source).runInThisContext();
  const creer = globalThis.BITUME.poste[nom].creer;
  void natif;
  for (let i = 0; i < 5; i++) creer({ taux: 48000, graine: i });
  for (const taux of [48000, 192000]) {
    const mesures = [];
    for (let i = 0; i < 5; i++) {
      const debut = performance.now();
      creer({ taux, graine: i + 10 });
      mesures.push((performance.now() - debut) / 1.8);
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[2] < 60, taux + ' Hz : ' + mesures[2].toFixed(1) + ' ms/s');
  }
});
