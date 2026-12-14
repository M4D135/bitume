import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/gouttes-vernis-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/gouttes-vernis-a.js' });
const cle = 'gouttes-vernis-a';
const cap = Math.PI * .82 * (3 + .82 * .82) / 6;
const champs = ['x', 'z', 'rayon', 'hauteur', 'allongement', 'angle', 'traine', 'vx', 'vz', 'volume', 'adherence', 'attente'];
const empreinte = e => createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const c = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), document: undefined,
    performance: Object.freeze({ now: interdit('performance.now') }),
    Float32Array, Int32Array }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(c, { timeout: 1000 });
  assert.equal(c.BITUME.temoin, temoin);
  assert.equal(c.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(), [cle, 'temoin']);
  return c.BITUME.poste[cle];
}
function verifier(e) {
  assert.ok(e.reste >= 0 && e.reste < 1 / 120 + 1e-9);
  for (const k of champs) {
    assert.ok(e[k] instanceof Float32Array, k);
    assert.equal(e[k].length, e.n);
    assert.ok(e[k].every(Number.isFinite), k);
  }
  for (let i = 0; i < e.n; i++) {
    const r = e.rayon[i];
    assert.ok(r >= 0 && r <= .007201);
    assert.ok(e.allongement[i] >= .999999 && e.allongement[i] <= 3.100001);
    assert.ok(e.traine[i] >= 0 && e.traine[i] <= .055001);
    assert.ok(Math.abs(e.angle[i]) <= 2 * Math.PI + 1e-6);
    assert.ok(Math.hypot(e.vx[i], e.vz[i]) <= .855);
    if (r) {
      assert.ok(e.x[i] >= -.5 && e.x[i] < .5 && e.z[i] >= -.5 && e.z[i] < .5);
      assert.ok(r >= .000719);
      assert.ok(Math.abs(e.hauteur[i] / r - .82) < 1e-6);
      assert.ok(Math.abs(e.volume[i] / (cap * r ** 3) - 1) < 1e-6);
      assert.equal(e.attente[i], 0);
    } else {
      for (const k of ['hauteur', 'volume', 'vx', 'vz', 'traine']) assert.equal(e[k][i], 0);
      assert.ok(e.attente[i] > 0);
    }
  }
}
function poser(e, i, x, z, r) {
  e.x[i] = x; e.z[i] = z; e.rayon[i] = r; e.hauteur[i] = .82 * r;
  e.volume[i] = cap * r ** 3; e.allongement[i] = 1; e.angle[i] = 0;
  e.vx[i] = e.vz[i] = e.traine[i] = e.attente[i] = 0; e.adherence[i] = 1;
}

test('enveloppe autonome, taille et interface du poste', () => {
  const api = charger();
  assert.deepEqual(Object.keys(api).sort(), ['avancer', 'creer']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
test('cotes, volume et champs finis à plusieurs vitesses et graines', () => {
  const api = charger();
  for (const graine of [0, -17, 46, 0xffffffff, 'vernis', '']) {
    const e = api.creer(180, graine);
    verifier(e);
    for (const v of [0, 12, 45, 120, -30]) {
      for (let i = 0; i < 30; i++) api.avancer(e, 1 / 60, v, .3);
      verifier(e);
    }
  }
});
test('croissance au repos, capillarité et écoulement dans le bon sens', () => {
  const api = charger(), e = api.creer(2, 1);
  poser(e, 0, 0, -.2, .001); poser(e, 1, 0, .2, .0035);
  const volume = e.volume[0];
  api.avancer(e, .25, 0, 0);
  assert.ok(e.volume[0] > volume); assert.equal(e.x[0], 0); assert.equal(e.x[1], 0);
  api.avancer(e, .25, 48, .2);
  assert.equal(e.x[0], 0, 'perle fine retenue'); assert.ok(e.x[1] < -.015);
  assert.ok(e.allongement[1] > 1.2 && e.traine[1] > .003);
  poser(e, 1, 0, .2, .004);
  api.avancer(e, .25, 0, -.8);
  assert.ok(e.x[1] > 0, 'gravité vers le nez en descente');
  verifier(e);
});
test('fusion entre deux cellules et conservation du volume hors apport pluvial', () => {
  const api = charger(), e = api.creer(2, 17);
  poser(e, 0, -.001, 0, .002); poser(e, 1, .001, 0, .003);
  const m = e.volume[0] + e.volume[1];
  api.avancer(e, 1 / 120, 0, 0);
  assert.equal(e.rayon[1], 0);
  assert.ok(e.volume[0] > m && e.volume[0] / m < 1.003);
  assert.ok(e.x[0] > 0 && e.x[0] < .001);
  assert.ok(e.rayon[0] > .003);
  verifier(e);
});
test('sortie du panneau, attente et réapparition sans création de tableau', () => {
  const api = charger(), e = api.creer(1, 2);
  poser(e, 0, -.499, 0, .004); e.vx[0] = -.7;
  const refs = Object.entries(e).filter(([, v]) => ArrayBuffer.isView(v));
  assert.equal(api.avancer(e, 1 / 60, 80, 0), e);
  assert.equal(e.rayon[0], 0); assert.ok(e.attente[0] > 0);
  for (let i = 0; i < 6; i++) api.avancer(e, .25, 0, 0);
  assert.ok(e.rayon[0] > 0);
  for (const [k, v] of refs) assert.equal(e[k], v);
  verifier(e);
});
test('déterminisme inter-VM, découpages temporels, graines et états indépendants', () => {
  const a = charger(), b = charger(), e = a.creer(150, 'pluie'), f = b.creer(150, 'pluie');
  assert.notEqual(empreinte(e), empreinte(a.creer(150, 'sec')));
  for (const k of champs) assert.notEqual(e[k], f[k]);
  for (let i = 0; i < 40; i++) {
    a.avancer(e, 1 / 30, 33, .22);
    for (let j = 0; j < 4; j++) b.avancer(f, 1 / 120, 33, .22);
  }
  assert.equal(empreinte(e), empreinte(f));
});
test('bornes d’entrée, dt invalide et capacité constante', () => {
  const api = charger();
  assert.equal(api.creer(1e9).n, 16384);
  assert.equal(api.creer(-1).n, 0);
  assert.equal(api.creer(4.9).n, 4);
  assert.equal(api.creer(NaN).n, 1400);
  const e = api.creer(30, NaN), f = api.creer(30);
  assert.equal(empreinte(e), empreinte(f));
  const h = empreinte(e);
  for (const dt of [0, -1, NaN, Infinity, undefined]) api.avancer(e, dt, 40, 1);
  assert.equal(empreinte(e), h);
  api.avancer(e, 99, NaN, Infinity); api.avancer(f, .25, 0, 0);
  assert.equal(empreinte(e), empreinte(f));
  verifier(e);
});
