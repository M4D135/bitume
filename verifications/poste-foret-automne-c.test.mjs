import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'foret-automne-c';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/' + nom + '.js' });
function charger() {
  const interdit = (n) => () => { throw new Error('Dépendance interdite : ' + n); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array, BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), document: undefined,
    AudioContext: interdit('AudioContext'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.equal(typeof contexte.BITUME.poste[nom].creer, 'function');
  return contexte.BITUME.poste[nom].creer;
}
function natif() {
  const monde = {};
  return new Function('globalThis', source + '\nreturn globalThis.BITUME.poste["' + nom + '"].creer;')(monde);
}
function empreinte(s) {
  return createHash('sha256').update(Buffer.from(s.gauche.buffer)).update(Buffer.from(s.droite.buffer)).digest('hex');
}
function rms(a, debut = 0, fin = a.length) {
  let q = 0;
  for (let i = debut; i < fin; i++) q += a[i] * a[i];
  return Math.sqrt(q / (fin - debut));
}
function verifier(s, taux) {
  assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
  assert.ok(s.gauche instanceof Float32Array && s.droite instanceof Float32Array);
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
  for (const a of [s.gauche, s.droite]) {
    assert.equal(a.length, 10 * taux);
    let somme = 0, pic = 0, joint = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; pic = Math.max(pic, Math.abs(x));
      if (i && (i < taux / 20 || i > a.length - taux / 20)) joint = Math.max(joint, Math.abs(x - a[i - 1]));
    }
    assert.ok(pic < .9 && pic > .025, 'crête bornée et audible');
    assert.ok(Math.abs(somme / a.length) < 1e-7, 'pas de composante continue');
    assert.ok(rms(a) > .003, 'fond non silencieux');
    // Un bruit périodique n’a pas à avoir ses deux derniers échantillons égaux :
    // le saut de raccord doit rester dans la dynamique locale naturelle.
    assert.ok(Math.abs(a[0] - a.at(-1)) <= 1.15 * joint + 1e-6, 'pas de saut anormal au raccord');
    const n = Math.round(taux * .04), debut = rms(a, 0, n), fin = rms(a, a.length - n);
    assert.ok(Math.max(debut, fin) / Math.min(debut, fin) < 2.5, 'énergie continue au raccord');
    assert.ok(rms(a, 0, taux) > .002 && rms(a, 9 * taux, 10 * taux) > .002, 'pas de silence artificiel');
  }
  let q = 0;
  for (let i = 0; i < s.gauche.length; i++) q += (s.gauche[i] - s.droite[i]) ** 2;
  assert.ok(Math.sqrt(q / s.gauche.length) > .002, 'deux plans stéréo distincts');
}

test('module autonome, registre préservé et taille', () => {
  const creer = charger();
  verifier(creer({ taux: 8000, graine: 0 }), 8000);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|AudioContext)\b/);
});
test('durée, crête, DC, raccord et stéréo sur plusieurs taux et graines', () => {
  const creer = natif();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, 538, -17, 'feuilles']) verifier(creer({ taux, graine }), taux);
  }
});
test('déterminisme, variantes, force et isolation des tableaux', () => {
  const creer = natif(), autre = natif(), options = Object.freeze({ taux: 16000, graine: 'érable', force: .7, variante: 2 });
  const a = creer(options), h = empreinte(a);
  assert.notEqual(empreinte(creer({ ...options, graine: 1 })), h);
  assert.notEqual(empreinte(creer({ ...options, variante: 3 })), h);
  assert.equal(empreinte(creer(options)), h);
  assert.equal(empreinte(autre(options)), h);
  const b = creer(options); a.gauche[0] = 123;
  assert.equal(empreinte(b), h);
  assert.ok(rms(creer({ ...options, force: 1 }).gauche) > 1.5 * rms(creer({ ...options, force: 0 }).gauche));
});
test('options invalides, défaut et taux bornés', () => {
  const creer = natif(), defaut = empreinte(creer());
  for (const o of [null, {}, false, { taux: NaN, graine: Infinity, force: NaN }, { graine: {} }]) assert.equal(empreinte(creer(o)), defaut);
  verifier(creer({ taux: 1, force: -10 }), 8000);
  verifier(creer({ taux: 1e9, force: 10 }), 192000);
});
test('craquement localisé, oiseaux et fond variable', () => {
  const taux = 48000, { gauche: g, droite: d } = natif()({ taux, graine: 538, force: .65 });
  const pic = (a, x, y) => {
    let p = 0; for (let i = x * taux; i < y * taux; i++) p = Math.max(p, Math.abs(a[i])); return p;
  };
  assert.ok(pic(g, 4.5, 5.7) > 2 * rms(g));
  const blocs = Array.from({ length: 20 }, (_, i) => rms(g, i * taux / 2, (i + 1) * taux / 2));
  assert.ok(Math.max(...blocs) / Math.min(...blocs) > 1.4, 'rafales irrégulières');
  // Détection d'une ligne mélodique par cohérence de phase locale (FFT évitée).
  function siffle(a, debut, fin, basse, haute) {
    const n = 960; let meilleur = 0;
    for (let i = Math.floor(debut * taux); i + n < fin * taux; i += n) {
      let energie = 0; for (let j = 0; j < n; j++) energie += a[i + j] ** 2;
      for (let f = basse; f <= haute; f += 50) {
        const c = 2 * Math.cos(2 * Math.PI * f / taux); let u = 0, v = 0;
        for (let j = 0; j < n; j++) { const w = a[i + j] + c * u - v; v = u; u = w; }
        meilleur = Math.max(meilleur, (u * u + v * v - c * u * v) / (n * energie));
      }
    }
    return meilleur;
  }
  assert.ok(siffle(g, 1.3, 2.8, 1950, 3100) > .035, 'premier oiseau');
  assert.ok(siffle(d, 7.3, 8.9, 1500, 2600) > .035, 'second oiseau');
});
test('budget de synthèse inférieur à 60 ms par seconde de son', () => {
  const creer = natif();
  creer({ taux: 48000 });
  for (const taux of [48000, 96000, 192000]) {
    const essais = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now(); creer({ taux, graine: i }); essais.push((performance.now() - debut) / 10);
    }
    const ms = Math.min(...essais);
    console.log(taux + ' Hz : ' + ms.toFixed(2) + ' ms/s');
    assert.ok(ms < 60, 'budget ' + taux + ' Hz : ' + ms);
  }
});
