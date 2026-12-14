import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-toggle-off.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-toggle-off.js' });
const nom = 'son-toggle-off';
const tauxTest = [8000, 22050, 44100, 48000, 96000, 192000];
const graines = [0, 1, 46, -17, 0xffffffff, 'bitume', ''];
const empreinte = s => createHash('sha256').update(Buffer.from(s.gauche.buffer)).update(Buffer.from(s.droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return contexte.BITUME.poste[nom].creer;
}

function rms(a, taux, debut, fin) {
  let s = 0, n = 0;
  for (let i = Math.round(debut * taux); i < Math.min(a.length, Math.round(fin * taux)); i++) { s += a[i] ** 2; n++; }
  return Math.sqrt(s / n);
}

function verifier(s, taux, force = 1) {
  assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
  let crete = 0;
  for (const a of [s.gauche, s.droite]) {
    assert.equal(Object.prototype.toString.call(a), '[object Float32Array]');
    assert.equal(a.length, Math.round(.085 * taux));
    assert.equal(a[0], 0); assert.equal(a.at(-1), 0);
    let somme = 0;
    for (const v of a) { assert.ok(Number.isFinite(v)); assert.ok(Math.abs(v) < .9); crete = Math.max(crete, Math.abs(v)); somme += v; }
    assert.ok(Math.abs(somme / a.length) < 1e-8, 'composante continue');
    if (!force) continue;
    const choc = rms(a, taux, 0, .025), queue = rms(a, taux, .025, .055), fin = rms(a, taux, .055, .085);
    assert.ok(choc > 2 * queue && queue > 3 * fin && fin > 0, 'choc de 25 ms puis queue amortie de 60 ms');
    // Mesure par passages à zéro interpolés sur la queue, loin de l'impact.
    let premier = null, dernier = 0, n = 0;
    for (let i = Math.ceil(.027 * taux); i < Math.floor(.070 * taux); i++) {
      if (a[i-1] <= 0 && a[i] > 0) {
        const p = i - 1 - a[i-1] / (a[i] - a[i-1]);
        if (premier === null) premier = p;
        dernier = p; n++;
      }
    }
    assert.ok(n > 20);
    const hz = taux * (n - 1) / (dernier - premier);
    assert.ok(Math.abs(hz - 800) < 1, 'résonance 800 Hz : ' + hz);
  }
  assert.ok(Math.abs(crete - .72 * force) < 1e-6, 'crête commune et force linéaire');
}

test('module autonome, taille et options par défaut', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require)\b|\bimport\s|\bexport\s/);
  const creer = charger(), attendu = empreinte(creer());
  for (const o of [undefined, null, false, 0, 'off', {}]) assert.equal(empreinte(creer(o)), attendu);
  for (const o of [{ taux: NaN }, { taux: -1 }, { taux: Infinity }, { force: NaN }, { graine: NaN }, { variante: {} }]) assert.equal(empreinte(creer(o)), attendu);
  verifier(creer(), 48000);
});

test('durée, crête, DC, stéréo, amortissement et 800 Hz à tous les taux', () => {
  const creer = charger();
  for (const taux of tauxTest) for (const graine of graines) {
    const s = creer({ taux, graine, variante: 'butée' }); verifier(s, taux);
    assert.notDeepEqual(s.gauche, s.droite);
  }
  verifier(creer({ taux: 1000 }), 8000);
  verifier(creer({ taux: 1000000 }), 192000);
});

test('force bornée et proportionnelle, silence à zéro', () => {
  const creer = charger(), ref = creer({ force: 1 });
  for (const force of [0, .1, .5, 1, 2, -1]) {
    const s = creer({ force }), f = Math.max(0, Math.min(1, force));
    verifier(s, 48000, f);
    for (const c of ['gauche', 'droite']) for (let i = 0; i < ref[c].length; i++) assert.ok(Math.abs(s[c][i] - f * ref[c][i]) < 1e-7);
  }
});

test('déterminisme, variantes, options intactes et buffers indépendants', () => {
  const a = charger(), b = charger(), hashes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 44100, graine, variante: 2, force: .7 });
    const s = a(o), h = empreinte(s); hashes.add(h);
    a({ graine: 'autre' });
    assert.equal(empreinte(b(o)), h); assert.equal(empreinte(a(o)), h);
    s.gauche.fill(0); assert.equal(empreinte(a(o)), h);
  }
  assert.equal(hashes.size, graines.length);
  assert.notEqual(empreinte(a({ variante: 1 })), empreinte(a({ variante: 2 })));
});

test('budget CPU natif : moins de 60 ms par seconde de son', () => {
  // Mesure du code optimisé par Node, pas de la surcharge de passage entre VM.
  const racine = {};
  new Function('globalThis', source)(racine);
  const creer = racine.BITUME.poste[nom].creer;
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 50; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let r = 0; r < 5; r++) {
      const debut = performance.now();
      for (let i = 0; i < 40; i++) creer({ taux, graine: i });
      mesures.push((performance.now() - debut) / (40 * .085));
    }
    mesures.sort((a, b) => a - b);
    console.log(`${taux} Hz : ${mesures[2].toFixed(2)} ms/s de son`);
    assert.ok(mesures[2] < 60, 'budget CPU : ' + mesures[2]);
  }
});
