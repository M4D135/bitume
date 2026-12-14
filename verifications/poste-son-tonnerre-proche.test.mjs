import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-tonnerre-proche.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-tonnerre-proche.js' });
const nom = 'son-tonnerre-proche';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), require: interdit('require'), Image: interdit('Image'),
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, Float32Array
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste[nom].creer };
}
function empreinte(s) {
  return createHash('sha256').update(Buffer.from(s.gauche.buffer)).update(Buffer.from(s.droite.buffer)).digest('hex');
}
function mesure(c, a, b) {
  let energie = 0, derivee = 0, pic = 0, somme = 0;
  for (let i = a; i < b; i++) {
    const x = c[i];
    assert.ok(Number.isFinite(x), 'échantillon non fini');
    energie += x * x; somme += x; pic = Math.max(pic, Math.abs(x));
    if (i > a) derivee += (x - c[i - 1]) ** 2;
  }
  return { rms: Math.sqrt(energie / (b - a)), pic, moyenne: somme / (b - a), brillance: derivee / Math.max(1e-30, energie) };
}

test('registre autonome, taille, aucune dépendance et options par défaut', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
  const s = creer();
  assert.equal(s.gauche.length, 7 * 48000);
  assert.equal(empreinte(s), empreinte(creer({ taux: NaN, force: NaN, variante: Infinity, graine: NaN })));
});

test('les trois variantes : durée, amplitude, DC, stéréo, attaque et descente spectrale', () => {
  const { creer } = charger();
  for (const taux of [8000, 16000, 44100, 48000]) for (const variante of [0, 1, 2]) {
    const s = creer({ taux, variante, graine: 'orage', force: .8 });
    assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
    assert.notEqual(s.gauche.buffer, s.droite.buffer);
    let ecart = 0, crete = 0;
    for (const c of [s.gauche, s.droite]) {
      assert.ok(c instanceof Float32Array);
      assert.equal(c.length, 7 * taux);
      const total = mesure(c, 0, c.length);
      crete = Math.max(crete, total.pic);
      assert.ok(total.pic < .9 && Math.abs(total.moyenne) < 1e-7);
      assert.equal(c[0], 0); assert.equal(c[c.length - 1], 0);
      const attaque = mesure(c, 0, Math.round(.30 * taux));
      const milieu = mesure(c, taux, 2 * taux);
      const fin = mesure(c, 5 * taux, 6 * taux);
      assert.ok(attaque.pic > milieu.pic * 1.15, 'coup distinct du roulement');
      assert.ok(milieu.rms > fin.rms * 1.6 && fin.rms > 1e-4, 'roulement décroissant mais présent');
      assert.ok(attaque.brillance > fin.brillance * 2, 'perte progressive des hautes fréquences');
      assert.ok(mesure(c, 6 * taux, 7 * taux).rms < milieu.rms * .4, 'fin amortie');
    }
    assert.ok(Math.abs(crete - .86 * .8) < 1e-6);
    for (let i = 0; i < s.gauche.length; i++) ecart += (s.gauche[i] - s.droite[i]) ** 2;
    assert.ok(ecart / s.gauche.length > 1e-7, 'stéréo non dupliquée');
  }
});

test('graine, variante et force : déterminisme, indépendance et silence', () => {
  const a = charger(), b = charger(), hashes = new Set();
  for (const graine of [0, -17, 0xffffffff, 'orage']) for (const variante of [0, 1, 2]) {
    const o = Object.freeze({ taux: 8000, graine, variante, force: 1 });
    const s = a.creer(o), h = empreinte(s);
    hashes.add(h);
    a.creer({ taux: 8000, graine: 42 });
    assert.equal(empreinte(b.creer(o)), h);
    s.gauche[10] = 123;
    assert.equal(empreinte(a.creer(o)), h);
  }
  assert.equal(hashes.size, 12);
  const options = { taux: 8000, graine: 19, variante: 2 };
  const plein = a.creer(options), demi = a.creer({ ...options, force: .5 });
  for (let i = 0; i < plein.gauche.length; i++) assert.ok(Math.abs(demi.gauche[i] - .5 * plein.gauche[i]) < 1e-7);
  for (const force of [0, -1]) {
    const s = a.creer({ ...options, force });
    assert.ok(s.gauche.every(x => x === 0) && s.droite.every(x => x === 0));
  }
});

test('budget CPU natif : moins de 60 ms de calcul par seconde à 48 kHz', () => {
  // Mesure hors VM isolée : celle-ci pénalise artificiellement les accès globaux.
  const moduleLocal = {};
  new Function('globalThis', source)(moduleLocal);
  const creer = moduleLocal.BITUME.poste[nom].creer;
  creer({ taux: 48000, variante: 0 });
  for (const variante of [0, 1, 2]) {
    const temps = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      creer({ taux: 48000, variante, graine: i });
      temps.push((performance.now() - debut) / 7);
    }
    temps.sort((a, b) => a - b);
    assert.ok(temps[1] < 60, `variante ${variante} : ${temps[1].toFixed(2)} ms/s`);
  }
});
