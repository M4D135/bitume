import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pulse-ring.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pulse-ring.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), document: interdit('document'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pulse-ring', 'temoin']);
  return contexte.BITUME.poste['pulse-ring'];
}
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
const valeurs = s => [s.rayon, s.opacite, s.epaisseur];

test('pulse-ring : registre autonome, taille et palette linéaire', () => {
  const e = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(e.dureeMs, 1500);
  assert.ok(Object.isFrozen(e.couleur));
  assert.equal(e.couleur.length, 3);
  assert.ok(e.couleur.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
  assert.ok(e.couleur[0] > e.couleur[1] && e.couleur[1] > e.couleur[2]);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random\b/);
});

test('pulse-ring : cotes exactes sur un cycle non bouclé', () => {
  const e = charger();
  for (const r0 of [0, .25, 12, 24.5, 192]) {
    const s = e.creer({ rayonInitial: r0 });
    assert.deepEqual(valeurs(s), [r0, .8, 2]);
    for (let i = 0; i <= 1500; i++) {
      const p = i / 1500;
      assert.equal(e.evaluer(i, r0, s, false), s);
      proche(s.rayon, r0 + 20 * p);
      proche(s.opacite, .8 * (1 - p));
      proche(s.epaisseur, 2 - 1.5 * p);
      assert.ok(s.rayon >= r0 && s.rayon <= r0 + 20);
      assert.ok(s.opacite >= 0 && s.opacite <= .8);
      assert.ok(s.epaisseur >= .5 && s.epaisseur <= 2);
    }
    assert.deepEqual(valeurs(e.evaluer(1501, r0, s, false)), [r0 + 20, 0, .5]);
  }
});

test('pulse-ring : périodicité exacte et extinction juste avant la reprise', () => {
  const e = charger(), s = e.creer();
  for (const t of [0, .125, 12.5, 375, 750, 1499.5]) {
    const attendu = valeurs(e.evaluer(t, 12, s));
    for (const n of [1, 2, 11, 1000]) {
      assert.deepEqual(valeurs(e.evaluer(t + n * 1500, 12, s)), attendu);
    }
  }
  assert.ok(e.evaluer(1499.999, 12, s).opacite < 1e-6);
  assert.deepEqual(valeurs(e.evaluer(1500, 12, s)), [12, .8, 2]);
  assert.deepEqual(valeurs(e.evaluer(1500, 12, s, false)), [32, 0, .5]);
});

test('pulse-ring : couverture radiale et conservation du trait sous-pixel', () => {
  const e = charger();
  assert.equal(e.couverture(20, 20, 2), 1);
  assert.equal(e.couverture(19, 20, 2), .5);
  assert.equal(e.couverture(21, 20, 2), .5);
  assert.equal(e.couverture(0, 20, 2), 0);
  assert.equal(e.couverture(24, 20, 2), 0);
  assert.equal(e.couverture(20, 20, .5), .5);
  for (const d of [0, .2, .5, 1, 1.5, 2]) {
    proche(e.couverture(20 - d, 20, .5), e.couverture(20 + d, 20, .5));
  }
  // L'intégrale 1D d'un trait anti-crénelé conserve son épaisseur nominale.
  for (const ep of [.5, .75, 1, 1.5, 2]) {
    let somme = 0;
    for (let i = -300; i <= 300; i++) somme += e.couverture(20 + i / 100, 20, ep) / 100;
    proche(somme, ep);
  }
  assert.equal(e.couverture(0, 0, 2), 1);
  assert.ok(Math.abs(e.couverture(0, 1 - 1e-6, 2) - e.couverture(0, 1 + 1e-6, 2)) < 1e-8);
});

test('pulse-ring : pas de NaN, repli déterministe et valeurs bornées', () => {
  const e = charger(), s = e.creer();
  for (const t of [undefined, null, NaN, Infinity, -Infinity, -1, '12', {}, Number.MAX_VALUE]) {
    for (const r0 of [undefined, null, NaN, Infinity, -Infinity, -3, 0, Number.MAX_VALUE, '12']) {
      for (const boucle of [true, false]) {
        e.evaluer(t, r0, s, boucle);
        assert.ok(valeurs(s).every(Number.isFinite));
        assert.ok(s.rayon >= 0 && s.opacite >= 0 && s.opacite <= .8 && s.epaisseur >= .5 && s.epaisseur <= 2);
      }
    }
  }
  for (const v of [undefined, null, NaN, Infinity, -Infinity, -1, '1']) {
    assert.equal(e.couverture(v, 20, 2), 0);
    assert.equal(e.couverture(20, v, 2), 0);
    assert.equal(e.couverture(20, 20, v), 0);
    assert.equal(e.couverture(20, 20, 2, v), 1);
    assert.ok([e.rayon(12, v), e.opacite(v), e.epaisseur(v)].every(Number.isFinite));
  }
  assert.deepEqual(valeurs(e.creer({ rayonInitial: NaN })), [12, .8, 2]);
});

test('pulse-ring : sorties isolées, aucun nouvel objet par image, déterminisme entre VM', () => {
  const e = charger(), autre = charger();
  const a = e.creer(), b = e.creer(), c = autre.creer();
  assert.notEqual(a, b);
  Object.seal(a);
  const attendu = valeurs(b);
  for (let i = 0; i < 10000; i++) {
    const t = (i * 73.25) % 6500;
    assert.equal(e.evaluer(t, 18, a), a);
    assert.deepEqual(valeurs(a), valeurs(autre.evaluer(t, 18, c)));
    assert.deepEqual(valeurs(b), attendu);
  }
  assert.deepEqual(Object.keys(a).sort(), ['epaisseur', 'opacite', 'rayon']);
  // Les fonctions du chemin chaud n'ont ni littéral d'objet/tableau ni new.
  for (const nom of ['phase', 'rayon', 'opacite', 'epaisseur', 'couverture', 'evaluer']) {
    const corps = e[nom].toString().replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '').split('{').slice(1).join('{').slice(0, -1);
    assert.doesNotMatch(corps, /\bnew\s|\breturn\s*[\[{]|=\s*[\[{]/, nom);
  }
});
