import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pinch-zoom.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pinch-zoom.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, document: interdit, window: interdit, require: interdit,
    performance: Object.freeze({ now: interdit }) }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pinch-zoom', 'temoin']);
  return contexte.BITUME.poste['pinch-zoom'];
}
const proche = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const verifier = s => {
  for (const [k, v] of Object.entries(s)) {
    if (k === 'actif' || k === 'retour') assert.equal(typeof v, 'boolean');
    else assert.ok(Number.isFinite(v), k);
  }
  assert.ok(s.echelle >= .5 && s.echelle <= 3);
  assert.ok(s.echelleVisuelle >= .45 - 1e-12 && s.echelleVisuelle <= 3.24 + 1e-12);
  proche(s.ancreX * s.echelleVisuelle + s.translationX, s.centreX, 1e-5);
  proche(s.ancreY * s.echelleVisuelle + s.translationY, s.centreY, 1e-5);
};

test('pinch-zoom : registre autonome et budget, état de sortie indépendant', () => {
  const z = charger(), a = z.creer(), b = z.creer();
  assert.notEqual(a, b);
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(z.min, .5); assert.equal(z.max, 3); assert.equal(z.dureeRetour, 240);
  assert.equal(z.debuter(a, 1, 0, 0, 100, 0), a);
  assert.equal(b.actif, false);
  verifier(a); verifier(b);
});

test('pinch-zoom : centre, translation, rapport des distances et easing logarithmique', () => {
  const z = charger(), a = z.creer(), b = z.creer();
  z.debuter(a, 1, 100, 200, 200, 200, 20, -40);
  proche(a.centreX, 150); proche(a.centreY, 200);
  proche(a.translationX, 20); proche(a.translationY, -40);
  Object.freeze(a);
  assert.equal(z.actualiser(b, a, 80, 240, 280, 240), b);
  proche(b.echelle, 2); proche(b.centreX, 180); proche(b.centreY, 240);
  proche(b.translationX, -80); proche(b.translationY, -240); verifier(b);
  z.actualiser(b, a, 80, 240, 280, 240, .5);
  proche(b.echelle, Math.SQRT2); verifier(b);
  z.actualiser(b, a, 80, 240, 280, 240, 0); proche(b.echelle, 1); verifier(b);
  z.actualiser(b, a, 180, 140, 180, 340); proche(b.echelle, 2); verifier(b);
});

test('pinch-zoom : butées élastiques continues et saturantes dans les deux sens', () => {
  const z = charger(), a = z.creer(), b = z.creer();
  z.debuter(a, 1, -50, 0, 50, 0);
  let dernier = 0;
  for (const d of [0, 2, 5, 20, 49.999, 50, 50.001, 100, 299.999, 300, 300.001, 400, 1e6]) {
    z.actualiser(b, a, -d / 2, 0, d / 2, 0); verifier(b);
    assert.ok(b.echelleVisuelle >= dernier); dernier = b.echelleVisuelle;
    if (d < 50) { assert.equal(b.echelle, .5); assert.ok(b.echelleVisuelle < .5); }
    if (d > 300) { assert.equal(b.echelle, 3); assert.ok(b.echelleVisuelle > 3); }
  }
  for (const d of [50, 300]) {
    z.actualiser(b, a, 0, 0, d - .001, 0); const gauche = b.echelleVisuelle;
    z.actualiser(b, a, 0, 0, d, 0); const centre = b.echelleVisuelle;
    z.actualiser(b, a, 0, 0, d + .001, 0); const droite = b.echelleVisuelle;
    proche(centre - gauche, droite - centre, 1e-8);
  }
});

test('pinch-zoom : retour monotone, sans saut au lâcher ni à la fin, pivot conservé', () => {
  const z = charger(), a = z.creer(), b = z.creer(), c = z.creer();
  z.debuter(a, 1, 0, 0, 100, 0, 13, -31);
  for (const d of [8, 200, 800]) {
    z.actualiser(b, a, 30, 12, 30 + d, 12);
    z.relacher(c, b, 0); assert.equal(c.echelleVisuelle, b.echelleVisuelle);
    proche(c.translationX, b.translationX); proche(c.translationY, b.translationY);
    let erreur = Math.abs(c.echelleVisuelle - c.echelle);
    for (let t = 1; t <= 240; t++) {
      assert.equal(z.relacher(c, b, t), c); verifier(c);
      assert.equal(c.actif, false);
      assert.ok(c.echelleVisuelle >= Math.min(b.echelle, b.echelleVisuelle));
      assert.ok(c.echelleVisuelle <= Math.max(b.echelle, b.echelleVisuelle));
      assert.ok(Math.abs(c.echelleVisuelle - c.echelle) <= erreur + 1e-12);
      erreur = Math.abs(c.echelleVisuelle - c.echelle);
      proche(c.centreX, b.centreX); proche(c.centreY, b.centreY);
    }
    assert.equal(c.echelleVisuelle, c.echelle); assert.equal(c.retour, false);
    assert.equal(z.relacher(c, b, 1000).echelleVisuelle, b.echelle);
  }
});

test('pinch-zoom : déterminisme, ordre des doigts, entrées dégénérées et NaN', () => {
  const z = charger(), autre = charger(), a = z.creer(), b = z.creer(), c = autre.creer(), d = autre.creer();
  z.debuter(a, 1.4, -30, 60, 80, -20); autre.debuter(c, 1.4, 80, -20, -30, 60);
  Object.freeze(a); Object.freeze(c);
  for (const points of [[25, 30, 90, 100], [100, 200, -400, -300], [5, 5, 5, 5]]) {
    z.actualiser(b, a, ...points); autre.actualiser(d, c, points[2], points[3], points[0], points[1]);
    assert.equal(JSON.stringify(b), JSON.stringify(d)); verifier(b);
  }
  const copie = JSON.stringify(b);
  z.actualiser(b, a, NaN, 0, 5, Infinity); assert.equal(JSON.stringify(b), copie);
  const mauvais = z.creer(); z.debuter(mauvais, NaN, NaN, Infinity, -Infinity, 0, NaN, Infinity);
  verifier(mauvais); assert.equal(mauvais.actif, false);
  z.debuter(mauvais, 9, 1, 1, 1, 1); assert.equal(mauvais.actif, false);
  z.actualiser(b, mauvais, 0, 0, 20, 20); assert.equal(JSON.stringify(b), copie);
  z.actualiser(b, a, -Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE, NaN); verifier(b);
  z.relacher(d, b, NaN); verifier(d);
});

test('pinch-zoom : états réutilisés et aucune allocation explicite pendant les images', () => {
  const z = charger(), a = z.creer(), b = z.creer(), c = z.creer();
  z.debuter(a, 1, 0, 0, 100, 0);
  const cles = Object.keys(b).join(','); Object.seal(b); Object.seal(c);
  for (let i = 0; i < 10000; i++) {
    assert.equal(z.actualiser(b, a, i % 23, 0, 50 + i % 400, 30), b);
    assert.equal(z.relacher(c, b, i % 241), c);
    assert.equal(Object.keys(b).join(','), cles);
  }
  for (const f of [z.debuter, z.actualiser, z.relacher]) {
    assert.doesNotMatch(f.toString(), /\bnew\s|=>\s*\[|return\s*[\[{]|\b(?:map|slice|concat|filter|reduce)\(/);
  }
});


test('pinch-zoom : reprise du pincement pendant le ressort sans saut', () => {
  const z = charger(), a = z.creer(), b = z.creer(), c = z.creer();
  z.debuter(a, 1, 0, 0, 100, 0);
  for (const distance of [10, 800]) {
    z.actualiser(b, a, 0, 0, distance, 0);
    z.relacher(c, b, 40);
    z.debuter(b, c.echelle, 40, 60, 140, 60, c.translationX, c.translationY, c.echelleVisuelle);
    proche(b.echelleVisuelle, c.echelleVisuelle);
    proche(b.translationX, c.translationX); proche(b.translationY, c.translationY);
    z.actualiser(c, b, 40, 60, 140, 60); verifier(c);
    proche(c.echelleVisuelle, b.echelleVisuelle);
    z.actualiser(c, b, 40, 60, 140.001, 60); verifier(c);
    assert.ok(c.echelleVisuelle >= b.echelleVisuelle && c.echelleVisuelle - b.echelleVisuelle < .0001);
  }
});
