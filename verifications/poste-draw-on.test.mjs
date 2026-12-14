import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/draw-on.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/draw-on.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math),
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['draw-on', 'temoin']);
  return contexte.BITUME.poste['draw-on'];
}
const proche = (a, b, epsilon = 1e-12) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);

test('draw-on : enveloppe autonome, durée et budget source', () => {
  const e = charger();
  assert.equal(e.duree, 400);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|setTimeout|setInterval)\b/);
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
});

test('draw-on : longueur de dash, départ invisible, fin exacte à 400 ms', () => {
  const e = charger();
  for (const longueur of [.025, 6, 250, 1234.5]) {
    const a = e.creer({ longueur });
    assert.equal(a.longueur, longueur);
    assert.equal(a.duree, 400);
    assert.deepEqual(Array.from(a.dashArray), [longueur, longueur]);
    for (const t of [-100, 0]) {
      assert.equal(a.dashOffset(t), longueur);
      assert.equal(a.visible(t), false);
    }
    assert.equal(a.visible(1), true);
    for (const t of [400, 401, Infinity]) {
      assert.equal(a.dashOffset(t), 0);
      assert.equal(a.visible(t), true);
    }
    assert.ok(a.dashOffset(399.999999999) > 0, 'pas de fin prématurée par annulation numérique');
  }
});

test('draw-on : ease-out CSS exact sur la courbe paramétrique et non sur le temps linéaire', () => {
  const e = charger();
  // Point de Bézier de contrôle P0=(0,0), P1=(0,0), P2=(.58,1), P3=(1,1).
  for (let i = 0; i <= 1000; i++) {
    const s = i / 1000, r = 1 - s;
    const t = 400 * (3 * r * s * s * .58 + s ** 3);
    const y = 3 * r * s * s + s ** 3;
    proche(e.progression(t), y);
    proche(e.dashOffset(t, 1), 1 - y);
  }
  proche(e.progression(200), .6846431874274608);
  assert.ok(e.progression(100) > .25);
});

test('draw-on : monotonie, bornes, vitesse décroissante et continuité à 200 ms', () => {
  const e = charger(), a = e.creer({ longueur: 800 });
  let precedent = 800, vitesse = Infinity;
  for (let i = 1; i <= 4000; i++) {
    const d = a.dashOffset(i / 10), delta = precedent - d;
    assert.ok(Number.isFinite(d) && d >= 0 && d <= 800);
    assert.ok(delta >= 0);
    assert.ok(delta <= vitesse + 1e-9, 'la vitesse doit décroître');
    proche(d / 800, 1 - a.progression(i / 10));
    precedent = d; vitesse = delta;
  }
  assert.equal(precedent, 0);
  for (const t of [200 - 1e-9, 200 + 1e-9]) proche(e.progression(t), e.progression(200), 3e-12);
});

test('draw-on : options et temps hors domaine, sans NaN ni fantôme', () => {
  const e = charger();
  for (const longueur of [undefined, null, NaN, Infinity, -Infinity, -1, 0, '10', {}, Symbol('x')]) {
    const a = e.creer({ longueur });
    assert.equal(a.longueur, 0);
    for (const t of [0, 100, 400, NaN, Infinity]) {
      assert.equal(a.dashOffset(t), 0);
      assert.equal(a.visible(t), false);
    }
  }
  assert.equal(e.creer().longueur, 0);
  assert.equal(e.creer(null).longueur, 0);
  for (const t of [undefined, null, NaN, -Infinity, '200', {}, Symbol('t')]) {
    assert.equal(e.progression(t), 0);
    assert.equal(e.dashOffset(t, 12), 12);
  }
  for (const L of [Number.MIN_VALUE, Number.MAX_VALUE]) {
    for (const t of [0, Number.MIN_VALUE, 200, 399.999999999, 400]) {
      const d = e.dashOffset(t, L);
      assert.ok(Number.isFinite(d) && d >= 0 && d <= L);
    }
  }
});

test('draw-on : déterminisme intercalé et état préalloué immuable', () => {
  const e = charger(), f = charger();
  const options = Object.freeze({ longueur: 91.25 });
  const a = e.creer(options), b = f.creer(options);
  const dashes = a.dashArray;
  assert.ok(Object.isFrozen(a) && Object.isFrozen(dashes));
  assert.notEqual(dashes, b.dashArray);
  for (const t of [200, 1, 400, 0, 399.999, 75.5, 200]) {
    assert.equal(a.dashOffset(t), b.dashOffset(t));
    assert.equal(a.dashOffset(t), e.dashOffset(t, options.longueur));
    assert.equal(a.progression(t), f.progression(t));
    assert.equal(typeof a.visible(t), 'boolean');
    assert.equal(a.dashArray, dashes);
  }
  assert.deepEqual(options, { longueur: 91.25 });
});
