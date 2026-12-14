import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/haptic-visual.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/haptic-visual.js' });

function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, effet: contexte.BITUME.poste['haptic-visual'] };
}

const proche = (a, b, marge = 1e-10) => assert.ok(Math.abs(a - b) <= marge, `${a} ≠ ${b}`);

test('haptic-visual : registre autonome, sans dépendance et sous 14 Ko', () => {
  const { contexte, effet } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['haptic-visual', 'temoin']);
  assert.equal(typeof effet.creer, 'function');
  assert.equal(typeof effet.decalage, 'function');
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random\b/);
});

test('haptic-visual : 80 ms, six crêtes alternées à ±2 px, trois périodes', () => {
  const { effet } = charger();
  const v = effet.creer();
  assert.equal(v.dureeMs, 80);
  assert.equal(v.amplitudePx, 2);
  assert.equal(v.oscillations, 3);
  for (let i = 0; i < 6; i++) {
    proche(v.decalage((i + .5) * 80 / 6), i % 2 ? -2 : 2);
    proche(v.decalage(i * 80 / 6), 0);
    for (let j = 1; j < 20; j++) {
      assert.equal(Math.sign(v.decalage((i + j / 20) * 80 / 6)), i % 2 ? -1 : 1);
    }
  }
  assert.equal(v.decalage(80), 0);
  for (let i = 0; i <= 8000; i++) {
    const x = v.decalage(i / 100);
    assert.ok(Number.isFinite(x) && Math.abs(x) <= 2 + 1e-12);
    proche(x, -v.decalage(80 - i / 100));
  }
});

test('haptic-visual : repos exact, départ et retour sans saut ni vitesse résiduelle', () => {
  const { effet } = charger();
  const v = effet.creer();
  for (const t of [-1e9, -1, -0, 0, 80, 81, 1e9, undefined, null, NaN, Infinity, -Infinity, '10', {}]) {
    assert.equal(v.decalage(t), 0);
    assert.equal(effet.decalage(t), 0);
  }
  const dt = .001;
  assert.ok(Math.abs(v.decalage(dt) / dt) < 1e-5);
  assert.ok(Math.abs(v.decalage(80 - dt) / dt) < 1e-5);
  for (const t of [80 / 12, 80 - 80 / 12]) {
    const avant = (v.decalage(t) - v.decalage(t - dt)) / dt;
    const apres = (v.decalage(t + dt) - v.decalage(t)) / dt;
    assert.ok(Math.abs(avant - apres) < .001);
  }
});

test('haptic-visual : force bornée, zéro désactivé et défaut déterministe', () => {
  const { effet } = charger();
  const crete = 80 / 12;
  for (const [force, attendu] of [[-2, 0], [0, 0], [.25, .5], [1, 2], [2, 2], [NaN, 2], [Infinity, 2], [null, 2], ['1', 2], [undefined, 2]]) {
    const options = Object.freeze({ force });
    const v = effet.creer(options);
    assert.equal(v.amplitudePx, attendu);
    proche(v.decalage(crete), attendu);
    proche(effet.decalage(crete, force), attendu);
  }
  for (const options of [undefined, null, false, 0, {}, 'effet']) {
    proche(effet.creer(options).decalage(crete), 2);
  }
});

test('haptic-visual : appels purs, ordre arbitraire, cadence variable, aucune allocation de résultat', () => {
  const a = charger().effet;
  const b = charger().effet;
  const options = { force: .75 };
  const v = a.creer(options);
  const w = b.creer(options);
  assert.ok(Object.isFrozen(v));
  options.force = 0;
  const temps = [0, 16.6667, 33.3333, 50, 66.6667, 80, 9.1, 77.3, 9.1, 1, 90];
  for (const t of temps) {
    const valeur = v.decalage(t);
    assert.equal(typeof valeur, 'number');
    assert.equal(valeur, w.decalage(t));
    assert.equal(valeur, a.decalage(t, .75));
    a.creer({ force: 0 }).decalage(t);
    assert.equal(v.decalage(t), valeur);
  }
  // Les deux chemins d'échantillonnage ne contiennent ni création d'objet,
  // ni tableau, ni fermeture, ni appel à un constructeur.
  const corps = source.slice(source.indexOf('function vibration('), source.indexOf('function creer('));
  assert.doesNotMatch(corps, /\bnew\b|=>|\[|\bObject\b|\bArray\b/);
});
