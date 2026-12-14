import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-vent.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-vent.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), document: undefined,
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-vent', 'temoin']);
  return contexte.BITUME.poste['son-vent'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function verifier(son, taux, force) {
  const { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(gauche.buffer, droite.buffer);
  let energie = 0, pic = 0, stereo = 0;
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, 12 * taux);
    let somme = 0, e = 0, differences = 0, courbures = 0, maxDifference = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i], avant = canal[(i + canal.length - 1) % canal.length];
      const apres = canal[(i + 1) % canal.length];
      assert.ok(Number.isFinite(x));
      pic = Math.max(pic, Math.abs(x)); somme += x; e += x * x;
      differences += (x - avant) ** 2;
      courbures += (apres - 2 * x + avant) ** 2;
      if (i) maxDifference = Math.max(maxDifference, Math.abs(x - avant));
    }
    const n = canal.length, saut = Math.abs(canal[0] - canal[n - 1]);
    const courbure0 = Math.abs(canal[1] - 2 * canal[0] + canal[n - 1]);
    const courbureN = Math.abs(canal[0] - 2 * canal[n - 1] + canal[n - 2]);
    assert.ok(Math.abs(somme / n) < 1e-8, 'composante continue');
    assert.ok(saut <= 7 * Math.sqrt(differences / n) + 1e-8, 'raccord sans saut anormal');
    assert.ok(saut <= maxDifference + 1e-8, 'raccord dans la dynamique ordinaire');
    assert.ok(Math.max(courbure0, courbureN) <= 10 * Math.sqrt(courbures / n) + 1e-8, 'raccord sans angle brutal');
    energie += e / (2 * n);
  }
  for (let i = 0; i < gauche.length; i++) stereo += (gauche[i] - droite[i]) ** 2;
  assert.ok(pic < .9, 'crête sous 0,9');
  if (force === 0) assert.equal(pic, 0);
  else {
    assert.ok(energie > 0);
    assert.ok(stereo / gauche.length > energie * .01, 'stéréo réelle');
  }
  return Math.sqrt(energie);
}

// Rapport de dérivée seconde : proxy de brillance, normalisé par l'énergie.
function brillance(canal) {
  let e = 0, h = 0;
  for (let i = 2; i < canal.length; i++) {
    e += canal[i] ** 2;
    h += (canal[i] - 2 * canal[i - 1] + canal[i - 2]) ** 2;
  }
  return h / e;
}

test('vent : module autonome, taille et options par défaut', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const ref = empreinte(creer());
  assert.equal(empreinte(creer({})), ref);
  assert.equal(empreinte(creer({ taux: NaN, force: Infinity, graine: null })), ref);
  assert.equal(creer().gauche.length, 576000);
});

test('vent : amplitudes, NaN, DC et raccord sur plusieurs taux et graines', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const [force, graine] of [[0, 0], [.15, -17], [.5, 'sierra'], [1, 0xffffffff]]) {
      verifier(creer({ taux, graine, force }), taux, force);
    }
  }
  verifier(creer({ taux: 100, force: -1 }), 8000, 0);
  verifier(creer({ taux: 8000, force: 10 }), 8000, 1);
});

test('vent : la force intensifie et éclaircit le souffle ; rafales lentes', () => {
  const creer = charger(), taux = 48000;
  for (const graine of [17, 47, 'mistral']) {
    const sons = [.15, .5, 1].map(force => creer({ taux, graine, force }));
    const rms = sons.map((son, i) => verifier(son, taux, [.15, .5, 1][i]));
    assert.ok(rms[0] < rms[1] && rms[1] < rms[2], 'intensité croissante');
    const b = sons.map(son => brillance(son.gauche));
    assert.ok(b[0] < b[1] && b[1] < b[2], 'sifflement et souffle aigu croissants');
    const blocs = [];
    for (let j = 0; j < 12; j++) {
      let e = 0;
      for (let i = j * taux; i < (j + 1) * taux; i++) e += sons[2].gauche[i] ** 2;
      blocs.push(Math.sqrt(e / taux));
    }
    assert.ok(Math.max(...blocs) / Math.min(...blocs) > 1.15, 'rafales à l’échelle de la seconde');
  }
});

test('vent : déterminisme, variantes et buffers indépendants', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ taux: 22050, force: .7, graine: 'vent', variante: 2 });
  const premier = a(options), h = empreinte(premier);
  assert.notEqual(empreinte(a({ ...options, graine: 123 })), h);
  assert.notEqual(empreinte(a({ ...options, variante: 3 })), h);
  assert.equal(empreinte(a(options)), h);
  assert.equal(empreinte(b(options)), h);
  premier.gauche[0] = 123; premier.droite[0] = 456;
  assert.equal(empreinte(a(options)), h);
});

test('vent : budget CPU au taux audio standard (hors vérifications)', () => {
  const creer = charger(), options = { taux: 48000, force: 1, graine: 17 };
  creer(options); // chauffe JIT, pas de cache de son
  let meilleur = Infinity;
  for (let i = 0; i < 3; i++) {
    const debut = performance.now();
    creer({ ...options, graine: i });
    meilleur = Math.min(meilleur, (performance.now() - debut) / 12);
  }
  assert.ok(meilleur < 60, meilleur.toFixed(2) + ' ms/s, budget 60 ms/s');
});
