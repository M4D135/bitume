import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/scroll-inertie.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/scroll-inertie.js' });
const FRAME = 1000 / 60;
const proche = (a, b, eps = 1e-10) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + " != " + b);

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['scroll-inertie', 'temoin']);
  return contexte.BITUME.poste['scroll-inertie'];
}

test('scroll-inertie : enveloppe autonome, taille et interface scalaire', () => {
  const m = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|new)\b|Math\s*\.\s*random|\bimport\s*\(/);
  assert.ok(Object.isFrozen(m));
  const c = m.creer();
  assert.ok(Object.isFrozen(c));
  assert.equal(typeof c.position(0), 'number');
  assert.equal(typeof c.vitesse(0), 'number');
  assert.equal(typeof c.actif(0), 'boolean');
});

test('scroll-inertie : vitesse initiale depuis le geste, signe et origine', () => {
  const m = charger();
  for (const signe of [-1, 1]) {
    const delta = signe * 180;
    proche(m.vitesseInitiale(delta, 100), signe * 30);
    const c = m.creer(Object.freeze({ position: 100, delta, dureeMs: 100 }));
    assert.equal(c.position(0), 100);
    proche(c.vitesse(0), signe * 30);
    proche(c.position(FRAME), 100 + signe * 30);
    proche(m.creer({ delta, dureeMs: 100, vitesse: 7 }).vitesse(0), 7);
  }
});

test('scroll-inertie : friction .95 et somme géométrique à 60 Hz', () => {
  const m = charger();
  for (const initiale of [-120, -30, -1, 1, 30, 120]) {
    const c = m.creer({ vitesse: initiale });
    let v = initiale, x = 0;
    for (let i = 0; i * FRAME < c.duree; i++) {
      proche(c.vitesse(i * FRAME), v);
      proche(c.position(i * FRAME), x);
      x += v;
      v *= .95;
    }
  }
});

test('scroll-inertie : arrêt strict sous .5, sans dérive ni inversion', () => {
  const m = charger();
  for (const v0 of [-30, -0.5000000000000001, -0.5, -0.49, 0, .49, .5, .5000000000000001, 30]) {
    const c = m.creer({ vitesse: v0, position: 20 });
    const t = c.duree;
    assert.equal(c.actif(0), Math.abs(v0) >= .5);
    assert.equal(c.vitesse(t + FRAME), 0);
    assert.equal(c.actif(t + FRAME), false);
    assert.equal(c.position(t), c.position(t + 100000));
    proche(c.position(t), 20 + Math.sign(v0) * Math.max(0, Math.abs(v0) - .5) / .05);
    if (Math.abs(v0) >= .5) proche(c.vitesse(t), Math.sign(v0) * .5);
    if (Math.abs(v0) > .5) assert.ok(t > 0);
    let x = 20;
    for (let i = 0; i <= 100; i++) {
      const p = c.position(t * i / 100);
      assert.ok(v0 < 0 ? p <= x : p >= x);
      x = p;
    }
  }
  proche(m.creer({ vitesse: 30 }).position(4000), 590);
});

test('scroll-inertie : 30/60/120/144 Hz, appels hors ordre et micro-pas', () => {
  const m = charger();
  const c = m.creer({ vitesse: -30, position: 700 });
  for (const hz of [30, 60, 120, 144]) {
    let somme = 0;
    for (let i = 1; i <= hz * 3; i++) {
      const a = (i - 1) * 1000 / hz, b = i * 1000 / hz;
      somme += c.position(b) - c.position(a);
      if (b < c.duree) proche(c.vitesse(b) / c.vitesse(a), .95 ** (60 / hz));
    }
    proche(700 + somme, 110);
    proche(c.position(1000), m.deplacement(-30, 1000) + 700);
  }
  const d = m.deplacement(30, 1e-16);
  assert.ok(d > 0 && d < 1e-14);
  const avant = c.position(750);
  c.position(3000); c.vitesse(2); c.position(0);
  assert.equal(c.position(750), avant);
});

test('scroll-inertie : finitude, options invalides et déterminisme inter-VM', () => {
  const a = charger(), b = charger();
  for (const invalide of [undefined, null, NaN, Infinity, -Infinity, '10', {}, []]) {
    assert.equal(a.vitesseInitiale(30, invalide), 0);
    assert.equal(a.vitesseInitiale(invalide, 100), 0);
    assert.equal(a.vitesse(invalide, 100), 0);
    assert.equal(a.deplacement(invalide, 100), 0);
    assert.equal(a.creer({ vitesse: 10 }).position(invalide), 0);
  }
  for (const v of [0, 0.4, 0.5, 1, -1, -30, 400, Number.MAX_VALUE, -Number.MAX_VALUE]) {
    const options = Object.freeze({ vitesse: v, position: 23 });
    const x = a.creer(options), y = b.creer(options);
    for (const t of [-1, 0, 1e-16, 16, 300, 1234, 100000, Number.MAX_VALUE]) {
      for (const k of ['position', 'vitesse']) {
        assert.ok(Number.isFinite(x[k](t)));
        assert.equal(x[k](t), y[k](t));
      }
      assert.equal(x.actif(t), y.actif(t));
    }
    assert.deepEqual(options, { vitesse: v, position: 23 });
  }
});
