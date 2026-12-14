import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/feuilles-vol.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/feuilles-vol.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  let allocations = 0;
  class F32 extends Float32Array { constructor(...a) { super(...a); allocations++; } }
  class F64 extends Float64Array { constructor(...a) { super(...a); allocations++; } }
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Float32Array: F32, Float64Array: F64, Date: interdit, fetch: interdit, Image: interdit,
    XMLHttpRequest: interdit, WebSocket: interdit, require: interdit, setTimeout: interdit },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['feuilles-vol', 'temoin']);
  return { creer: contexte.BITUME.poste['feuilles-vol'].creer, allocations: () => allocations };
}
const calme = Object.freeze({ vx: 0, vz: 0 });
const fort = Object.freeze({ vx: 11, vz: 3 });
const ventCalme = () => calme, ventFort = () => fort;
const solPlat = () => 0, relief = (x, z) => .4 * Math.sin(x * .2) + .15 * Math.cos(z * .3);
const oeil = Object.freeze([0, 1.6, 0]);
const empreinte = a => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
function avance(s, n, vent = ventCalme, sol = solPlat, camera = oeil) {
  for (let i = 0; i < n; i++) assert.equal(s.pas(1 / 60, vent, sol, camera), s.instances);
}
function verifier(s, sol, ex, ez) {
  const a = s.instances;
  assert.ok(a instanceof Float32Array);
  assert.equal(s.stride, 11);
  assert.equal(a.length, 11 * s.nombre);
  for (let i = 0; i < a.length; i += 11) {
    for (let j = 0; j < 11; j++) assert.ok(Number.isFinite(a[i + j]), 'valeur finie');
    const altitude = a[i + 1] - sol(a[i], a[i + 2]);
    assert.ok(altitude >= -1e-4 && altitude <= 7.3, 'hauteur relative au terrain');
    for (let j = 3; j < 6; j++) assert.ok(Math.abs(a[i + j]) <= Math.PI + 1e-6, 'angles bornés');
    assert.ok(a[i + 6] >= 0 && a[i + 6] <= .19 + 1e-6, 'limbe en mètres');
    for (let j = 7; j < 11; j++) assert.ok(a[i + j] >= 0 && a[i + j] <= 1, 'RGB et fondu');
    const d = Math.hypot(a[i] - ex, a[i + 2] - ez);
    assert.ok(d <= 43.1, 'recyclage borné');
    if (d >= 36.001) assert.equal(a[i + 10], 0, 'lisière invisible');
    if (a[i + 10] === 0) assert.equal(a[i + 6], 0, 'masquage géométrique');
    if (a[i + 10] > .01) assert.ok(a[i + 6] / a[i + 10] >= .05499, 'échelle physique');
  }
}

test('module autonome, taille et budget fixes, aucun nouveau tampon pendant pas', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  const c = charger();
  assert.equal(c.creer().nombre, 768);
  for (const [nombre, attendu] of [[-5, 0], [0, 0], [12.9, 12], [999999, 2048], [NaN, 768]]) {
    const s = c.creer({ nombre });
    const n = c.allocations();
    assert.equal(s.nombre, attendu);
    avance(s, 3, ventFort, relief);
    assert.equal(c.allocations(), n);
    verifier(s, relief, 0, 0);
  }
});

test('déterminisme, graines variées et instances indépendantes entre VM', () => {
  const c = charger(), d = charger();
  const signatures = new Set();
  for (const graine of [0, 1, -17, 0xffffffff, 'automne', '']) {
    const options = Object.freeze({ graine, nombre: 100 });
    const a = c.creer(options), b = d.creer(options);
    avance(a, 60, ventFort, relief); avance(b, 60, ventFort, relief);
    assert.equal(empreinte(a.instances), empreinte(b.instances));
    signatures.add(empreinte(a.instances));
    a.instances[0] = 12345;
    assert.notEqual(a.instances[0], b.instances[0]);
    avance(a, 1, ventFort, relief); avance(b, 1, ventFort, relief);
    assert.equal(empreinte(a.instances), empreinte(b.instances));
  }
  assert.equal(signatures.size, 6);
});

test('cotes, relief, entrée malformée et dt borné', () => {
  const { creer } = charger();
  const s = creer({ graine: NaN, nombre: 100 });
  s.pas(NaN, () => ({ vx: NaN, vz: Infinity }), () => NaN, { x: NaN, z: Infinity });
  verifier(s, solPlat, 0, 0);
  s.pas(Infinity, null, null, null);
  verifier(s, solPlat, 0, 0);
  avance(s, 100, ventFort, relief, { x: 120, y: 1.5, z: -30 });
  verifier(s, relief, 120, -30);
  const avant = empreinte(s.instances);
  s.pas(-1, ventFort, relief, { x: 120, z: -30 });
  assert.equal(empreinte(s.instances), avant);
});

test('chute, glisse et réenvol avec culbute après une rafale', () => {
  const s = charger().creer({ graine: 42, nombre: 400 });
  avance(s, 360);
  let poses = 0;
  for (let i = 0; i < s.instances.length; i += 11) if (s.instances[i + 1] < .035) poses++;
  assert.ok(poses > s.nombre * .95, 'au calme les feuilles se posent');
  const avant = s.instances.slice();
  avance(s, 35, () => ({ vx: 3.8, vz: 0 }));
  let glisses = 0;
  for (let i = 0; i < avant.length; i += 11) {
    if (s.instances[i + 1] < .08 && s.instances[i] - avant[i] > .04) glisses++;
  }
  assert.ok(glisses > 30, 'glissement avant le décollage');
  avance(s, 150, ventFort);
  let enVol = 0, culbutes = 0;
  for (let i = 0; i < avant.length; i += 11) {
    if (s.instances[i + 1] > .2 && s.instances[i + 10] > .1) {
      enVol++;
      if (Math.abs(s.instances[i + 3]) + Math.abs(s.instances[i + 5]) > .3) culbutes++;
    }
  }
  assert.ok(enVol > 30 && culbutes > 15, 'réenvol et rotations');
  avance(s, 420);
  assert.ok(s.instances.every((v, i) => i % 11 !== 1 || v < .06), 'retour au sol');
});

test('recyclage invisible autour d’une caméra mobile et téléportation', () => {
  const s = charger().creer({ graine: 2026, nombre: 220 });
  const camera = { x: 0, y: 1.6, z: 0 };
  let avant = s.instances.slice(), recyclages = 0;
  for (let f = 0; f < 240; f++) {
    camera.x += .55;
    s.pas(1 / 60, ventFort, solPlat, camera);
    verifier(s, solPlat, camera.x, 0);
    if (f > 0) for (let i = 0; i < avant.length; i += 11) {
      if (Math.hypot(s.instances[i] - avant[i], s.instances[i + 2] - avant[i + 2]) > 5) {
        recyclages++;
        assert.equal(avant[i + 10], 0, 'sortie masquée');
        assert.ok(s.instances[i + 10] < .002, 'entrée masquée');
      }
    }
    avant.set(s.instances);
  }
  assert.ok(recyclages > 100);
  camera.x += 1000;
  s.pas(1 / 60, ventFort, solPlat, camera);
  assert.ok(s.instances.every((v, i) => i % 11 !== 10 || v < .002));
  avance(s, 150, ventFort, solPlat, camera);
  assert.ok(s.instances.some((v, i) => i % 11 === 10 && v > .5));
});

test('feuilles mortes : saison sans effet sur la palette ni sur la dynamique', () => {
  const { creer } = charger();
  const signatures = ['printemps', 'ete', 'automne', 'hiver', undefined].map(saison => {
    const s = creer({ graine: 2, nombre: 80, saison });
    avance(s, 30, ventFort);
    return empreinte(s.instances);
  });
  assert.equal(new Set(signatures).size, 1);
});
