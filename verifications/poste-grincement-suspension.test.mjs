import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/grincement-suspension.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/grincement-suspension.js' });
const graines = [0, 1, -17, 152, 0xffffffff, 'suspension', ''];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin }, Float32Array,
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['grincement-suspension', 'temoin']);
  return contexte.BITUME.poste['grincement-suspension'].creer;
}
const empreinte = a => createHash('sha256').update(Buffer.from(a.gauche.buffer)).update(Buffer.from(a.droite.buffer)).digest('hex');
function stats(x) {
  let pic = 0, somme = 0, energie = 0;
  for (const v of x) {
    assert.ok(Number.isFinite(v), 'ni NaN ni infini');
    pic = Math.max(pic, Math.abs(v)); somme += v; energie += v * v;
  }
  return { pic, moyenne: somme / x.length, rms: Math.sqrt(energie / x.length) };
}
function verifier(a, taux, force) {
  assert.deepEqual(Object.keys(a).sort(), ['droite', 'gauche']);
  for (const x of [a.gauche, a.droite]) {
    assert.ok(x instanceof Float32Array);
    assert.equal(x.length, Math.round(taux / 2));
    const { pic, moyenne, rms } = stats(x);
    assert.ok(pic < .9 && Math.abs(moyenne) < 1e-7);
    assert.equal(x[0], 0); assert.equal(x[x.length - 1], 0);
    assert.ok(Math.abs(x[1]) < 1e-5 && Math.abs(x[x.length - 2]) < 1e-5, 'bords sans clic');
    if (force === 0) assert.equal(pic, 0);
    else assert.ok(rms > .005);
  }
  assert.notEqual(a.gauche.buffer, a.droite.buffer);
}
// Analyse de fréquence sur une fenêtre de Hann : mode le plus énergétique.
function dominante(x, taux, centre) {
  const n = Math.round(taux * .045), debut = Math.round(taux * centre) - Math.floor(n / 2);
  const fenetre = new Float64Array(n);
  for (let i = 0; i < n; i++) fenetre[i] = x[debut + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)));
  let meilleur = -1, frequence = 0;
  for (let f = 1800; f <= 4700; f += 25) {
    const k = 2 * Math.cos(2 * Math.PI * f / taux);
    let a = 0, b = 0;
    for (const v of fenetre) { const s = v + k * a - b; b = a; a = s; }
    const e = a * a + b * b - k * a * b;
    if (e > meilleur) { meilleur = e; frequence = f; }
  }
  return frequence;
}

test('module autonome et taille maximale', () => {
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(), 48000, .65);
});
test('durée 500 ms, échantillons finis, crête et continu aux différents taux', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of graines.slice(0, 4)) {
      for (const force of [0, .2, 1]) verifier(creer({ taux, graine, force }), taux, force);
    }
  }
});
test('déterminisme, graines, variantes et mémoire indépendante', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ taux: 44100, graine: 'axe', force: .8, variante: 2 });
  const a = creer(o), h = empreinte(a);
  const divers = graines.map(graine => empreinte(creer({ ...o, graine })));
  assert.equal(new Set(divers).size, graines.length);
  assert.notEqual(empreinte(creer({ ...o, variante: 3 })), h);
  assert.notEqual(empreinte(creer({ ...o, variante: 'droite' })), h);
  assert.equal(empreinte(autre(o)), h);
  a.gauche[10] = .8; a.droite[15] = -.8;
  assert.equal(empreinte(creer(o)), h);
});
test('valeurs invalides et bornage déterministes', () => {
  const creer = charger(), h = empreinte(creer());
  for (const o of [null, false, 5, 'axe', {}, { taux: NaN, force: Infinity, graine: {}, variante: NaN }]) {
    assert.equal(empreinte(creer(o)), h);
  }
  for (const [taux, attendu] of [[-1, 8000], [1e9, 192000], [44101, 44101]]) verifier(creer({ taux }), attendu, .65);
  assert.equal(empreinte(creer({ force: -1 })), empreinte(creer({ force: 0 })));
  assert.equal(empreinte(creer({ force: 2 })), empreinte(creer({ force: 1 })));
});
test('montée vers 4 kHz à la compression puis descente, stéréo et charge', () => {
  const creer = charger();
  const o = { taux: 48000, graine: 152, variante: 1 };
  const faible = creer({ ...o, force: .2 }), fort = creer({ ...o, force: .85 });
  assert.ok(stats(fort.gauche).rms > 2.5 * stats(faible.gauche).rms);
  assert.notEqual(createHash('sha256').update(Buffer.from(fort.gauche.buffer)).digest('hex'), createHash('sha256').update(Buffer.from(fort.droite.buffer)).digest('hex'));
  const debut = dominante(fort.gauche, o.taux, .075);
  const milieu = dominante(fort.gauche, o.taux, .24);
  const fin = dominante(fort.gauche, o.taux, .425);
  assert.ok(milieu >= 3700 && milieu <= 4300, `pic à ${milieu} Hz`);
  assert.ok(milieu - debut >= 350 && milieu - fin >= 350, `${debut}, ${milieu}, ${fin} Hz`);
});
test('budget de synthèse : moins de 60 ms par seconde de son', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 6; i++) creer({ taux, force: 1, graine: i });
    let meilleur = Infinity;
    for (let essai = 0; essai < 3; essai++) {
      const debut = performance.now();
      for (let i = 0; i < 6; i++) creer({ taux, force: 1, graine: i });
      meilleur = Math.min(meilleur, (performance.now() - debut) / 3);
    }
    assert.ok(meilleur < 60, `${taux} Hz : ${meilleur.toFixed(2)} ms/s`);
  }
});
