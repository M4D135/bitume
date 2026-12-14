import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/ripple-button.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/ripple-button.js' });
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Date: interdit,
    fetch: interdit, Image: interdit, require: interdit, BITUME: { poste: { temoin }, temoin },
    performance: { now: interdit }, setTimeout: interdit }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['ripple-button', 'temoin']);
  return contexte.BITUME.poste['ripple-button'];
}

test('ripple : module autonome, budget de fichier et registre isolé', () => {
  const m = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.deepEqual(Object.keys(m).sort(), ['couverture', 'creer', 'distanceBord', 'evaluer']);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('ripple : rayon 0 à largeur/2 et alpha .3 à 0 en 400 ms', () => {
  const m = charger(), e = m.creer({ x: 10, y: 20, largeur: 160, hauteur: 60, contactX: 35, contactY: 40 });
  for (const t of [0, 1, 100, 200, 300, 399.999, 400, 900]) {
    const s = m.evaluer(e, t), p = Math.min(t / 400, 1);
    proche(s.rayon, 80 * p); proche(s.opacite, .3 * (1 - p));
    proche(s.progression, p); proche(s.x, 35); proche(s.y, 40);
    assert.equal(s.actif, t < 400);
  }
  assert.equal(m.evaluer(e, -1).actif, false);
  assert.equal(m.evaluer(e, -1).opacite, 0);
  assert.equal(m.couverture(e, m.evaluer(e, 0), 35, 40), 0);
  assert.equal(m.couverture(e, m.evaluer(e, 400), 35, 40), 0);
});

test('ripple : clip rectangulaire et arrondi, y compris contact excentré', () => {
  const m = charger();
  for (const arrondi of [0, 8, 24]) {
    const e = m.creer({ x: 10, y: 20, largeur: 100, hauteur: 48, arrondi, contactX: -50, contactY: -10 });
    assert.ok(m.distanceBord(e, e.contactX, e.contactY) <= 1e-8);
    const s = m.evaluer(e, 260);
    let visibles = 0;
    for (let y = 16; y <= 72; y += .5) for (let x = 6; x <= 114; x += .5) {
      const a = m.couverture(e, s, x, y);
      assert.ok(Number.isFinite(a) && a >= 0 && a <= s.opacite);
      if (m.distanceBord(e, x, y) >= 0 || Math.hypot(x - s.x, y - s.y) >= s.rayon) assert.equal(a, 0);
      if (a > 0) visibles++;
    }
    assert.ok(visibles > 100);
    if (arrondi) assert.equal(m.couverture(e, s, 10.1, 20.1), 0);
  }
});

test('ripple : dégradé et antialias intérieur, teinte linéaire', () => {
  const m = charger(), e = m.creer({ largeur: 120, hauteur: 120 }), s = m.evaluer(e, 200);
  proche(m.couverture(e, s, 60, 60), .15);
  const a = m.couverture(e, s, 80, 60), b = m.couverture(e, s, 89, 60);
  assert.ok(a < .15 && a > b && b > 0);
  assert.equal(m.couverture(e, s, 90, 60), 0);
  assert.ok(e.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  assert.ok(e.couleur[0] > e.couleur[1] && e.couleur[1] > e.couleur[2]);
});

test('ripple : sorties finies, entrées invalides et dimensions nulles', () => {
  const m = charger();
  for (const options of [undefined, null, false, {}, { x: NaN, y: Infinity, largeur: NaN, hauteur: -Infinity, arrondi: NaN, contactX: NaN },
    { largeur: -20, hauteur: 0 }, { largeur: 0, hauteur: 90 }, { x: 1e308, y: -1e308, largeur: 1e308, hauteur: 1e308, contactX: -1e308, contactY: 1e308 }]) {
    const e = m.creer(options);
    for (const t of [undefined, null, NaN, -Infinity, Infinity, -1, 0, 1, 200, 400]) {
      const s = m.evaluer(e, t);
      assert.ok([s.x, s.y, s.rayon, s.opacite, s.progression].every(Number.isFinite));
      assert.ok(s.rayon >= 0 && s.rayon <= e.largeur / 2 && s.opacite >= 0 && s.opacite <= .3);
      assert.equal(m.couverture(e, s, NaN, 0), 0);
      assert.equal(m.couverture(e, s, 0, Infinity), 0);
      if (!e.largeur || !e.hauteur) assert.equal(s.actif, false);
    }
  }
});

test('ripple : déterminisme, indépendance des instances et tampon sans allocation', () => {
  const m = charger(), n = charger();
  const o = Object.freeze({ largeur: 140, hauteur: 60, contactX: 30, contactY: 20 });
  const a = m.creer(o), b = m.creer(o), c = n.creer(o);
  assert.notEqual(a.sortie, b.sortie);
  const sortie = {}, cles = Object.keys(m.evaluer(a, 0, sortie));
  Object.seal(sortie); Object.seal(a.sortie);
  for (let i = 0; i < 10000; i++) {
    const t = (i * 17) % 500 - 40;
    assert.equal(m.evaluer(a, t, sortie), sortie);
    assert.equal(m.evaluer(b, t), b.sortie);
    assert.equal(JSON.stringify(sortie), JSON.stringify(n.evaluer(c, t)));
    assert.equal(JSON.stringify(sortie), JSON.stringify(b.sortie));
    assert.equal(m.couverture(a, sortie, 35, 25), n.couverture(c, c.sortie, 35, 25));
    assert.equal(m.evaluer(a, t), a.sortie);
  }
  assert.deepEqual(Object.keys(sortie), cles);
  assert.deepEqual(o, { largeur: 140, hauteur: 60, contactX: 30, contactY: 20 });
  const fonctions = source.slice(source.indexOf('function evaluer'), source.indexOf("B.poste['ripple-button']"));
  assert.doesNotMatch(fonctions, /\bnew\s|\bArray\s*\(|\bObject\s*\.|=>|return\s*[{\[]/);
});
