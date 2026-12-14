import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/poussiere-vent.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/poussiere-vent.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, Image: interdit, setTimeout: interdit, Float32Array, Float64Array },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return contexte.BITUME.poste['poussiere-vent'].creer;
}
const vent = Object.freeze({ vx: 10, vz: 4, force: .9 });
const sol = (x, z) => .04 * x + .08 * Math.sin(z);
function verifier(p, terrain = sol) {
  assert.ok(p.instances instanceof Float32Array);
  assert.equal(p.stride, 12);
  assert.equal(p.instances.length, p.nombre * p.stride);
  assert.ok(p.nombre <= 1200);
  const a = p.instances;
  for (let j = 0; j < a.length; j += p.stride) {
    for (let k = 0; k < p.stride; k++) assert.ok(Number.isFinite(a[j + k]));
    assert.ok(a[j + 3] > 0 && a[j + 3] < 6);
    assert.ok(a[j + 4] > 0 && a[j + 4] <= .37);
    assert.ok(a[j + 5] > 0 && a[j + 5] <= 2);
    assert.ok(a[j + 1] - a[j + 4] / 2 >= terrain(a[j], a[j + 2]) - 1e-5);
    assert.ok(a[j + 1] - terrain(a[j], a[j + 2]) < .4);
    for (let k = 7; k <= 10; k++) assert.ok(a[j + k] >= 0 && a[j + k] <= 1);
    assert.ok(a[j + 7] <= .35);
    assert.ok(a[j + 11] === 0 || a[j + 11] === 1);
  }
}
function intensite(p) {
  let somme = 0;
  for (let i = 7; i < p.instances.length; i += p.stride) somme += p.instances[i];
  return somme;
}
test('poussière : module autonome, budget et buffer réutilisé', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Image|Date|require|Math\.random)\b/);
  for (const nombre of [0, 1, 960, 1200, 99999, NaN, -4]) {
    const p = creer({ nombre });
    const a = p.instances;
    for (let i = 0; i < 8; i++) assert.equal(p.pas(.05, vent, sol), a);
    verifier(p);
  }
});
test('poussière : graines, VM indépendantes, mêmes pas, saisons neutres', () => {
  const creer = charger(), autre = charger();
  for (const graine of [0, -17, 14, 0xffffffff, 'sierra', '', NaN]) {
    const a = creer({ graine, saison: 'ete' }), b = autre({ graine, saison: 'hiver' });
    for (let i = 0; i < 60; i++) { a.pas(.05, vent, sol); b.pas(.05, vent, sol); }
    assert.deepEqual(a.instances, b.instances);
    verifier(a);
  }
  assert.notDeepEqual(creer({ graine: 1 }).instances, creer({ graine: 2 }).instances);
});
test('poussière : calme, sécheresse, rafales et advection', () => {
  const creer = charger(), p = creer({ graine: 8 }), humide = creer({ secheresse: 0 });
  p.pas(1, { force: 1, vx: 0, vz: 0 }, sol);
  assert.equal(intensite(p), 0);
  for (let i = 0; i < 120; i++) { p.pas(1/60, vent, sol); humide.pas(1/60, vent, sol); }
  assert.ok(intensite(p) > 5);
  assert.equal(intensite(humide), 0);
  const avant = p.instances.slice();
  p.pas(.02, vent, sol);
  assert.notDeepEqual(avant, p.instances);
  const fort = intensite(p);
  for (let i = 0; i < 120; i++) p.pas(.05, 0, sol);
  assert.ok(intensite(p) < fort * .001);
});
test('poussière : terrain, entrées non finies et vents extrêmes', () => {
  const p = charger()({ nombre: 1200, rayon: NaN, graine: 'vent' });
  for (const v of [NaN, Infinity, null, {}, { vx: 1e308, vz: -1e308 }, { direction: Infinity, force: 1 }, () => ({ vx: -14, vz: 6 })]) {
    p.pas(NaN, v, () => NaN); verifier(p, () => 0);
    p.pas(.5, v, sol); verifier(p);
  }
});
test('poussière : disparition progressive avant recyclage', () => {
  const p = charger()({ graine: 14, rayon: 12, nombre: 240 });
  let sauts = 0;
  for (let f = 0; f < 350; f++) {
    const avant = p.instances.slice(); p.pas(1/60, 16, sol);
    for (let i = 0; i < avant.length; i += p.stride) {
      if (Math.abs(p.instances[i] - avant[i]) > 12) {
        sauts++;
        assert.ok(Math.max(avant[i+7], p.instances[i+7]) < .01);
      }
    }
  }
  assert.ok(sauts > 0);
});
test('poussière : pas subdivisés équivalents à vent constant', () => {
  const creer = charger(), a = creer(), b = creer();
  for (let i = 0; i < 4; i++) a.pas(.5, vent, sol);
  for (let i = 0; i < 120; i++) b.pas(1/60, vent, sol);
  for (let i = 0; i < a.instances.length; i++) assert.ok(Math.abs(a.instances[i] - b.instances[i]) < 1e-4);
});
