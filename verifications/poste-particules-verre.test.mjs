import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/particules-verre.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/particules-verre.js' });
const champs = ['x', 'y', 'taille', 'age', 'vie', 'opacite', 'r', 'v', 'b'];
const graines = [0, 1, 46, 20261214, -17, 0xffffffff, 'verre', ''];
const empreinte = p => createHash('sha256').update(JSON.stringify(p)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['particules-verre', 'temoin']);
  return { contexte, api: contexte.BITUME.poste['particules-verre'] };
}

function verifier(e, p) {
  assert.ok(e.nombre >= 20 && e.nombre <= 60);
  for (const nom of champs) {
    assert.equal(Object.prototype.toString.call(p[nom]), '[object Float32Array]');
    assert.equal(p[nom].length, e.nombre);
    for (const v of p[nom]) assert.ok(Number.isFinite(v), nom + ' : NaN/infini');
  }
  for (let i = 0; i < e.nombre; i++) {
    const r = p.taille[i] / 2, eps = .002;
    assert.ok(p.taille[i] >= 1 && p.taille[i] <= 3);
    assert.ok(p.x[i] >= r - eps && p.x[i] <= e.largeur - r + eps);
    assert.ok(p.y[i] >= r - eps && p.y[i] <= e.hauteur - r + eps);
    assert.ok(p.vie[i] >= 500 && p.vie[i] <= 2000);
    assert.ok(p.age[i] >= 0 && p.age[i] <= p.vie[i] + eps);
    assert.ok(p.opacite[i] >= 0 && p.opacite[i] <= .8);
    assert.ok(p.r[i] === 1 && p.v[i] >= 0 && p.v[i] <= 1 && p.b[i] >= 0 && p.b[i] <= 1);
  }
}

test('module autonome, taille et interface du registre', () => {
  const { api } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  assert.equal(typeof api.creer, 'function');
  assert.equal(typeof api.evaluer, 'function');
  const e = api.creer();
  assert.equal(e.nombre, 40);
  verifier(e, e.points);
});

test('20 à 60 points, diamètres, cotes, vie et amplitudes sur huit graines', () => {
  const { api } = charger();
  for (const graine of graines) for (const nombre of [20, 40, 60]) {
    const e = api.creer({ graine, nombre, largeur: 320, hauteur: 128 });
    assert.equal(e.nombre, nombre);
    for (let t = 0; t <= 4000; t += 61) verifier(e, api.evaluer(e, t));
  }
});

test('bornes des entrées, petits panneaux et temps extrêmes', () => {
  const { api } = charger();
  for (const options of [null, {}, false, { nombre: -4 }, { nombre: 100 },
    { nombre: NaN, largeur: Infinity, hauteur: -Infinity }, { largeur: 1, hauteur: 0 },
    { largeur: 16384, hauteur: 16384 }]) {
    const e = api.creer(options);
    const zero = empreinte(api.evaluer(e, 0));
    for (const t of [NaN, Infinity, -Infinity, -10, undefined]) {
      assert.equal(empreinte(api.evaluer(e, t)), zero);
    }
    for (const t of [0, 1, 1000, 1e15, Number.MAX_VALUE]) verifier(e, api.evaluer(e, t));
  }
  assert.equal(api.creer({ nombre: -4 }).nombre, 20);
  assert.equal(api.creer({ nombre: 100 }).nombre, 60);
});

test('déterminisme inter-VM, sans dépendance au pas ni aux saisons', () => {
  const { api } = charger(), autre = charger().api;
  const signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine, nombre: 60, largeur: 480, hauteur: 160 });
    const e = api.creer(o), f = autre.creer(o);
    const attendu = empreinte(api.evaluer(e, 1789));
    signatures.add(attendu);
    for (const t of [5000, 10, 1770, 1788]) api.evaluer(e, t);
    assert.equal(empreinte(api.evaluer(e, 1789)), attendu);
    assert.equal(empreinte(autre.evaluer(f, 1789)), attendu);
    for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
      assert.equal(empreinte(api.evaluer(api.creer({ ...o, saison }), 1789)), attendu);
    }
  }
  assert.equal(signatures.size, graines.length);
});

test('déplacement lent, renouvellement à opacité nulle et scintillement', () => {
  const { api } = charger();
  const e = api.creer({ nombre: 60 });
  let mouvements = 0, eclats = 0;
  for (let t = 0; t < 3000; t += 20) {
    const p = api.evaluer(e, t);
    const x = p.x.slice(), y = p.y.slice(), age = p.age.slice(), alpha = p.opacite.slice();
    api.evaluer(e, t + 20);
    for (let i = 0; i < e.nombre; i++) if (p.age[i] >= age[i]) {
      const d = Math.hypot(p.x[i] - x[i], p.y[i] - y[i]);
      assert.ok(d <= .101, 'vitesse <= 5 px/s');
      if (d > .015) mouvements++;
      if (Math.abs(p.opacite[i] - alpha[i]) > .01) eclats++;
    }
  }
  assert.ok(mouvements > 100 && eclats > 100);
  for (let i = 0; i < e.nombre; i++) {
    const t = e.durees[i] - e.phases[i];
    for (const dt of [-.01, 0, .01]) assert.ok(api.evaluer(e, t + dt).opacite[i] < 1e-6);
  }
});

test('tampons stables, sortie explicite et absence de création de tableaux par image', () => {
  const { api, contexte } = charger();
  const e = api.creer({ nombre: 60 }), f = api.creer({ nombre: 60 });
  const p = e.points, refs = champs.map(n => p[n]);
  const initial = empreinte(p);
  assert.equal(api.evaluer(e, 800, f.points), f.points);
  assert.equal(empreinte(p), initial);
  assert.notEqual(empreinte(f.points), initial);
  const attendu = empreinte(f.points);
  vm.runInContext('for (const k of ["Array", "Float32Array", "Float64Array", "Uint32Array", "ArrayBuffer", "Object", "Map", "Set"]) globalThis[k] = function(){throw Error("Allocation : " + k)};', contexte);
  for (let t = 0; t < 1000; t += 16) {
    assert.equal(api.evaluer(e, t), p);
    champs.forEach((nom, i) => assert.equal(p[nom], refs[i]));
  }
  assert.equal(empreinte(api.evaluer(e, 800)), attendu);
});
