import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/neige-vent.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/neige-vent.js' });
const solPlat = () => 0;
const congere = (x, z) => 1.15 * Math.exp(-((x + 3) ** 2 / 5 + (z + 2) ** 2 / 9));
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  let allocation = false;
  function F32(n) { assert.ok(!allocation, 'allocation F32 dans pas'); return new Float32Array(n); }
  function F64(n) { assert.ok(!allocation, 'allocation F64 dans pas'); return new Float64Array(n); }
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, document: interdit, require: interdit,
    Float32Array: F32, Float64Array: F64 }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['neige-vent', 'temoin']);
  return o => {
    allocation = false;
    const a = contexte.BITUME.poste['neige-vent'].creer(o);
    allocation = true;
    return a;
  };
}
function verifier(a, terrain, rayon, hauteur, cx = 0, cz = 0) {
  const v = a.instances;
  assert.ok(v instanceof Float32Array);
  assert.equal(v.length, a.nombre * 12);
  assert.equal(a.stride, 12);
  assert.ok(a.nombre <= 1500);
  for (let k = 0; k < v.length; k += 12) {
    for (let j = 0; j < 12; j++) assert.ok(Number.isFinite(v[k + j]), 'NaN/Inf');
    assert.ok(Math.abs(v[k] - cx) <= rayon + .01 && Math.abs(v[k + 2] - cz) <= rayon + .01);
    const h = v[k + 1] - terrain(v[k], v[k + 2]);
    const type = k / 12 >= a.nombreSol ? 1 : 0;
    assert.equal(v[k + 10], type);
    assert.ok(h >= -.001 && h <= (type ? hauteur : .9) + .001, 'altitude relative');
    assert.ok(Math.abs(Math.hypot(v[k + 3], v[k + 4], v[k + 5]) - 1) < 1e-6);
    assert.ok(v[k + 6] > 0 && v[k + 6] <= 1.601);
    assert.ok(v[k + 7] > 0 && v[k + 7] < .15);
    assert.ok(v[k + 8] >= 0 && v[k + 8] <= .851);
    assert.ok(v[k + 9] >= 0 && v[k + 9] <= 1);
  }
}
function avancer(a, n, vent, sol) {
  for (let i = 0; i < n; i++) assert.equal(a.pas(1 / 30, vent, sol), a.instances);
}
function moyenne(a, debut, fin, colonne) {
  let s = 0;
  for (let i = debut; i < fin; i++) s += a.instances[i * 12 + colonne];
  return s / (fin - debut);
}

test('registre autonome, taille et instances préallouées', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const creer = charger();
  const a = creer({ nombre: 100000 });
  assert.equal(a.nombre, 1500);
  avancer(a, 2, 8, solPlat);
  verifier(a, solPlat, 22, 9);
  assert.equal(creer({ nombre: -4 }).instances.length, 0);
  assert.equal(creer().nombre, 1200);
});

test('cotes, directions unitaires, opacité, recyclage et vent non fini', () => {
  for (const graine of [0, -17, 15, 0xffffffff, 'neige', '']) {
    const a = charger()({ graine, nombre: 160, rayon: 8, hauteur: 5, x: 30, z: -25 });
    const sol = (x, z) => -3 + congere(x - 30, z + 25);
    for (const vent of [0, { vx: 10, vz: 4 }, [-9, 3], () => ({ vx: NaN, vz: Infinity }), 1e9]) {
      avancer(a, 18, vent, sol);
      verifier(a, sol, 8, 5, 30, -25);
    }
    const avant = a.instances.slice();
    for (const dt of [0, -1, NaN, Infinity]) assert.equal(a.pas(dt, 10, sol), a.instances);
    assert.deepEqual(a.instances, avant);
  }
});

test('déterminisme, indépendance et graine diversifiée', () => {
  const o = Object.freeze({ graine: 'tempête', nombre: 180 });
  const a = charger()(o), b = charger()(o), c = charger()({ ...o, graine: 2 });
  avancer(a, 90, 8, congere); avancer(b, 90, 8, congere); avancer(c, 90, 8, congere);
  assert.deepEqual(a.instances, b.instances);
  assert.notDeepEqual(a.instances, c.instances);
  a.instances[0] = 123;
  assert.notEqual(a.instances[0], b.instances[0]);
});

test('calme, neige soufflée, chute oblique et retournement du vent', () => {
  const a = charger()({ nombre: 600 });
  avancer(a, 90, 0, solPlat);
  assert.ok(moyenne(a, 0, a.nombreSol, 8) < .001);
  assert.ok(moyenne(a, a.nombreSol, a.nombre, 4) < -.95);
  avancer(a, 90, { vx: 10, vz: 0 }, solPlat);
  assert.ok(moyenne(a, 0, a.nombreSol, 8) > .05);
  assert.ok(moyenne(a, a.nombreSol, a.nombre, 3) > .7);
  assert.ok(moyenne(a, a.nombreSol, a.nombre, 4) < -.08);
  avancer(a, 120, { vx: -10, vz: 0 }, solPlat);
  assert.ok(moyenne(a, a.nombreSol, a.nombre, 3) < -.7);
  avancer(a, 120, 0, solPlat);
  assert.ok(moyenne(a, 0, a.nombreSol, 8) < .001);
});

test('congère : soulèvement et circulation transversale localisés sous le vent', () => {
  const o = { nombre: 1500, rayon: 10, graine: 15 };
  const a = charger()(o);
  let aval = 0, amont = 0, na = 0, nb = 0, remous = 0;
  for (let t = 0; t < 180; t++) {
    a.pas(1 / 30, 10, congere);
    if (t < 40) continue;
    for (let k = 0; k < a.nombreSol * 12; k += 12) {
      const v = a.instances, x = v[k], z = v[k + 2];
      if (Math.abs(z + 2) > 2 || v[k + 8] < .03) continue;
      const h = v[k + 1] - congere(x, z);
      if (x > -1 && x < 3) { aval += h; na++; if (Math.abs(v[k + 5]) > .12) remous++; }
      if (x > -8 && x < -5) { amont += h; nb++; }
    }
  }
  assert.ok(na > 100 && nb > 100);
  assert.ok(aval / na > amont / nb + .06, 'neige soulevée sous le vent');
  assert.ok(remous > na * .08, 'composante transversale du sillage');
});
