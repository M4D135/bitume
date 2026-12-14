import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/lueur-respiration.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/lueur-respiration.js' });
const proche = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, a + ' ≠ ' + b);

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require') },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['lueur-respiration', 'temoin']);
  return contexte.BITUME.poste['lueur-respiration'].creer;
}

test('lueur : registre autonome, taille et interdictions', () => {
  assert.equal(typeof charger(), 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|Math\s*\.\s*random/);
});

test('lueur : sinusoïde exacte, période et amplitude bornées', () => {
  const creer = charger();
  for (const periode of [2, 3.7, 4, 6]) for (const amplitude of [0, .25, .6, 1]) {
    const e = creer({ periode, amplitude });
    proche(e.intensite(0), 1);
    proche(e.intensite(periode / 4), 1 - amplitude / 2);
    proche(e.intensite(periode / 2), 1 - amplitude);
    for (let i = -240; i <= 240; i++) {
      const t = i * periode / 240, v = e.intensite(t);
      assert.ok(Number.isFinite(v) && v >= 1 - amplitude && v <= 1);
      proche(v, 1 - amplitude * (.5 - .5 * Math.cos(2 * Math.PI * t / periode)));
      proche(v, e.intensite(t + periode));
    }
    const dt = 1e-5;
    assert.ok(Math.abs(e.intensite(dt) - e.intensite(-dt)) < 1e-10);
  }
  assert.equal(creer({ periode: -10, amplitude: -3 }).periode, 2);
  assert.equal(creer({ periode: 99, amplitude: 5 }).periode, 6);
  assert.equal(creer({ amplitude: -3 }).amplitude, 0);
  assert.equal(creer({ amplitude: 5 }).amplitude, 1);
});

test('lueur : décalage indépendant des instances, temps négatifs et déterminisme', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ periode: 3.25, amplitude: .8, phase: -.25 });
  const a = creer(o), b = creer({ ...o, phase: 0 }), c = autre(o);
  assert.equal(a.phase, .75);
  for (let i = -100; i < 100; i++) {
    const t = i * .093;
    proche(a.intensite(t), b.intensite(t - o.periode / 4));
    const v = a.evaluer(t, .001, 1);
    b.evaluer(t + 100, .003, 2);
    assert.equal(a.evaluer(t, .001, 1), v);
    assert.equal(c.evaluer(t, .001, 1), v);
  }
  proche(creer({ phase: 10.25 }).intensite(0), .875);
  assert.ok(Object.isFrozen(a) && Object.isFrozen(a.couleurBord) && Object.isFrozen(a.couleurHalo));
});

test('lueur : profils métriques, ambre linéaire et extinction', () => {
  const creer = charger(), e = creer({ amplitude: 1 });
  assert.equal(e.largeurBord, .00065);
  assert.equal(e.rayonHalo, .010);
  for (const profil of [e.profilBord, e.profilHalo]) {
    proche(profil(0), 1);
    let precedent = 1;
    for (let i = 0; i <= 120; i++) {
      const d = i * .00025, v = profil(d);
      assert.ok(v >= 0 && v <= precedent);
      assert.equal(v, profil(-d));
      precedent = v;
    }
    assert.ok(profil(.03) < 1e-5);
  }
  assert.ok(e.profilBord(.003) < .001 && e.profilHalo(.003) > .3);
  for (const couleur of [e.couleurBord, e.couleurHalo]) {
    assert.ok(couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(couleur[0] > couleur[1] && couleur[1] > couleur[2]);
  }
  for (const d of [0, .001, -.003, .01, .05]) for (const t of [0, 1, 2, 3, 4]) {
    for (let c = 0; c < 3; c++) {
      const v = e.evaluer(t, d, c);
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 2.7);
      proche(v, e.bord(t, d) * e.couleurBord[c] + e.halo(t, d) * e.couleurHalo[c]);
      if (t === 2) assert.equal(v, 0);
    }
  }
});

test('lueur : entrées non finies, types invalides, valeurs par défaut', () => {
  const creer = charger();
  const e = creer();
  for (const o of [undefined, null, false, 0, 'ambre', {}, { periode: NaN, amplitude: Infinity, phase: -Infinity }]) {
    const a = creer(o);
    assert.equal(a.periode, 4); assert.equal(a.amplitude, .25); assert.equal(a.phase, 0);
  }
  for (const t of [NaN, Infinity, -Infinity, null, {}, '1']) {
    assert.equal(e.intensite(t), e.intensite(0));
    for (const c of [0, 1, 2]) assert.equal(e.evaluer(t, 0, c), e.evaluer(0, 0, c));
  }
  for (const d of [NaN, Infinity, -Infinity, null, {}, '0', Number.MAX_VALUE]) {
    assert.equal(e.bord(0, d), 0); assert.equal(e.halo(0, d), 0);
    assert.equal(e.evaluer(0, d), 0);
  }
  for (const c of [-1, 3, NaN, '0', null]) assert.equal(e.evaluer(0, 0, c), 0);
  assert.ok(Number.isFinite(e.intensite(Number.MAX_VALUE)));
});

test('lueur : chemin par image scalaire, sans nouvelle allocation explicite', () => {
  const e = charger()();
  for (const nom of ['intensite', 'profilBord', 'profilHalo', 'bord', 'halo', 'evaluer']) {
    assert.doesNotMatch(e[nom].toString().replace(/\/\/[^\r\n]*/g, ''), /\bnew\b|=>|\breturn\s*[\[{]|\.(?:map|slice|filter|concat)\s*\(/);
  }
  let somme = 0;
  for (let i = 0; i < 100000; i++) somme += e.evaluer(i / 60, .002, i % 3);
  assert.ok(Number.isFinite(somme) && somme > 0);
});
