import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/reflet-route-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/reflet-route-a.js' });
const nom = 'reflet-route-a';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), performance: { now: interdit('performance.now') },
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return Object.freeze(contexte.BITUME.poste[nom]);
}
const borne = v => assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'scalaire borné : ' + v);

test('reflet : contrat autonome, taille et absence d’allocations dans le calcul', () => {
  const effet = charger();
  assert.deepEqual(Object.keys(effet).sort(), ['film', 'rugosite']);
  assert.equal(typeof effet.film, 'function');
  assert.equal(typeof effet.rugosite, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Array|Float32Array|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random/);
  const calcul = code.slice(code.indexOf('const borne'), code.indexOf("B.poste['" + nom));
  assert.doesNotMatch(calcul, /\[|\breturn\s*\{|\b(?:map|filter|reduce|push)\s*\(/);
});

test('reflet : sec, mouillage monotone et valeurs finies, même hors domaine', () => {
  const { film, rugosite } = charger();
  for (let i = -40; i <= 40; i++) for (let j = -20; j <= 20; j++) {
    const x = i * .137, z = j * .097;
    assert.equal(film(x, z, 0), 0);
    let f0 = 0, r0 = rugosite(x, z, 0);
    assert.ok(r0 >= .77 && r0 <= .94);
    for (let k = 1; k <= 10; k++) {
      const f = film(x, z, k / 10), r = rugosite(x, z, k / 10);
      borne(f); borne(r);
      assert.ok(f >= f0 - 1e-12 && r <= r0 + 1e-12);
      f0 = f; r0 = r;
    }
  }
  for (const x of [NaN, Infinity, -Infinity, undefined, -1e300, 1e300, 0]) {
    for (const z of [NaN, Infinity, -1e300, 1e300, 0]) {
      for (const m of [undefined, NaN, Infinity, -1, 0, .5, 1, 2]) {
        borne(film(x, z, m)); borne(rugosite(x, z, m));
      }
    }
  }
  assert.equal(film(2, 1, -3), film(2, 1, 0));
  assert.equal(rugosite(2, 1, 3), rugosite(2, 1, 1));
});

test('reflet : plaques sèches, mouillage partiel et traînées métriques axiales', () => {
  const { film, rugosite } = charger();
  let sec = 0, fort = 0, somme = 0, partiel = 0, dx = 0, dz = 0, n = 0;
  for (let i = 0; i < 120; i++) for (let j = 0; j < 80; j++) {
    const x = i * .173 - 10, z = j * .113 - 4.5;
    const f = film(x, z, 1), r = rugosite(x, z, 1);
    sec += f < .04; fort += f > .75; somme += f; partiel += film(x, z, .5);
    dx += Math.abs(f - film(x + .35, z, 1));
    dz += Math.abs(f - film(x, z + .35, 1));
    if (f > .95) assert.ok(r < .27, 'nappe à reflet net');
    if (f === 0) assert.ok(r >= .70, 'plaque mate');
    n++;
  }
  assert.ok(sec / n > .02 && sec / n < .25, 'plaques non uniformes');
  assert.ok(fort / n > .15 && fort / n < .65, 'nappes distinctes');
  assert.ok(somme / n > .4 && somme / n < .7, 'film global inégal');
  assert.ok(partiel / n > .015 && partiel / n < .2, 'remplissage progressif');
  assert.ok(dz > 1.65 * dx && dx > 0, 'variations plus rapides en travers de la route');
});

test('reflet : continuité spatiale et du mouillage, y compris les joints des cellules', () => {
  const { film, rugosite } = charger();
  const eps = 1e-6;
  for (const f of [film, rugosite]) for (let i = -35; i <= 35; i++) {
    for (const echelle of [.36, .40, .48, .68, .83, 2.4, 4.5, 8.5, 12.5, 19, 45]) {
      const x = i / echelle, z = i * .137;
      for (const m of [.5, .75, 1]) {
        assert.ok(Math.abs(f(x - eps, z, m) - f(x + eps, z, m)) < .001);
        assert.ok(Math.abs(f(z, x - eps, m) - f(z, x + eps, m)) < .001);
        assert.ok(Math.abs(f(x, z, m - eps) - f(x, z, m + eps)) < .001);
      }
    }
  }
});

test('reflet : déterminisme inter-VM, sans état partagé ni dépendance à l’ordre', () => {
  const a = charger(), b = charger();
  function empreinte(effet, parasite) {
    const hash = createHash('sha256');
    for (let i = -200; i <= 200; i++) {
      const x = i * .239, z = i * i * .001 - 12, m = (i + 200) / 400;
      if (parasite) { effet.film(-x, z + 33, 1); effet.rugosite(z, x, 0); }
      hash.update(JSON.stringify([effet.film(x, z, m), effet.rugosite(x, z, m)]));
    }
    return hash.digest('hex');
  }
  assert.equal(empreinte(a, false), empreinte(a, true));
  assert.equal(empreinte(a, false), empreinte(b, true));
});
