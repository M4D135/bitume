import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/brume-sousbois-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/brume-sousbois-b.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), performance: Object.freeze({ now: interdit('performance.now') }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 2000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['brume-sousbois-b', 'temoin']);
  return contexte.BITUME.poste['brume-sousbois-b'];
}

test('module autonome, interface type E et taille', () => {
  const effet = charger();
  assert.deepEqual(Object.keys(effet).sort(), ['couleur', 'densite']);
  assert.equal(typeof effet.densite, 'function');
  assert.equal(typeof effet.couleur, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});

test('densité bornée, altitude basse, nappes non uniformes et sans symétrie', () => {
  const { densite } = charger();
  let bas = 0, haut = 0, min = 1, max = 0, ecart = 0, n = 0;
  for (let x = -24; x <= 24; x += 2) for (let z = -18; z <= 18; z += 2) {
    const v = densite(x, .35, z, 2);
    bas += v; haut += densite(x, 2, z, 2);
    min = Math.min(min, v); max = Math.max(max, v);
    ecart += Math.abs(v - densite(-x, .35, -z, 2)); n++;
    for (const y of [0, .1, .35, .7, 1, 1.5, 2, 3.199, 3.2, 8, -1]) {
      const d = densite(x, y, z, 2);
      assert.ok(Number.isFinite(d) && d >= 0 && d <= .3);
      if (y >= 3.2 || y < 0) assert.equal(d, 0);
    }
  }
  assert.ok(min < .02 && max > .13 && max - min > .12);
  assert.ok(bas / n > .035 && haut < bas * .03);
  assert.ok(ecart / n > .015);
});

test('continuité spatiale et mouvement lent mais visible', () => {
  const { densite } = charger();
  let court = 0, long = 0, n = 0;
  for (let x = -25; x < 25; x += 1.7) for (let z = -21; z < 21; z += 1.9) {
    for (const y of [.15, .55, 1.1, 1.9]) {
      const d = densite(x, y, z, 2);
      for (const e of [densite(x + .001, y, z, 2), densite(x, y + .001, z, 2), densite(x, y, z - .001, 2)]) {
        assert.ok(Math.abs(d - e) < .003);
      }
    }
    const d = densite(x, .35, z, 2);
    court += Math.abs(d - densite(x, .35, z, 2.1));
    long += Math.abs(d - densite(x, .35, z, 17)); n++;
  }
  assert.ok(court / n < .002);
  assert.ok(long / n > .012 && long > court * 10);
});

test('couleur linéaire : ombre, or, profondeur, table immuable et sans allocation', () => {
  const { couleur } = charger();
  for (const p of [0, .01, 1, 10, 25, 100, 1000, Infinity]) {
    for (const s of [0, .01, .5, .99, 1, [1, .1, 0], { x: 1, y: .2, z: 0 }]) {
      const c = couleur(p, s);
      assert.ok(Array.isArray(c) && c.length === 3 && Object.isFrozen(c));
      assert.ok(c.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert.equal(couleur(p, s), c);
      assert.ok(c[0] >= c[1] && c[1] >= c[2]);
    }
  }
  const ombre = couleur(10, 0), or = couleur(10, 1), loin = couleur(80, 1);
  assert.ok(or[0] > ombre[0] * 2 && or[0] > or[2] * 2);
  assert.ok(loin[2] / loin[0] > or[2] / or[0]);
  assert.throws(() => { or[0] = 0; }, TypeError);
  for (let p = 0; p < 120; p += .2) {
    const a = couleur(p, .63), b = couleur(p + .001, .631);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < .012);
  }
});

test('entrées hors domaine et valeurs extrêmes sans NaN', () => {
  const { densite, couleur } = charger();
  for (const v of [undefined, null, NaN, Infinity, -Infinity, '1', {}, []]) {
    assert.equal(densite(v, .3, 0, 0), 0);
    assert.equal(densite(0, v, 0, 0), 0);
    assert.equal(densite(0, .3, v, 0), 0);
    assert.equal(densite(0, .3, 0, v), densite(0, .3, 0, 0));
    assert.ok(couleur(v, v).every(Number.isFinite));
  }
  for (const v of [1e9, -1e9, Number.MAX_VALUE, -Number.MAX_VALUE]) {
    assert.ok(Number.isFinite(densite(v, .4, v, v)));
    assert.ok(couleur(v, [v, v, v]).every(Number.isFinite));
  }
});

test('déterminisme, appels intercalés, aucune modification des entrées', () => {
  const a = charger(), b = charger();
  const soleil = Object.freeze([1, .16, -.25]);
  const serie = e => {
    const r = [];
    for (let i = 0; i < 200; i++) {
      r.push(e.densite(i * .83 - 60, i % 17 * .13, i * .47 - 30, i * .37));
      r.push(e.couleur(i * .5, soleil));
    }
    return empreinte(r);
  };
  const h = serie(a);
  a.densite(900, 0, -31, -95); a.couleur(2, 0);
  assert.equal(serie(a), h);
  assert.equal(serie(b), h);
  assert.deepEqual(soleil, [1, .16, -.25]);
});
