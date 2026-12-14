import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/glass-shadow.js', import.meta.url), 'utf8');
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit,
    fetch: interdit, Image: interdit, BITUME: { poste: { temoin } } },
    { codeGeneration: { strings: false, wasm: false } });
  new vm.Script(source).runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['glass-shadow', 'temoin']);
  return contexte.BITUME.poste['glass-shadow'];
}
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
const valide = s => {
  for (const [k, v] of Object.entries(s)) {
    if (k === 'couleur') assert.ok(v.every(n => Number.isFinite(n) && n >= 0 && n <= 1));
    else assert.ok(Number.isFinite(v), k);
  }
};

test('enveloppe autonome, palette ambre mate, taille', () => {
  const { creer } = charger(), s = creer();
  valide(s);
  assert.ok(s.couleur[0] > s.couleur[1] && s.couleur[1] > s.couleur[2]);
  assert.ok(s.couleur[0] - s.couleur[2] < .02);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Date|Image|require)\b|Math\.random/);
});

test('projection opposée à la source, invariante à son échelle', () => {
  const { creer, echantillon } = charger();
  const o = { x: 100, y: 80, largeur: 100, hauteur: 50, rayon: 9, elevation: 20 };
  const a = creer({ ...o, lumiereX: 1, lumiereY: -2, lumiereZ: 2 });
  const b = creer({ ...o, lumiereX: -1, lumiereY: 2, lumiereZ: 2 });
  proche(a.decalageX, -10); proche(a.decalageY, 20);
  proche(a.decalageX, -b.decalageX); proche(a.decalageY, -b.decalageY);
  const c = creer({ ...o, lumiereX: 10, lumiereY: -20, lumiereZ: 20 });
  assert.deepEqual(a, c);
  assert.ok(echantillon(a, 100, 120) > echantillon(b, 100, 120));
});

test('hauteur, cotes, pénombre, contact et bords arrondis', () => {
  const { creer, echantillon } = charger();
  const o = { x: 0, y: 0, largeur: 100, hauteur: 60, rayon: 12, lumiereX: 0, lumiereY: 0 };
  const bas = creer({ ...o, elevation: 0 }), haut = creer({ ...o, elevation: 40 });
  proche(bas.demiL, 50); proche(bas.demiH, 30); proche(bas.rayon, 12);
  proche(bas.decalageX, 0); proche(bas.decalageY, 0);
  assert.ok(haut.flou > bas.flou && haut.flouAmbiant > bas.flouAmbiant);
  assert.ok(haut.alphaContact < bas.alphaContact);
  assert.ok(echantillon(bas, 0, 0) > echantillon(haut, 0, 0));
  assert.ok(echantillon(haut, 0, 42) > echantillon(bas, 0, 42));
  assert.ok(echantillon(bas, 49, 29) < echantillon(bas, 49, 0));
  assert.equal(echantillon(haut, 50 + haut.marge + 1, 0), 0);
  assert.equal(echantillon(creer({ largeur: 0 }), 0, 0), 0);
  assert.equal(echantillon(creer({ force: 0 }), 0, 0), 0);
});

test('NaN, infinis, lumière rasante et alpha borné', () => {
  const { creer, echantillon } = charger();
  for (const v of [NaN, Infinity, -Infinity, -1e308, 1e308, 0, null, undefined]) {
    const s = creer({ x: v, y: v, largeur: v, hauteur: v, rayon: v, elevation: v,
      lumiereX: v, lumiereY: v, lumiereZ: v, force: v });
    valide(s);
    assert.ok(Math.hypot(s.decalageX, s.decalageY) <= 1280 + 1e-9);
    assert.ok(s.rayon >= 0 && s.rayon <= Math.min(s.demiL, s.demiH));
    for (let x = -100; x <= 100; x += 10) for (let y = -100; y <= 100; y += 10) {
      const a = echantillon(s, x, y); assert.ok(Number.isFinite(a) && a >= 0 && a <= 1);
    }
    assert.equal(echantillon(s, NaN, 0), 0);
  }
});

test('déterminisme inter-VM, options intactes et réemploi du tampon', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ x: 24, y: 35, largeur: 250, hauteur: 74, rayon: 13,
    elevation: 20, lumiereX: .5, lumiereY: -.8, lumiereZ: 1, force: .8 });
  const s = a.creer(options), attendu = JSON.stringify(s), rgb = s.couleur;
  assert.equal(JSON.stringify(b.creer(options)), attendu);
  const keys = Object.keys(s);
  for (let i = 0; i < 200; i++) {
    assert.equal(a.calculer(s, 1, 2, 300, 80, 14, i, 1, 2, 3, 1), s);
    assert.equal(s.couleur, rgb);
    assert.ok(Number.isFinite(a.echantillon(s, i, i)));
  }
  assert.equal(a.calculer(s, 24, 35, 250, 74, 13, 20, .5, -.8, 1, .8), s);
  assert.deepEqual(Object.keys(s), keys);
  assert.equal(JSON.stringify(s), attendu);
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    assert.equal(JSON.stringify(a.creer({ ...options, saison })), attendu);
  }
});
