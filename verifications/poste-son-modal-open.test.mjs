import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-modal-open.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-modal-open.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    AudioContext: interdit('AudioContext'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-modal-open', 'temoin']);
  assert.equal(typeof contexte.BITUME.poste['son-modal-open'].creer, 'function');
  return contexte.BITUME.poste['son-modal-open'].creer;
}
function rms(c, a, b) {
  let s = 0;
  for (let i = a; i < b; i++) s += c[i] * c[i];
  return Math.sqrt(s / (b - a));
}
function verifier(s, taux) {
  assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
  for (const c of [s.gauche, s.droite]) {
    assert.equal(Object.prototype.toString.call(c), '[object Float32Array]');
    assert.equal(c.length, Math.round(taux * .300));
    let somme = 0, pic = 0;
    for (const x of c) {
      assert.ok(Number.isFinite(x));
      pic = Math.max(pic, Math.abs(x)); somme += x;
    }
    assert.ok(pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(somme / c.length) < 1e-8, 'sans composante continue');
    assert.equal(c[0], 0); assert.equal(c[c.length - 1], 0);
    assert.ok(Math.abs(c[1]) < .001 && Math.abs(c[c.length - 2]) < .001, 'bords sans clic');
  }
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
}
// Projection fenêtrée sur le fondamental : mesure des deux hauteurs, en Hz.
function hauteur(c, taux, debut, fin) {
  const a = Math.round(debut * taux), b = Math.round(fin * taux), n = b - a;
  let meilleur = -1, frequence = 0;
  for (let f = 390; f <= 590; f++) {
    let re = 0, im = 0;
    for (let j = 0; j < n; j++) {
      const x = c[a + j] * (.5 - .5 * Math.cos(2 * Math.PI * j / (n - 1)));
      const p = 2 * Math.PI * f * j / taux;
      re += x * Math.cos(p); im += x * Math.sin(p);
    }
    const e = re * re + im * im;
    if (e > meilleur) { meilleur = e; frequence = f; }
  }
  return frequence;
}

test('modal-open : registre autonome, taille et interdictions', () => {
  charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|AudioContext|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
test('modal-open : 300 ms, crête, DC et bords à tous les taux', () => {
  const creer = charger();
  for (const taux of [8000, 11025, 22050, 44100, 48000, 96000, 192000]) {
    for (const variante of [0, 1, 2, 'ambre']) {
      const s = creer({ taux, graine: 20261214, variante });
      verifier(s, taux);
      assert.ok(rms(s.gauche, 0, s.gauche.length) > .05);
    }
  }
});
test('modal-open : tierce mineure descendante et queue stéréo discrète', () => {
  const creer = charger(), taux = 48000;
  const { gauche: g, droite: d } = creer({ taux, graine: 46 });
  const h = hauteur(g, taux, .015, .058), b = hauteur(g, taux, .155, .210);
  assert.ok(Math.abs(h - 523.25) < 5, 'Do5 initial : ' + h);
  assert.ok(Math.abs(b - 440) < 5, 'La4 final : ' + b);
  assert.ok(Math.abs(12 * Math.log2(h / b) - 3) < .20, 'tierce mineure');
  const sec = rms(g, 2400, 9600), queue = rms(g, 11040, 13440);
  assert.ok(queue > .001 && queue < sec * .15, 'hall léger après les voix sèches');
  let ecart = 0;
  for (let i = 0; i < g.length; i++) ecart += (g[i] - d[i]) ** 2;
  assert.ok(Math.sqrt(ecart / g.length) > .005, 'stéréo réelle');
  assert.ok(rms(g, 13920, 14400) < queue, 'extinction progressive');
});
test('modal-open : force proportionnelle, silence et limites des options', () => {
  const creer = charger(), defaut = creer();
  const faible = creer({ force: .25 });
  for (let i = 0; i < defaut.gauche.length; i++) {
    assert.ok(Math.abs(faible.gauche[i] - .25 * defaut.gauche[i]) < 1e-7);
    assert.ok(Math.abs(faible.droite[i] - .25 * defaut.droite[i]) < 1e-7);
  }
  for (const force of [0, -1]) {
    const s = creer({ force }); verifier(s, 48000);
    assert.ok(s.gauche.every(x => x === 0) && s.droite.every(x => x === 0));
  }
  for (const options of [null, false, 'x', {}, { taux: NaN, graine: Infinity, variante: {}, force: NaN }, { force: 2 }]) {
    assert.equal(empreinte(creer(options)), empreinte(defaut));
  }
  verifier(creer({ taux: -1 }), 8000);
  verifier(creer({ taux: 1e9 }), 192000);
});
test('modal-open : graines, variantes, VM et isolation des buffers', () => {
  const creer = charger(), autre = charger();
  const graines = [0, 1, 46, -17, 0xffffffff, 'ambre', ''];
  const signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 44100, graine, force: .8, variante: 0 });
    const a = creer(o), sig = empreinte(a); signatures.add(sig);
    creer({ graine: 8, variante: 2 });
    assert.equal(empreinte(creer(o)), sig);
    assert.equal(empreinte(autre(o)), sig);
    a.gauche[0] = 123; a.droite[1] = 123;
    assert.equal(empreinte(creer(o)), sig);
  }
  assert.equal(signatures.size, graines.length);
  assert.equal(new Set([0, 1, 2].map(variante => empreinte(creer({ variante })))).size, 3);
});
test('modal-open : coût médian inférieur à 60 ms par seconde de son', t => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 12; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let i = 0; i < 25; i++) {
      const debut = performance.now(); creer({ taux, graine: i });
      mesures.push((performance.now() - debut) / .300);
    }
    mesures.sort((a, b) => a - b);
    const mediane = mesures[12];
    t.diagnostic(taux + ' Hz : ' + mediane.toFixed(2) + ' ms/s');
    assert.ok(mediane < 60, 'budget de calcul : ' + mediane);
  }
});
