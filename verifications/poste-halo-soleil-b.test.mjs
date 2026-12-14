import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halo-soleil-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/halo-soleil-b.js' });
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const EPS = 1e-12;
const hauteurs = [-.12, -.08, -.04, 0, .03, .065, .105, .17, .28, .5, .8, 1.10, Math.PI / 2];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, ...contexte.BITUME.poste['halo-soleil-b'] };
}

function verifier(c) {
  assert.equal(c.length, 3);
  for (const v of c) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'RGB linéaire borné');
  assert.ok(c[0] + EPS >= c[1] && c[1] + EPS >= c[2], 'diffusion chaude');
}

test('halo solaire : registre autonome et taille du module', () => {
  const { contexte, profil, scintille } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['halo-soleil-b', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste['halo-soleil-b']).sort(), ['profil', 'scintille']);
  assert.equal(typeof profil, 'function');
  assert.equal(profil.length, 2);
  assert.equal(typeof scintille, 'function');
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('halo solaire : profil fini, radial décroissant, sans couronne ni discontinuité de support', () => {
  const { profil } = charger();
  const out = new Float64Array(3), precedent = [0, 0, 0];
  for (const h of hauteurs) {
    for (let i = 0; i <= 1600; i++) {
      const a = i * .65 / 1600;
      const c = profil(a, h);
      assert.ok(Array.isArray(c) && Object.isFrozen(c));
      verifier(c);
      assert.equal(c, profil(-a, h), 'angle signé équivalent');
      assert.equal(profil(a, h, out), out);
      verifier(out);
      for (let k = 0; k < 3; k++) {
        if (i) assert.ok(out[k] <= precedent[k] + EPS, 'aucune remontée annulaire');
        precedent[k] = out[k];
      }
      if (a >= .54) assert.ok(c.every(v => v === 0));
    }
  }
  assert.ok(profil(0, .105)[0] > .98, 'coeur intense');
  assert.ok(profil(.035, .105)[0] > .10, 'auréole perceptible');
  assert.ok(profil(.12, .105)[0] < .08, 'queue discrète');
  assert.ok(profil(.40, .105)[0] < .01, 'pas de voile global');
  assert.ok(profil(.54 - 1e-5, .105, out)[0] < 1e-8, 'extinction lisse');
});

test('halo solaire : hauteur signée et coloration du soleil bas', () => {
  const { profil } = charger();
  const out = [0, 0, 0];
  assert.ok(profil(0, -.12).every(v => v === 0));
  assert.ok(profil(0, 1.10).every(v => v === 0));
  assert.ok(profil(0, -.06)[0] < profil(0, 0)[0]);
  assert.ok(profil(0, 0)[0] < profil(0, .105)[0]);
  assert.ok(profil(0, .50)[0] > profil(0, .80)[0]);
  const bas = profil(.035, .035, out)[2] / out[0];
  const haut = profil(.035, .28, out)[2] / out[0];
  assert.ok(bas < haut, 'aureole plus ambrée au ras de l’horizon');
  assert.equal(profil(.04), profil(.04, .105), 'hauteur par défaut');
});

test('halo solaire : entrées invalides et extrêmes sans NaN', () => {
  const { profil, scintille } = charger();
  const out = new Float32Array(3);
  const invalides = [NaN, Infinity, -Infinity, undefined, null, '', '0', {}, [], Symbol('x'), 0n];
  for (const a of [...invalides, -Number.MAX_VALUE, Number.MAX_VALUE, 0, .105]) {
    for (const h of [...invalides, -Number.MAX_VALUE, Number.MAX_VALUE, .105]) {
      verifier(profil(a, h));
      verifier(profil(a, h, out));
    }
  }
  for (const t of invalides) assert.equal(scintille(t), scintille(0));
  for (const t of [-Number.MAX_VALUE, Number.MAX_VALUE, -1e20, 1e20]) {
    const v = scintille(t);
    assert.ok(Number.isFinite(v) && v >= .88 - EPS && v <= 1 + EPS);
  }
});

test('halo solaire : erreur de quantification contrôlée et sortie continue réutilisée', () => {
  const { profil } = charger();
  const out = new Float64Array(3);
  let erreur = 0;
  for (let j = 0; j <= 300; j++) {
    const h = -.12 + 1.22 * j / 300;
    for (let i = 0; i <= 400; i++) {
      const a = .54 * (i / 400) ** 2;
      const p = profil(a, h);
      assert.equal(p, profil(a, h), 'même tableau immuable sans allocation');
      assert.equal(out, profil(a, h, out));
      for (let k = 0; k < 3; k++) erreur = Math.max(erreur, Math.abs(p[k] - out[k]));
    }
  }
  assert.ok(erreur < .016, 'écart max échantillonné : ' + erreur);
  const a = profil(.02, .10), hash = empreinte(a);
  assert.throws(() => { a[0] = 123; }, TypeError);
  profil(.10, .20, out);
  assert.equal(empreinte(a), hash, 'aucun cache de sortie mutable');
  const precis = profil(.02, .10, out)[0];
  const voisin = profil(.020001, .10, out)[0];
  assert.ok(precis !== voisin && Math.abs(precis - voisin) < .001, 'interpolation analytique continue');
});

test('halo solaire : scintillement lent, borné et non répétitif à court terme', () => {
  const { scintille } = charger();
  let min = Infinity, max = -Infinity, variation = 0, precedent = scintille(-30);
  for (let i = 0; i <= 36000; i++) {
    const t = -30 + i / 60, v = scintille(t);
    assert.ok(Number.isFinite(v) && v >= .88 - EPS && v <= 1 + EPS);
    min = Math.min(min, v); max = Math.max(max, v);
    variation = Math.max(variation, Math.abs(v - precedent)); precedent = v;
  }
  assert.ok(max - min > .085, 'variation visible mais douce');
  assert.ok(variation < .0008, 'variation par image à 60 Hz');
  for (const periode of [4, 8, 12, 16, 20, 30, 60]) {
    assert.ok(Array.from({ length: 60 }, (_, i) => Math.abs(scintille(i / 3) - scintille(i / 3 + periode))).some(d => d > .018));
  }
});

test('halo solaire : déterminisme intercalé et indépendant des VM', () => {
  const a = charger(), b = charger();
  const points = hauteurs.flatMap(h => [0, .007, .03, .11, .38, .54].map(angle => [angle, h]));
  const signature = m => empreinte([points.map(p => m.profil(...p)), points.map((_, i) => m.scintille(i * 1.731 - 20))]);
  const attendu = signature(a);
  a.profil(.018, .16, new Float64Array(3));
  a.scintille(123456.78);
  assert.equal(signature(a), attendu);
  assert.equal(signature(b), attendu);
});
