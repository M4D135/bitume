import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/moteur-charge-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/moteur-charge-d.js' });
const nom = 'moteur-charge-d';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), Audio: interdit('Audio'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  const creer = contexte.BITUME.poste[nom].creer;
  assert.equal(typeof creer, 'function');
  return creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');
function verifier(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  let energie = 0;
  for (const voie of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(voie), '[object Float32Array]');
    assert.equal(voie.length, taux * 3);
    let somme = 0, carres = 0, pic = 0;
    for (const x of voie) {
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; carres += x * x; pic = Math.max(pic, Math.abs(x));
    }
    assert.ok(pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(somme / voie.length) < 1e-6, 'pas de composante continue');
    assert.ok(Math.abs(voie[0] - voie.at(-1)) < .025, 'raccord circulaire sans saut audible');
    const rms = Math.sqrt(carres / voie.length);
    if (force === 0) assert.equal(pic, 0);
    else assert.ok(rms > .06 * force && rms < .45 * force, 'énergie utile et non écrêtée');
    energie += carres;
  }
  return Math.sqrt(energie / (2 * son.gauche.length));
}

// Spectre FFT fenêtré, par moyenne de quatre tranches éloignées dans la boucle.
function spectre(son, taille = 8192) {
  const p = new Float64Array(taille / 2);
  for (let segment = 0; segment < 4; segment++) {
    const re = new Float64Array(taille), im = new Float64Array(taille);
    const depart = Math.floor(segment * (son.gauche.length - taille) / 3);
    for (let i = 0; i < taille; i++) re[i] = .25 * (son.gauche[depart + i] + son.droite[depart + i])
      * (1 - Math.cos(2 * Math.PI * i / (taille - 1)));
    for (let i = 1, j = 0; i < taille; i++) {
      let bit = taille >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) [re[i], re[j]] = [re[j], re[i]];
    }
    for (let len = 2; len <= taille; len *= 2) {
      const a = -2 * Math.PI / len, c = Math.cos(a), s = Math.sin(a);
      for (let j = 0; j < taille; j += len) {
        let u = 1, v = 0;
        for (let k = j; k < j + len / 2; k++) {
          const l = k + len / 2, x = re[l] * u - im[l] * v, y = re[l] * v + im[l] * u;
          re[l] = re[k] - x; im[l] = im[k] - y; re[k] += x; im[k] += y;
          const w = u * c - v * s; v = v * c + u * s; u = w;
        }
      }
    }
    for (let i = 0; i < p.length; i++) p[i] += re[i] ** 2 + im[i] ** 2;
  }
  const bande = (a, b) => {
    let e = 0;
    for (let i = Math.ceil(a * taille / 48000); i < Math.min(p.length, b * taille / 48000); i++) e += p[i];
    return e;
  };
  return { bande, total: bande(0, 24000) };
}

test('registre autonome, taille et interdictions', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|Audio|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(charger()(), 48000);
});

test('durée, crêtes, DC et raccord, aux taux usuels et extrêmes', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'charge', 0xffffffff]) verifier(creer({ taux, graine }), taux);
  }
});

test('signature V6 quatre temps à 10000 tr/min, harmoniques et turbo', () => {
  const son = charger()({ taux: 48000, graine: 627 });
  const { bande, total } = spectre(son);
  assert.ok(bande(480, 520) / total > .12, 'ordre de combustion 500 Hz');
  for (const f of [1000, 1500, 2000, 2500]) {
    assert.ok(bande(f - 45, f + 45) / total > .015, 'harmonique ' + f);
  }
  assert.ok(bande(3400, 3900) / total > .012, 'sifflement et souffle de turbine');
  assert.ok(bande(4500, 8000) / total > .012, 'grain et turbulence');
  assert.ok(bande(8000, 24000) / total < .12, 'aigu maîtrisé');
  let gg = 0, dd = 0, gd = 0;
  for (let i = 0; i < son.gauche.length; i++) {
    const g = son.gauche[i], d = son.droite[i]; gg += g * g; dd += d * d; gd += g * d;
  }
  const correlation = gd / Math.sqrt(gg * dd);
  assert.ok(correlation > .65 && correlation < .99, 'stéréo centrée mais distincte');
});

test('déterminisme, variantes et absence de partage mutable', () => {
  const a = charger(), b = charger(), options = Object.freeze({ taux: 44100, graine: 'v6', force: .8, variante: 'usure' });
  const original = a(options), h = empreinte(original);
  assert.notEqual(empreinte(a({ ...options, graine: 'autre' })), h);
  assert.notEqual(empreinte(a({ ...options, variante: 2 })), h);
  assert.equal(empreinte(b(options)), h);
  const second = a(options);
  original.gauche[0] = 4; original.droite[0] = -4;
  assert.equal(empreinte(second), h);
  assert.equal(empreinte(a(options)), h);
});

test('force et entrées hors domaine bornées', () => {
  const creer = charger(), defaut = empreinte(creer());
  for (const o of [null, {}, false, { taux: NaN, force: Infinity, graine: {}, variante: [] }]) {
    assert.equal(empreinte(creer(o)), defaut);
  }
  const taux = 22050, plein = verifier(creer({ taux }), taux);
  const quart = verifier(creer({ taux, force: .25 }), taux, .25);
  assert.ok(quart < plein * .45);
  verifier(creer({ taux, force: -1 }), taux, 0);
  assert.equal(empreinte(creer({ taux, force: 2 })), empreinte(creer({ taux })));
  assert.equal(creer({ taux: 1 }).gauche.length, 24000);
});

test('budget de calcul : médiane de trois générations à 48 kHz', t => {
  const creer = charger();
  creer({ taux: 48000 });
  const temps = [];
  for (let i = 0; i < 3; i++) {
    const debut = performance.now(); creer({ taux: 48000, graine: i });
    temps.push((performance.now() - debut) / 3);
  }
  const mediane = temps.sort((a, b) => a - b)[1];
  t.diagnostic(mediane.toFixed(2) + ' ms de calcul / seconde de son');
  assert.ok(mediane < 60, 'budget 60 ms/s');
});
