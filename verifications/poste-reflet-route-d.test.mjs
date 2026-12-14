import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/reflet-route-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/reflet-route-d.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit,
    fetch: interdit, require: interdit, Image: interdit,
    BITUME: { poste: { temoin }, temoin } }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['reflet-route-d', 'temoin']);
  return contexte.BITUME.poste['reflet-route-d'];
}
const borne = v => assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'coefficient borné : ' + v);

test('reflet route D : contrat autonome, budget et calcul scalaire', () => {
  const p = charger();
  assert.deepEqual(Object.keys(p).sort(), ['film', 'rugosite']);
  for (const f of Object.values(p)) { assert.equal(typeof f, 'function'); assert.equal(f.length, 3); }
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:new|Date|document|window|fetch|Image|require|import|export|WebSocket|XMLHttpRequest)\b|Math\s*\.\s*random/);
  assert.doesNotMatch(code, /\b(?:Array|Float32Array|Object|Map|Set)\b/);
});

test('reflet route D : bornes, entrées invalides, sec et saturation', () => {
  const { film, rugosite } = charger();
  const coord = [0, -0.02, -10.37, 10.37, 1e6, -1e6, 1e308, -1e308, NaN, Infinity, -Infinity, undefined, null, '1'];
  for (const x of coord) for (const z of coord) {
    assert.equal(film(x,z,0), 0);
    const sec = rugosite(x,z,0);
    assert.ok(sec >= .70 && sec <= .89);
    for (const m of [-1, 0, .1, .3, .5, .8, 1, 2, NaN, Infinity, undefined, null, '1']) {
      borne(film(x,z,m)); borne(rugosite(x,z,m));
    }
    assert.equal(film(x,z,2), film(x,z,1));
    assert.equal(rugosite(x,z,2), rugosite(x,z,1));
    assert.equal(film(x,z,NaN), 0);
    assert.equal(rugosite(x,z,NaN), sec);
  }
});

test('reflet route D : mouillage progressif, rugosité décroissante et continuité', () => {
  const { film, rugosite } = charger();
  for (let i=0;i<64;i++) for (let j=0;j<24;j++) {
    const x=i*.413-12.31, z=j*.317-3.63;
    let fp=0, rp=rugosite(x,z,0);
    for (let k=1;k<=20;k++) {
      const m=k/20, f=film(x,z,m), r=rugosite(x,z,m);
      assert.ok(f>=fp-1e-12 && r<=rp+1e-12); fp=f; rp=r;
    }
    for (const fn of [film,rugosite]) {
      const v=fn(x,z,.81);
      assert.ok(Math.abs(fn(x+1e-5,z,.81)-v)<.003);
      assert.ok(Math.abs(fn(x,z-1e-5,.81)-v)<.003);
      assert.ok(Math.abs(fn(x,z,.81001)-v)<.003);
    }
  }
});

test('reflet route D : plages mates persistantes, cuvettes et traînées en mètres', () => {
  const { film, rugosite } = charger();
  let secs=0, mouilles=0, n=0, dx=0, dz=0, mi=0, plein=0;
  for (let i=0;i<100;i++) for (let j=0;j<70;j++) {
    const x=i*.49-24.1, z=j*.213-7.5, f=film(x,z,1), r=rugosite(x,z,1);
    n++; secs+=f<.12 && r>.58; mouilles+=f>.8 && r<.27;
    dx+=(film(x+.5,z,1)-f)**2; dz+=(film(x,z+.5,1)-f)**2;
    mi+=film(x,z,.5); plein+=f;
  }
  assert.ok(secs/n>.04 && secs/n<.4, 'plaques encore mates à saturation');
  assert.ok(mouilles/n>.10, 'reflets lisses localisés');
  assert.ok(dx<.72*dz, 'variation plus lente en x qu’en z');
  assert.ok(mi/n>.05 && mi<.75*plein, 'gradation à mi-mouillage');
});

test('reflet route D : déterminisme exact, ordre des appels et VM indépendante', () => {
  const a=charger(), b=charger();
  for (let i=0;i<500;i++) {
    const x=(i%29)*.129-1.6, z=(i%37)*.379-7.2, m=(i%13)/12;
    for (const nom of ['film','rugosite']) {
      const v=a[nom](x,z,m);
      a.film(z,x,1-m); a.rugosite(x+1000,z-1000,.4);
      assert.equal(a[nom](x,z,m),v);
      assert.equal(b[nom](x,z,m),v);
    }
  }
});
