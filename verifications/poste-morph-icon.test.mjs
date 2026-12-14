import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/morph-icon.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/morph-icon.js' });
const empreinte = (v) => createHash('sha256').update(JSON.stringify(Array.from(v))).digest('hex');
function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    setTimeout: interdit('setTimeout'), require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, api: contexte.BITUME.poste['morph-icon'] };
}
const proche = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const depart = Object.freeze([Object.freeze([0, 0]), Object.freeze([12, 0]), Object.freeze([12, 12]), Object.freeze([0, 12])]);
const arrivee = Object.freeze([Object.freeze([6, 0]), Object.freeze([12, 6]), Object.freeze([6, 12]), Object.freeze([0, 6])]);
const options = Object.freeze({ depart, arrivee });

test('morph-icon : registre isolé, autonomie et taille maximale', () => {
  const { contexte, api } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['morph-icon', 'temoin']);
  assert.equal(api.duree, 200);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});

test('morph-icon : 200 ms, sinus symétrique, bornes et vitesse nulle aux extrémités', () => {
  const { api } = charger();
  const p = api.progression;
  for (const t of [NaN, undefined, -Infinity, -10, 0, '100', Symbol(), {}]) assert.equal(p(t), 0);
  for (const t of [200, 201, Infinity]) assert.equal(p(t), 1);
  proche(p(50), (1 - Math.SQRT1_2) / 2);
  proche(p(100), .5);
  proche(p(150), (1 + Math.SQRT1_2) / 2);
  assert.ok(p(.01) < 1e-8 && 1 - p(199.99) < 1e-8);
  assert.ok(p(1e-8) > 0);
  for (let t = 0; t < 200; t++) {
    assert.ok(p(t + 1) > p(t));
    proche(p(t) + p(200 - t), 1);
  }
});

test('morph-icon : correspondance sommet à sommet, cotes et absence de NaN', () => {
  const { api } = charger();
  const e = api.creer(options);
  assert.equal(e.nombre, 4);
  assert.equal(e.dimension, 2);
  assert.equal(Object.prototype.toString.call(e.sommets), '[object Float32Array]');
  assert.deepEqual(Array.from(e.sommets), depart.flat());
  for (let t = 0; t <= 200; t++) {
    const a = e.evaluer(t);
    assert.equal(a.termine, t === 200);
    for (let i = 0; i < a.sommets.length; i++) {
      const x = depart.flat()[i], y = arrivee.flat()[i];
      assert.ok(Number.isFinite(a.sommets[i]));
      assert.ok(a.sommets[i] >= Math.min(x, y) && a.sommets[i] <= Math.max(x, y));
      proche(a.sommets[i], x + (y - x) * api.progression(t));
    }
  }
  assert.deepEqual(Array.from(e.sommets), arrivee.flat());
  assert.deepEqual(Array.from(e.evaluer(NaN).sommets), depart.flat());
  assert.equal(e.termine, false);
});

test('morph-icon : sortie et tampon stables, temps non monotones, VM indépendantes', () => {
  const { api } = charger(), autre = charger().api;
  const a = api.creer(options), b = autre.creer(options), tampon = a.sommets;
  const attendu = empreinte(a.evaluer(73.5).sommets);
  for (const t of [200, -1, 150, NaN, 0, 73.5]) {
    assert.equal(a.evaluer(t), a);
    assert.equal(a.sommets, tampon);
    assert.equal(empreinte(a.sommets), empreinte(b.evaluer(t).sommets));
  }
  assert.equal(empreinte(a.sommets), attendu);
  assert.notEqual(a.sommets, b.sommets);
  a.sommets.fill(999);
  assert.equal(empreinte(a.evaluer(73.5).sommets), attendu);
});

test('morph-icon : tableaux plats ou imbriqués 3D, copies des sources', () => {
  const { api } = charger();
  const a = new Float32Array([0, 0, 0, 4, 8, 12]);
  const b = [[2, 4, 6], [8, 12, 16]];
  const e = api.creer({ depart: a, arrivee: b, dimension: 3 });
  a.fill(999); b[0].fill(999);
  assert.equal(e.nombre, 2);
  assert.deepEqual(Array.from(e.evaluer(100).sommets), [1, 2, 3, 6, 10, 14]);
});

test('morph-icon : rejette les topologies incompatibles et coordonnées invalides', () => {
  const { api } = charger();
  for (const o of [undefined, {}, { ...options, dimension: 4 }, { ...options, arrivee: [1, 2] },
    { depart: [], arrivee: [] }, { depart: [0, NaN], arrivee: [0, 1] },
    { depart: [0, Infinity], arrivee: [0, 1] }, { depart: [0, 1e40], arrivee: [0, 1] },
    { depart: [[0, 1], [2, 3, 4]], arrivee: [1, 2, 3, 4] },
    { depart: [0, '1'], arrivee: [0, 1] }]) assert.throws(() => api.creer(o));
});

test('morph-icon : interpolation explicite sans état, précision et indépendance', () => {
  const { api } = charger();
  const a = new Float32Array([0, -3e38]), b = new Float32Array([12, 3e38]);
  const sortie = new Float32Array(2);
  proche(api.interpoler(a, b, 100, sortie), .5);
  proche(sortie[0], 6);
  assert.ok(Math.abs(sortie[1]) < 1e24);
  for (const t of [NaN, Symbol(), '200']) {
    assert.equal(api.interpoler(a, b, t, sortie), 0);
    assert.deepEqual(sortie, a);
    const e = api.creer(options).evaluer(t);
    assert.equal(e.termine, false);
    assert.deepEqual(Array.from(e.sommets), depart.flat());
  }
  for (let t = 0; t <= 200; t++) {
    api.interpoler(a, b, t, sortie);
    assert.ok(sortie.every(Number.isFinite));
  }
  assert.deepEqual(sortie, b);
});
