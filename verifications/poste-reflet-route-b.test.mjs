import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/reflet-route-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/reflet-route-b.js' });

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), require: interdit('require'),
    Image: interdit('Image'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), setTimeout: interdit('setTimeout'),
    performance: Object.freeze({ now: interdit('performance.now') }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['reflet-route-b', 'temoin']);
  return contexte.BITUME.poste['reflet-route-b'];
}

const grille = (fn) => {
  for (let i = 0; i < 80; i++) for (let j = 0; j < 40; j++) fn(i * .4 - 16, j * .325 - 6.5);
};

test('reflet : registre, autonomie, taille et interface scalaire', () => {
  const p = charger();
  assert.deepEqual(Object.keys(p).sort(), ['film', 'rugosite']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  for (const nom of ['film', 'rugosite']) assert.equal(typeof p[nom], 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random/);
});

test('reflet : bornes, valeurs finies, sécheresse et humidité monotone', () => {
  const p = charger();
  grille((x, z) => {
    let fp = 0, rp = 1;
    for (let i = 0; i <= 8; i++) {
      const m = i / 8, f = p.film(x, z, m), r = p.rugosite(x, z, m);
      assert.ok(Number.isFinite(f) && f >= 0 && f <= 1);
      assert.ok(Number.isFinite(r) && r >= .095 - 1e-12 && r <= .95 + 1e-12);
      assert.ok(f >= fp - 1e-12 && r <= rp + 1e-12);
      if (i === 0) { assert.equal(f, 0); assert.ok(r >= .68); }
      if (f > .8) assert.ok(r < .34);
      fp = f; rp = r;
    }
  });
});

test('reflet : traînées longitudinales et coexistence de plaques sèches et mouillées', () => {
  const p = charger();
  let dx = 0, dz = 0, sec = 0, plein = 0, n = 0, somme = 0, secFort = 0;
  grille((x, z) => {
    const f = p.film(x, z, .5);
    dx += Math.abs(f - p.film(x + .2, z, .5));
    dz += Math.abs(f - p.film(x, z + .2, .5));
    sec += Number(f < .1); plein += Number(f > .8);
    secFort += Number(p.film(x, z, 1) < .1);
    somme += f; n++;
  });
  assert.ok(dz > 1.8 * dx, 'direction x : variations transversales plus fortes');
  assert.ok(sec / n > .15 && plein / n > .04, 'répartition inégale à mi-humidité');
  assert.ok(secFort / n > .005 && secFort / n < .15, 'îlots drainés même sous forte pluie');
  assert.ok(somme / n > .2 && somme / n < .6);
});

test('reflet : continuité spatiale et continuité de la mise en eau', () => {
  const p = charger();
  grille((x, z) => {
    for (const fn of [p.film, p.rugosite]) {
      const a = fn(x, z, .6);
      assert.ok(Math.abs(a - fn(x + 1e-5, z, .6)) < .001);
      assert.ok(Math.abs(a - fn(x, z - 1e-5, .6)) < .001);
      assert.ok(Math.abs(fn(x, z, 1e-5) - fn(x, z, 0)) < 1e-6);
    }
  });
});

test('reflet : déterminisme inter-VM, sans état et sans répétition locale', () => {
  const a = charger(), b = charger();
  const empreinte = (p, decalage) => {
    const h = createHash('sha256');
    grille((x, z) => h.update(JSON.stringify([p.film(x + decalage, z, .5), p.rugosite(x + decalage, z, .5)])));
    return h.digest('hex');
  };
  const e = empreinte(a, 0);
  for (const d of [1, 5, 16, 32, 128, -128]) assert.notEqual(empreinte(a, d), e);
  assert.equal(empreinte(a, 0), e);
  assert.equal(empreinte(b, 0), e);
});

test('reflet : paramètres hors domaine et très grandes coordonnées', () => {
  const p = charger();
  for (const fn of [p.film, p.rugosite]) {
    for (const v of [undefined, null, NaN, Infinity, -Infinity, '0.5', {}]) {
      assert.equal(fn(1, 2, v), fn(1, 2, 0));
      assert.equal(fn(v, 2, .7), fn(0, 2, .7));
    }
    assert.equal(fn(1, 2, -2), fn(1, 2, 0));
    assert.equal(fn(1, 2, 3), fn(1, 2, 1));
    for (const v of [1e9, -1e9, Number.MAX_VALUE, -Number.MAX_VALUE]) {
      const r = fn(v, -v, .7);
      assert.ok(Number.isFinite(r) && r >= 0 && r <= 1);
    }
  }
});
