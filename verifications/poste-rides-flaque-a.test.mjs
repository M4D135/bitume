import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rides-flaque-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/rides-flaque-a.js' });

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    document: undefined, window: undefined, require: interdit('require'),
    performance: Object.freeze({ now: interdit('performance.now') }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['rides-flaque-a', 'temoin']);
  const module = contexte.BITUME.poste['rides-flaque-a'];
  assert.deepEqual(Object.keys(module), ['normale']);
  return module.normale;
}

const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const pente = a => Math.hypot(a[0], a[2]) / a[1];

test('rides : module autonome, sortie fournie, taille et absence d’allocation explicite', () => {
  const normale = charger();
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(code, /\b(?:new|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|\bMath\s*\.\s*random\b/);
  for (const sortie of [[0, 0, 0, 77], new Float32Array([0, 0, 0, 77]), new Float64Array([0, 0, 0, 77])]) {
    assert.equal(normale(.13, -.42, .5, 1, sortie), sortie);
    assert.equal(sortie[3], 77);
    assert.ok(Math.abs(Math.hypot(sortie[0], sortie[1], sortie[2]) - 1) < 1e-6);
    assert.equal(normale(.13, -.42, .5, 0, sortie), sortie);
    assert.deepEqual(Array.from(sortie), [0, 1, 0, 77]);
  }
  assert.equal(normale(0, 0, 0, 1), undefined);
});

test('rides : cas secs, invalides, pluie saturée et coordonnées négatives', () => {
  const normale = charger(), a = new Float64Array(3), b = new Float64Array(3);
  for (const valeur of [NaN, Infinity, -Infinity, undefined, null, '1']) {
    for (let axe = 0; axe < 4; axe++) {
      const args = [.1, -.2, .4, 1];
      args[axe] = valeur;
      normale(...args, a);
      assert.deepEqual(Array.from(a), [0, 1, 0]);
    }
  }
  for (const pluie of [-1, 0]) {
    normale(-.1, -.2, -.3, pluie, a);
    assert.deepEqual(Array.from(a), [0, 1, 0]);
  }
  for (const x of [-12.345, 0, .123, 1234567.89, Number.MAX_VALUE]) {
    normale(x, -.123, -1.41, 1, a);
    normale(x, -.123, -1.41, 2, b);
    assert.deepEqual(a, b);
    assert.ok(a.every(Number.isFinite));
  }
});

test('rides : normales unitaires, amplitude faible, surface partiellement calme et réponse à la pluie', () => {
  const normale = charger(), o = new Float64Array(3);
  const bilan = pluie => {
    let somme = 0, actif = 0, pic = 0;
    for (let t = 0; t < 5; t++) for (let j = 0; j < 42; j++) for (let i = 0; i < 47; i++) {
      normale(-.49 + i * .023, -.44 + j * .021, -.21 + t * .137, pluie, o);
      assert.ok(o.every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...o) - 1) < 1e-12 && o[1] > 0);
      const p = pente(o);
      assert.ok(p <= .12 + 1e-12);
      somme += p * p;
      if (p > .003) actif++;
      pic = Math.max(pic, p);
    }
    return { somme, actif, pic };
  };
  const faible = bilan(.15), forte = bilan(1);
  assert.ok(faible.actif > 0 && forte.actif > faible.actif * 4);
  assert.ok(forte.somme > faible.somme * 4);
  assert.ok(forte.actif > 500 && forte.actif < 47 * 42 * 5 * .65);
  assert.ok(forte.pic > .025 && forte.pic < .12);
});

test('rides : continuité spatiale, naissance/mort, changement de pluie et coutures de la grille', () => {
  const normale = charger(), a = new Float64Array(3), b = new Float64Array(3);
  const e = 1e-6;
  let mouvements = 0;
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const x = i * .16, z = j * .16;
    for (let k = -10; k <= 10; k++) {
      const t = k * .073;
      normale(x - e, z + .037, t, .85, a);
      normale(x + e, z + .037, t, .85, b);
      assert.ok(ecart(a, b) < .00015, 'frontière X');
      normale(x + .041, z - e, t, .85, a);
      normale(x + .041, z + e, t, .85, b);
      assert.ok(ecart(a, b) < .00015, 'frontière Z');
      normale(x + .031, z + .017, t - e, .85, a);
      normale(x + .031, z + .017, t + e, .85, b);
      assert.ok(ecart(a, b) < .0001, 'continuité temporelle');
      normale(x + .031, z + .017, t, .45 - e, a);
      normale(x + .031, z + .017, t, .45 + e, b);
      assert.ok(ecart(a, b) < .0001, 'continuité de pluie');
      normale(x + .031, z + .017, t, 1, a);
      normale(x + .031, z + .017, t + .05, 1, b);
      if (ecart(a, b) > .001) mouvements++;
    }
  }
  assert.ok(mouvements > 300, 'la surface est animée et non statique');
  // Balayage fin dans le temps : traverse des centaines d’impacts complets.
  for (let j = 0; j < 9; j++) {
    const x = j * .111 - .44, z = .31 - j * .073;
    normale(x, z, 0, 1, a);
    for (let i = 1; i <= 2500; i++) {
      normale(x, z, i * .001, 1, b);
      assert.ok(ecart(a, b) < .015, 'pas de saut à la naissance ou à la disparition');
      a.set(b);
    }
  }
});

test('rides : déterminisme, ordre des appels et absence d’état partagé', () => {
  const premiere = charger(), seconde = charger();
  const a = new Float64Array(3), b = new Float64Array(3), c = new Float64Array(3);
  for (let i = 0; i < 500; i++) {
    const x = Math.sin(i * 2.4) * 31, z = Math.cos(i * 1.7) * 23;
    const t = i * .097 - 3, p = (i % 7) / 6;
    premiere(x, z, t, p, a);
    premiere(z, x, -t, 1, c);
    premiere(x, z, t, p, b);
    assert.deepEqual(a, b);
    seconde(x, z, t, p, c);
    assert.deepEqual(a, c);
    c.fill(99);
    assert.deepEqual(a, b);
  }
});
