import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/brume-sousbois-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/brume-sousbois-a.js' });
function charger() {
  const interdit = nom => () => { throw new Error(nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('hasard') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit('horloge'),
    fetch: interdit('réseau'), BITUME: { poste: { temoin } } }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return contexte.BITUME.poste['brume-sousbois-a'];
}
const { densite, couleur } = charger();
const rgb = c => Array.from(c);

test('brume : registre, autonomie et budget de source', () => {
  assert.deepEqual(Object.keys(charger()).sort(), ['couleur', 'densite']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|require|import|Image|WebSocket)\b|Math\.random/);
});

test('brume : extinction finie, bornée, basse et spatialement non uniforme', () => {
  let basse = 0, haute = 0, minimum = Infinity, maximum = 0, n = 0;
  for (let x = -80; x <= 80; x += 2.7) for (let z = -60; z <= 60; z += 3.1) {
    for (const y of [-1, 0, .001, .2, .65, 1, 2, 3.7, 4, 8]) {
      const d = densite(x, y, z, 17);
      assert.ok(Number.isFinite(d) && d >= 0 && d <= .049);
      if (y <= 0 || y >= 4) assert.equal(d, 0);
      if (y === .65) { basse += d; minimum = Math.min(minimum, d); maximum = Math.max(maximum, d); n++; }
      if (y === 3.7) haute += d;
    }
  }
  assert.ok(basse / n > .006 && basse / n < .03);
  assert.ok(haute < basse * .035);
  assert.ok(maximum > 6 * minimum);
});

test('brume : advection lente et continuité sans saut aux frontières', () => {
  for (let i = 0; i < 500; i++) {
    const x = i * .73 - 100, y = .2 + (i % 19) * .17, z = 42 - i * .41, t = i * .3;
    const a = densite(x, y, z, t);
    assert.ok(Math.abs(a - densite(x + .13 * 13, y, z + .047 * 13, t + 13)) < 1e-12);
    for (const b of [densite(x + .001, y, z, t), densite(x, y + .001, z, t),
      densite(x, y, z + .001, t), densite(x, y, z, t + .001)]) {
      assert.ok(Math.abs(a - b) < .0003);
    }
  }
  assert.ok(densite(10, .7, 15, 0) !== densite(10, .7, 15, 100));
});

test('brume : or linéaire en profondeur, soleil bas et couleurs immuables', () => {
  const proche = couleur(0, .17), loin = couleur(65, .17);
  assert.ok(loin[0] > loin[1] && loin[1] > loin[2]);
  assert.ok(loin[0] > proche[0] && loin[1] > proche[1]);
  assert.ok(couleur(65, -.2)[0] < proche[0]);
  assert.deepEqual(rgb(couleur(65, [0, .17, Math.sqrt(1 - .17 ** 2)])), rgb(loin));
  assert.equal(couleur(65, .17), loin);
  assert.ok(Object.isFrozen(loin));
  assert.throws(() => { loin[0] = 9; }, TypeError);
  for (let h = -1; h <= 1; h += .03) for (let p = 0; p <= 200; p += .53) {
    const c = couleur(p, h);
    assert.ok(c.length === 3 && c.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    const suivante = couleur(p + .53, h);
    assert.ok(c.every((v, i) => Math.abs(v - suivante[i]) < .008));
  }
});

test('brume : déterminisme intercalé, NaN, infinis et extrêmes finis', () => {
  const autre = charger();
  for (let i = 0; i < 300; i++) {
    const p = [i * .71 - 18, (i % 32) / 8, i * -.29, i * 1.7];
    const d = densite(...p), c = couleur(i * .6, .11);
    densite(1000, 2, -500, 35); couleur(80, .9);
    assert.equal(densite(...p), d);
    assert.equal(autre.densite(...p), d);
    assert.deepEqual(rgb(autre.couleur(i * .6, .11)), rgb(c));
  }
  for (const v of [NaN, Infinity, -Infinity, undefined, null, '1']) {
    assert.equal(densite(v, .5, 0, 0), 0);
    assert.equal(densite(0, v, 0, 0), 0);
    assert.equal(densite(0, .5, v, 0), 0);
    assert.equal(densite(0, .5, 0, v), densite(0, .5, 0, 0));
    assert.ok(couleur(v, v).every(Number.isFinite));
  }
  assert.ok(Number.isFinite(densite(Number.MAX_VALUE, .5, -Number.MAX_VALUE, -Number.MAX_VALUE)));
  assert.ok(couleur(Number.MAX_VALUE, [Number.MAX_VALUE, Number.MAX_VALUE, 0]).every(Number.isFinite));
});
