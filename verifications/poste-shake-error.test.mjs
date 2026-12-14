import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/shake-error.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/shake-error.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['shake-error', 'temoin']);
  return contexte.BITUME.poste['shake-error'];
}

test('shake-error : registre autonome, budget et instance immuable', () => {
  const api = charger(), effet = api.creer();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(effet.duree, 300);
  assert.equal(effet.amplitude, 4);
  assert.equal(effet.cycles, 5);
  assert.equal(effet.periode, 60);
  assert.equal(effet, api.creer());
  assert.ok(Object.isFrozen(effet));
  assert.equal(effet.evaluer, effet.translationX);
  assert.equal(api.translationX, effet.translationX);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket|setTimeout|setInterval)\b|\bMath\s*\.\s*random/);
});

test('shake-error : cinq oscillations, crêtes exactes et amortissement', () => {
  const { translationX: f } = charger().creer();
  assert.equal(f(15), 4);
  assert.equal(f(45), -4);
  let precedente = Infinity;
  for (let cycle = 0; cycle < 5; cycle++) {
    const debut = cycle * 60;
    assert.equal(f(debut), 0);
    assert.equal(f(debut + 30), 0);
    assert.equal(f(debut + 60), 0);
    let crete = 0;
    for (let i = 1; i < 600; i++) {
      const x = f(debut + i / 10);
      assert.ok(Number.isFinite(x) && Math.abs(x) <= 4);
      if (i !== 300) assert.ok(i < 300 ? x > 0 : x < 0);
      crete = Math.max(crete, Math.abs(x));
    }
    assert.ok(crete < precedente);
    precedente = crete;
  }
  assert.ok(f(255) > .5 && f(285) < -.3);
  assert.ok(Math.abs(f(299.99)) < 1e-8, 'extinction sans saut');
});

test('shake-error : hors domaine, élément valide et absence de NaN', () => {
  const f = charger().translationX;
  for (const t of [undefined, null, NaN, Infinity, -Infinity, -1, 0, 300, 301, '15', {}, [], Symbol('t')]) {
    assert.equal(f(t), 0);
  }
  for (const invalide of [false, null, 0, 1, 'true', {}]) assert.equal(f(15, invalide), 0);
  assert.equal(f(15, true), 4);
});

test('shake-error : pur, déterministe, indépendant des appels et des saisons', () => {
  const a = charger(), b = charger();
  const f = a.creer().evaluer, g = b.creer().evaluer;
  const temps = Array.from({ length: 1201 }, (_, i) => i / 4);
  const reference = temps.map(t => f(t));
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    assert.equal(a.creer(Object.freeze({ saison, graine: 108 })), a.creer());
    assert.deepEqual(temps.map(t => g(t)), reference);
    for (let i = temps.length - 1; i >= 0; i--) {
      f(15, false);
      assert.equal(typeof f(temps[i]), 'number');
      assert.equal(f(temps[i]), reference[i]);
    }
  }
});
