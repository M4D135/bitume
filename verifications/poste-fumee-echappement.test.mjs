import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/fumee-echappement.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/fumee-echappement.js' });
const empreinte = s => {
  const h = createHash('sha256');
  for (const v of Object.values(s)) h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength));
  return h.digest('hex');
};
const somme = a => a.reduce((s, v) => s + v, 0);
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    require: interdit('require'), setTimeout: interdit('setTimeout') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['fumee-echappement', 'temoin']);
  return contexte.BITUME.poste['fumee-echappement'];
}
const graines = [0, 1, -17, 0xffffffff, 'fumée', '', 157];

test('fumée : module autonome, budget de code et de particules', () => {
  const f = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  for (const niveau of [0, 1]) {
    const e = f.creer({ niveau });
    assert.equal(e.duree, 3);
    assert.equal(e.parTuyau, niveau ? 24 : 64);
    assert.equal(e.nombre, e.parTuyau * 4);
    assert.ok(e.nombre * 2 <= (niveau ? 192 : 512));
    for (const [k, v] of Object.entries(e.sortie)) {
      assert.equal(Object.prototype.toString.call(v), '[object Float32Array]');
      assert.equal(v.length, e.nombre * (k === 'positions' || k === 'couleurs' ? 3 : 1));
    }
  }
});

test('fumée : finitude, amplitudes et cotes sur les quatre sorties et les deux LOD', () => {
  const f = charger();
  for (const niveau of [0, 1]) for (const graine of graines) {
    const e = f.creer({ graine, niveau });
    for (const t of [0, .07, .5, 2.98, 3, 6.17, 19.7]) for (const c of [0, .45, 1]) {
      const s = f.actualiser(e, t, c, .7);
      for (const v of Object.values(s)) assert.ok(v.every(Number.isFinite));
      assert.ok(s.ages.every(v => v >= 0 && v <= 3));
      assert.ok(s.opacites.every(v => v >= 0 && v <= .85));
      assert.ok(s.couleurs.every(v => v >= 0 && v <= 1));
      assert.ok(s.rayons.every(v => v > .03 && v < .45));
      for (let i = 0; i < e.nombre; i++) {
        const j = 3 * i, k = 3 * Math.floor(i / e.parTuyau), a = s.ages[i];
        assert.ok(s.positions[j] <= e.tuyaux[k] + 1e-5);
        assert.ok(s.positions[j] >= e.tuyaux[k] - 3.4);
        assert.ok(s.positions[j + 1] >= e.tuyaux[k + 1] - .15);
        assert.ok(s.positions[j + 1] <= e.tuyaux[k + 1] + 2.0);
        assert.ok(Math.abs(s.positions[j + 2] - e.tuyaux[k + 2]) < .5);
        if (a > 2.9) assert.ok(s.opacites[i] < .001);
        if (t === 0) assert.equal(s.opacites[i], 0);
      }
      if (t > 3) for (let k = 0; k < 4; k++) {
        assert.ok(somme(s.opacites.subarray(k * e.parTuyau, (k + 1) * e.parTuyau)) > 0);
      }
    }
  }
});

test('fumée : blanche à froid, bleutée à chaud et charge monotone', () => {
  const f = charger(), e = f.creer({ graine: 157 });
  const froid = f.actualiser(e, 8.2, 1, 0), blanc = froid.couleurs.slice();
  const chaud = f.actualiser(e, 8.2, 1, 1), bleu = chaud.couleurs;
  for (let i = 0; i < e.nombre * 3; i += 3) {
    assert.ok(blanc[i] > .7 && blanc[i + 2] - blanc[i] < .04);
    assert.ok(bleu[i + 2] - bleu[i] > .20 && bleu[i + 1] > bleu[i]);
  }
  const plein = somme(chaud.opacites), ralenti = somme(f.actualiser(e, 8.2, 0, 1).opacites);
  assert.ok(plein > 3 * ralenti && ralenti > 0);
});

test('fumée : extinction après arrêt, élévation et dérive du vent', () => {
  const f = charger(), e = f.creer({ graine: 157 });
  const s = f.actualiser(e, 5, 1, 1), p = s.positions.slice();
  assert.ok(somme(s.opacites) > 0);
  f.actualiser(e, 5, 1, 1, 0, 2);
  for (let i = 0; i < e.nombre; i++) assert.ok(s.positions[3 * i + 2] >= p[3 * i + 2] - 1e-6);
  f.actualiser(e, 5.5, 1, 1, 0, 0, undefined, 5);
  assert.ok(somme(s.opacites) > 0);
  for (let i = 0; i < e.nombre; i++) if (s.ages[i] < .4999) assert.equal(s.opacites[i], 0);
  f.actualiser(e, 8, 1, 1, 0, 0, undefined, 5);
  assert.equal(somme(s.opacites), 0);
});

test('fumée : déterminisme, tampons stables et destination indépendante', () => {
  const f = charger(), autre = charger();
  for (const graine of graines) {
    const e = f.creer({ graine }), e2 = autre.creer({ graine });
    const s = f.actualiser(e, 9.18, .8, .2, .4, -.2);
    const attendu = empreinte(s), refs = Object.values(s);
    assert.equal(empreinte(autre.actualiser(e2, 9.18, .8, .2, .4, -.2)), attendu);
    f.actualiser(e, 12, 0, 1);
    assert.equal(f.actualiser(e, 9.18, .8, .2, .4, -.2), s);
    assert.equal(empreinte(s), attendu);
    Object.values(s).forEach((v, i) => assert.equal(v, refs[i]));
    const dest = f.creer({ graine: 1 }).sortie;
    assert.equal(f.actualiser(e, 9.18, .8, .2, .4, -.2, dest), dest);
    assert.equal(empreinte(dest), attendu);
    dest.opacites.fill(0);
    assert.equal(empreinte(s), attendu);
    assert.notEqual(empreinte(f.actualiser(f.creer({ graine: 'autre' }), 9.18, .8, .2, .4, -.2)), attendu);
  }
  assert.doesNotMatch(f.actualiser.toString(), /\bnew\s|\bArray\s*\(|\.\s*(?:map|slice|filter|subarray|push)\s*\(/);
});

test('fumée : origines configurables, entrées anormales et masque sans couture', () => {
  const f = charger(), e = f.creer(), tuyaux = Array.from(e.tuyaux, v => v + .25);
  const a = f.actualiser(e, 5, 1, 1);
  const b = f.actualiser(f.creer({ tuyaux }), 5, 1, 1);
  assert.ok(a.positions.every((v, i) => Math.abs(b.positions[i] - v - .25) < 1e-5));
  const s = f.actualiser(f.creer({ graine: NaN, tuyaux: [Infinity, NaN, 1e300] }), NaN, Infinity, -Infinity, 1e300, -1e300);
  for (const v of Object.values(s)) assert.ok(v.every(Number.isFinite));
  assert.equal(f.densite(NaN, 0, 1), 0);
  assert.equal(f.densite(1, 0, 1), 0);
  assert.ok(f.densite(0, 0, 1) > .5);
  for (let x = -1; x <= 1; x += .04) for (let y = -1; y <= 1; y += .04) {
    const d = f.densite(x, y, .5);
    assert.ok(Number.isFinite(d) && d >= 0 && d <= 1);
  }
});
