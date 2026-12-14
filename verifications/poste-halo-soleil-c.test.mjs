import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halo-soleil-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/halo-soleil-c.js' });
const PI = Math.PI;
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['halo-soleil-c', 'temoin']);
  return contexte.BITUME.poste['halo-soleil-c'];
}
const rgb = v => {
  assert.equal(v.length, 3);
  for (const x of v) assert.ok(Number.isFinite(x) && x >= 0 && x <= 1, 'RGB linéaire borné');
  return Array.from(v);
};

test('halo : contrat autonome et taille', () => {
  const p = charger();
  assert.deepEqual(Object.keys(p).sort(), ['profil', 'scintille']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source, /Math\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require)\b/);
});

test('halo : RGB fini, symétrie radiale, absence de rebond et zéro lointain', () => {
  const { profil } = charger();
  for (let j = 0; j <= 100; j++) {
    const h = (j / 100 - .5) * PI;
    let precedent = rgb(profil(0, h));
    for (let i = 1; i <= 1800; i++) {
      const a = i * .0005;
      const c = rgb(profil(a, h));
      assert.deepEqual(c, rgb(profil(-a, h)));
      for (let k = 0; k < 3; k++) assert.ok(c[k] <= precedent[k] + 1e-12);
      assert.ok(c[0] >= c[1] && c[1] >= c[2]);
      precedent = c;
    }
    assert.deepEqual(rgb(profil(PI, h)), [0, 0, 0]);
  }
  for (const a of [NaN, Infinity, -Infinity, undefined, null, '0', 1e300]) {
    assert.deepEqual(rgb(profil(a, .1)), [0, 0, 0]);
  }
  for (const h of [NaN, Infinity, -Infinity, undefined, null, '0', -1e300]) {
    assert.deepEqual(rgb(profil(0, h)), [0, 0, 0]);
  }
});

test('halo : coeur lumineux, couronne ambrée, voile atténué, soleil bas plus chaud', () => {
  const { profil } = charger();
  const centre = rgb(profil(0, .1));
  const couronne = rgb(profil(.045, .1));
  const loin = rgb(profil(.3, .1));
  assert.ok(centre[0] > .9 && centre[2] > .55);
  assert.ok(couronne[0] > .08 && couronne[0] < .3);
  assert.ok(couronne[2] < couronne[0] * .4);
  assert.ok(loin[0] < couronne[0] * .1);
  assert.ok(couronne[2] / couronne[0] < profil(.045, 1)[2] / profil(.045, 1)[0]);
  assert.deepEqual(rgb(profil(0, -.1)), [0, 0, 0]);
  assert.ok(profil(0, 0)[0] > 0);
});

test('halo : continuité angulaire et au passage de l’horizon', () => {
  const { profil } = charger();
  for (const h of [-.055, -.02, 0, .02, .10, .47, 1]) {
    for (const a of [0, .004, .012, .04, .1, .2, .55, .9]) {
      const c = profil(a, h), ca = profil(a + 1e-6, h), ch = profil(a, h + 1e-6);
      for (let k = 0; k < 3; k++) {
        assert.ok(Math.abs(c[k] - ca[k]) < .00015);
        assert.ok(Math.abs(c[k] - ch[k]) < .00015);
      }
    }
  }
});

test('halo : scintillement lent, borné, périodique sans couture et non constant', () => {
  const { scintille } = charger();
  let min = Infinity, max = -Infinity;
  for (let i = -50000; i <= 50000; i++) {
    const t = i * .1, v = scintille(t);
    assert.ok(Number.isFinite(v) && v >= .88 - 1e-12 && v <= 1 + 1e-12);
    assert.ok(Math.abs(scintille(t + .01) - v) < .0002);
    assert.ok(Math.abs(scintille(t + 4096) - v) < 1e-11);
    min = Math.min(min, v); max = Math.max(max, v);
  }
  assert.ok(max - min > .08);
  for (const t of [NaN, Infinity, -Infinity, undefined, '12', null]) assert.equal(scintille(t), scintille(0));
  assert.ok(Number.isFinite(scintille(Number.MAX_VALUE)));
});

test('halo : déterminisme inter-VM, valeurs indépendantes et tampon sans allocation', () => {
  const a = charger(), b = charger();
  const tampon = new Float64Array(3);
  const premier = a.profil(.03, .14);
  const copie = rgb(premier);
  for (let i = 0; i < 2048; i++) {
    const angle = i * .0003, h = .07 + i * .0001;
    assert.equal(a.profil(angle, h, tampon), tampon);
    assert.deepEqual(rgb(tampon), rgb(b.profil(angle, h)));
    assert.equal(a.scintille(i / 60), b.scintille(i / 60));
  }
  assert.deepEqual(rgb(premier), copie);
  premier[0] = 123;
  assert.deepEqual(rgb(a.profil(.03, .14)), copie);
  assert.notEqual(a.profil(.03, .14), a.profil(.03, .14));
});
