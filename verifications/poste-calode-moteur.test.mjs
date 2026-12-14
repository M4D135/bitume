import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/calode-moteur.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/calode-moteur.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit,
    fetch: interdit, Image: interdit, require: interdit, performance: { now: interdit },
    BITUME: { poste: { temoin }, temoin } }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['calode-moteur', 'temoin']);
  return contexte.BITUME.poste['calode-moteur'];
}
const grains = [0, 1, 46, -17, 0xffffffff, 'moteur', ''];
function echantillons(instance) {
  const a = new Float64Array(2), valeurs = [];
  for (let i = 0; i < 80; i++) {
    instance.evaluer(.04 * Math.sin(i), .02 + i * .003, .03 * Math.cos(i), i / 31, 95, 6000, a);
    valeurs.push(a[0], a[1]);
  }
  return valeurs;
}

test('calode : enveloppe autonome, API et plafond de taille', () => {
  const module = charger();
  assert.equal(typeof module.creer, 'function');
  assert.equal(typeof module.intensite, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Image|require|Date|importScripts|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random\b/);
  const instance = module.creer();
  assert.equal(instance.hauteur, .30);
  assert.equal(instance.rayon, .16);
  assert.equal(instance.amplitudeMax, .006);
  assert.ok(Object.isFrozen(instance));
});

test('calode : absence à froid, à l’extérieur et entrée invalide', () => {
  const m = charger().creer();
  const a = new Float32Array(2);
  const nul = (...p) => { a.fill(9); assert.equal(m.evaluer(...p, a), a); assert.deepEqual([...a], [0, 0]); };
  for (const temp of [-30, 0, 20, 40]) nul(0, .1, 0, 1, temp, 6000);
  for (const y of [-1, 0, .30, .3000001, 1]) nul(0, y, 0, 1, 95, 6000);
  for (const x of [-.16, .16, 1]) { nul(x, .1, 0, 1, 95, 6000); nul(0, .1, x, 1, 95, 6000); }
  nul(.12, .05, .12, 1, 95, 6000);
  for (let k = 0; k < 6; k++) for (const v of [NaN, Infinity, -Infinity, undefined, null, '1']) {
    const p = [0, .1, 0, 1, 95, 6000]; p[k] = v; nul(...p);
  }
});

test('calode : distorsion progressive, diminution au ralenti, chaleur saturée', () => {
  const m = charger().creer({ graine: 234 });
  const a = new Float64Array(2);
  function norme(temp, rpm) { m.evaluer(.01, .1, -.02, .33, temp, rpm, a); return Math.hypot(...a); }
  const chaud = norme(95, 6000);
  assert.ok(chaud > .0001);
  assert.ok(norme(45, 6000) < norme(70, 6000));
  assert.ok(norme(70, 6000) < chaud);
  assert.ok(norme(95, 950) < chaud * .22);
  assert.ok(norme(95, 950) > 0);
  assert.ok(norme(95, 3000) > norme(95, 950));
  assert.equal(norme(150, 10000), chaud);
  for (const v of [NaN, Infinity, null]) assert.equal(m.intensite(v, 6000), 0);
});

test('calode : cotes, amplitude, fin de colonne progressive, animation', () => {
  const a = new Float64Array(2);
  let max = 0;
  for (const graine of grains) {
    const m = charger().creer({ graine });
    for (let i = 0; i < 2400; i++) {
      const x = .18 * Math.sin(i * 2.17), y = .32 * (i % 43) / 42, z = .18 * Math.cos(i * 3.17);
      m.evaluer(x, y, z, i / 29, 95, 6000, a);
      const n = Math.hypot(...a);
      assert.ok(Number.isFinite(n) && n <= m.amplitudeMax);
      if (y >= .30 || Math.hypot(x, z) >= .16) assert.equal(n, 0);
      max = Math.max(max, n);
    }
    for (const y of [.00001, .29999]) {
      m.evaluer(0, y, 0, .1, 95, 6000, a);
      assert.ok(Math.hypot(...a) < 1e-8);
    }
    m.evaluer(0, .12, 0, .3, 95, 6000, a);
    const premier = [...a];
    m.evaluer(0, .12, 0, .4, 95, 6000, a);
    assert.notDeepEqual([...a], premier);
    m.evaluer(0, .12, 0, 60.3, 95, 6000, a);
    assert.ok(Math.hypot(a[0] - premier[0], a[1] - premier[1]) < 1e-12);
    m.evaluer(0, .12, 0, Number.MAX_VALUE, 95, 6000, a);
    assert.ok(a.every(Number.isFinite));
  }
  assert.ok(max > .001);
});

test('calode : graine, appels intercalés, saisons et repli déterministe', () => {
  const m = charger(), autre = charger();
  const variantes = new Set();
  for (const graine of grains) {
    const o = Object.freeze({ graine });
    const instance = m.creer(o), ref = echantillons(instance);
    variantes.add(JSON.stringify(ref));
    echantillons(m.creer({ graine: 999 }));
    assert.deepEqual(echantillons(instance), ref);
    assert.deepEqual(echantillons(autre.creer(o)), ref);
    for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
      assert.deepEqual(echantillons(m.creer({ graine, saison })), ref);
    }
  }
  assert.equal(variantes.size, grains.length);
  const defaut = echantillons(m.creer());
  for (const o of [null, {}, false, { graine: NaN }, { graine: Infinity }]) {
    assert.deepEqual(echantillons(m.creer(o)), defaut);
  }
});

test('calode : tampon réutilisé sans allocation explicite ni état temporel', () => {
  const m = charger().creer({ graine: 234 });
  const a = new Float32Array(2), b = new Float32Array(2);
  assert.doesNotMatch(String(m.evaluer), /\bnew\s|=>|\.map\(|\.slice\(|\.push\(|return\s*[\[{]/);
  for (let i = 0; i < 10000; i++) {
    assert.equal(m.evaluer(0, .12, 0, i * .01, 95, 6000, a), a);
    assert.ok(a.every(Number.isFinite));
  }
  m.evaluer(0, .12, 0, .1, 95, 6000, a);
  const attendu = [...a];
  m.evaluer(.04, .18, 0, 10, 95, 6000, b);
  assert.deepEqual([...a], attendu);
  m.evaluer(0, .12, 0, .1, 95, 6000, b);
  assert.deepEqual([...b], attendu);
});
