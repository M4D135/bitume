import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-page.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-page.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'page', ''];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Float32Array, Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-page', 'temoin']);
  return contexte.BITUME.poste['son-page'].creer;
}

function verifier(son, taux, force = 1) {
  const n = Math.round(taux * .120);
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  let pic = 0;
  for (const canal of [son.gauche, son.droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, n);
    assert.equal(Math.abs(canal[0]), 0);
    assert.equal(Math.abs(canal[n - 1]), 0);
    let somme = 0;
    for (const x of canal) {
      assert.ok(Number.isFinite(x));
      pic = Math.max(pic, Math.abs(x));
      somme += x;
    }
    assert.ok(Math.abs(somme / n) < 1e-8, 'composante continue négligeable');
    assert.ok(Math.abs(canal[1]) < .001 && Math.abs(canal[n - 2]) < .001, 'raccords doux');
  }
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  assert.ok(pic < .9);
  assert.ok(Math.abs(pic - .55 * force) < 1e-6, 'force et crête calibrées');
}

// Analyse de puissance sur fenêtres de Hann, sans bibliothèque externe.
function spectre(son, taux, debut, fin) {
  const a = Math.round(debut * taux), b = Math.round(fin * taux), n = b - a;
  const fenetre = new Float64Array(n);
  for (let i = 0; i < n; i++) fenetre[i] = (son.gauche[a + i] + son.droite[a + i]) * .25 * (1 - Math.cos(2 * Math.PI * i / (n - 1)));
  let energie = 0, moment = 0, max = 0;
  for (let f = 100; f <= 3900; f += 100) {
    const k = 2 * Math.cos(2 * Math.PI * f / taux);
    let s1 = 0, s2 = 0;
    for (const x of fenetre) { const s = x + k * s1 - s2; s2 = s1; s1 = s; }
    const p = s1 * s1 + s2 * s2 - k * s1 * s2;
    energie += p; moment += f * p; max = Math.max(max, p);
  }
  return { energie, moment, max };
}
function energie(canal, debut, fin) {
  let e = 0;
  for (let i = Math.floor(canal.length * debut); i < Math.floor(canal.length * fin); i++) e += canal[i] ** 2;
  return e;
}

test('son-page : registre autonome, taille et syntaxe', () => {
  const creer = charger();
  verifier(creer(), 48000);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|AudioContext)\b|\bMath\s*\.\s*random\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('son-page : 120 ms, amplitudes, NaN, DC et bords à toutes les fréquences', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of graines) verifier(creer({ taux, graine }), taux);
  }
  for (const taux of [NaN, Infinity, null, '48000']) verifier(creer({ taux }), 48000);
  verifier(creer({ taux: 1 }), 8000);
  verifier(creer({ taux: 1e99 }), 192000);
});

test('son-page : force linéaire et silence, valeurs invalides déterministes', () => {
  const creer = charger(), reference = creer({ graine: 3 });
  for (const force of [0, .1, .5, 1, -2, 4, NaN, Infinity, null]) {
    const f = Number.isFinite(force) ? Math.max(0, Math.min(1, force)) : 1;
    const son = creer({ force, graine: 3 });
    verifier(son, 48000, f);
    for (const cle of ['gauche', 'droite']) for (let i = 0; i < son[cle].length; i++) {
      assert.ok(Math.abs(son[cle][i] - reference[cle][i] * f) < 1e-7);
    }
  }
  const defaut = empreinte(creer());
  for (const o of [null, false, '', 0, {}, { graine: NaN }, { graine: {} }, { variante: 99 }]) assert.equal(empreinte(creer(o)), defaut);
});

test('son-page : balayage de bruit large et ascendant, panoramique subtil réversible', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 96000]) {
    const mesures = [[.009, .029], [.045, .075], [.090, .111]].map(() => ({ e: 0, m: 0 }));
    for (const graine of graines) {
      const son = creer({ taux, graine });
      const fenetres = [[.009, .029], [.045, .075], [.090, .111]];
      for (let i = 0; i < fenetres.length; i++) {
        const p = spectre(son, taux, ...fenetres[i]);
        assert.ok(p.max / p.energie < .65, 'bruit filtré, pas de raie dominante');
        mesures[i].e += p.energie; mesures[i].m += p.moment;
      }
      const ratio = (a, b) => 10 * Math.log10(energie(son.droite, a, b) / energie(son.gauche, a, b));
      assert.ok(ratio(0, .33) < -.5 && ratio(0, .33) > -5);
      assert.ok(ratio(.67, 1) > .5 && ratio(.67, 1) < 5);
      const inverse = creer({ taux, graine, variante: 'retour' });
      assert.deepEqual(inverse.gauche, son.droite);
      assert.deepEqual(inverse.droite, son.gauche);
    }
    const [bas, milieu, haut] = mesures.map(({ e, m }) => m / e);
    assert.ok(bas > 500 && bas < 1100, 'centre initial : ' + bas);
    assert.ok(milieu > bas + 200 && haut > milieu + 200, 'montée spectrale');
    assert.ok(haut > 1500 && haut < 2500, 'centre final : ' + haut);
  }
});

test('son-page : graines, répétabilité inter-VM, options intactes et buffers indépendants', () => {
  const a = charger(), b = charger(), signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine, taux: 44100, force: .8 });
    const son = a(o), attendu = empreinte(son);
    signatures.add(attendu);
    a({ graine: 42, variante: 1 });
    assert.equal(empreinte(a(o)), attendu);
    assert.equal(empreinte(b(o)), attendu);
    son.gauche[10] = 123; son.droite[11] = 123;
    assert.equal(empreinte(a(o)), attendu);
  }
  assert.equal(signatures.size, graines.length);
});

test('son-page : budget CPU natif inférieur à 60 ms par seconde de son', () => {
  const creer = new Function('globalThis', source + '\nreturn globalThis.BITUME.poste["son-page"].creer;')({});
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 80; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let essai = 0; essai < 3; essai++) {
      const debut = performance.now();
      for (let i = 0; i < 120; i++) creer({ taux, graine: i });
      mesures.push((performance.now() - debut) / (120 * .120));
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, taux + ' Hz : ' + mesures[1].toFixed(2) + ' ms/s');
  }
});
