import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/skeleton-loader.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/skeleton-loader.js' });
const variantes = ['carte', 'liste', 'grille', 'texte'];
const proche = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const borne = (v, min, max) => assert.ok(Number.isFinite(v) && v >= min - 1e-12 && v <= max + 1e-12, String(v));
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    document: undefined, window: undefined, performance: { now: interdit('performance.now') },
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['skeleton-loader', 'temoin']);
  return contexte.BITUME.poste['skeleton-loader'];
}

test('registre autonome, taille et fonctions pures sans construction par échantillon', () => {
  const e = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.deepEqual(Object.keys(e).sort(), ['creer', 'echantillon', 'opacite', 'shimmer']);
  for (const f of [e.opacite, e.shimmer, e.echantillon]) {
    assert.doesNotMatch(f.toString(), /\bnew\s|\b(?:Array|Object|Float32Array)\s*\(|\.(?:map|slice|push|filter|reduce)\s*\(/);
  }
  assert.doesNotMatch(source, /Math\.random|\bDate\b|\b(?:fetch|document|window|Image|require)\b/);
});

test('quatre gabarits distincts, cotes et rayons bornés, pas de recouvrement', () => {
  const e = charger();
  const signatures = new Set();
  for (const variante of variantes) for (const [largeur, hauteur] of [[320, 180], [640, 90], [48, 96], [1, 1]]) {
    const s = e.creer({ variante, largeur, hauteur });
    assert.equal(s.largeur, largeur); assert.equal(s.hauteur, hauteur);
    assert.equal(s.rectangles.length, { carte: 4, liste: 9, grille: 9, texte: 5 }[variante]);
    assert.ok(Object.isFrozen(s) && Object.isFrozen(s.rectangles) && Object.isFrozen(s.couleur));
    for (const [i, r] of s.rectangles.entries()) {
      assert.ok(Object.isFrozen(r));
      borne(r.x, 0, largeur); borne(r.y, 0, hauteur);
      assert.ok(r.largeur > 0 && r.hauteur > 0);
      borne(r.x + r.largeur, 0, largeur); borne(r.y + r.hauteur, 0, hauteur);
      borne(r.rayon, 0, Math.min(r.largeur, r.hauteur) / 2);
      for (let j = 0; j < i; j++) {
        const q = s.rectangles[j];
        assert.ok(r.x + r.largeur <= q.x || q.x + q.largeur <= r.x || r.y + r.hauteur <= q.y || q.y + q.hauteur <= r.y);
      }
    }
    if (largeur === 320) signatures.add(JSON.stringify(s.rectangles));
    for (const c of s.couleur) borne(c, 0, 1);
    assert.ok(Math.max(...s.couleur) - Math.min(...s.couleur) < .04);
  }
  assert.equal(signatures.size, 4);
});

test('respiration 0,3–0,6 et raccord temporel sans saut', () => {
  const e = charger();
  for (const periode of [200, 1600, 10000]) {
    const s = e.creer({ periode });
    proche(e.opacite(s, 0), .6); proche(e.opacite(s, periode / 2), .3);
    proche(e.opacite(s, periode / 4), .45);
    for (let i = -200; i <= 200; i++) {
      const t = i * periode / 100;
      borne(e.opacite(s, t), .3, .6);
      proche(e.opacite(s, t), e.opacite(s, t + periode));
    }
    proche(e.opacite(s, -.001), e.opacite(s, .001));
  }
});

test('shimmer diagonal global, déplacement, douceur et raccord hors cadre', () => {
  const e = charger(), s = e.creer();
  for (const [x, y] of [[30, 30], [150, 100], [270, 130]]) {
    const b = s.demiBande, p = (x + s.diagonale * y) / s.portee;
    const t = (p + b) / (1 + 2 * b) * s.periode;
    proche(e.shimmer(s, x, y, t), 1);
    proche(e.shimmer(s, x - s.diagonale * 10, y + 10, t), 1);
    proche(e.shimmer(s, x, y, t + s.periode), 1);
    proche(e.shimmer(s, x, y, 0), 0);
    proche(e.shimmer(s, x, y, s.periode), 0);
    proche(e.shimmer(s, x, y, t + b / (1 + 2 * b) * s.periode / 2), .5);
  }
  assert.ok(e.shimmer(s, 80, 90, 500) > e.shimmer(s, 240, 90, 500));
  assert.ok(e.shimmer(s, 240, 90, 1100) > e.shimmer(s, 80, 90, 1100));
});

test('silhouette antialiasée, alpha intérieur borné et reflet limité aux blocs', () => {
  const e = charger(), s = e.creer(), r = s.rectangles[0];
  const x = r.x + r.largeur / 2, y = r.y + r.hauteur / 2;
  for (let t = -1600; t <= 3200; t += 13) {
    const alpha = e.echantillon(s, 0, x, y, t);
    borne(alpha, .3, .6);
    assert.ok(alpha >= e.opacite(s, t) - 1e-12);
    const base = e.opacite(s, t);
    proche(e.echantillon(s, 0, x, r.y, t), (base + (.6 - base) * e.shimmer(s, x, r.y, t)) / 2);
    assert.equal(e.echantillon(s, 0, r.x, r.y, t), 0);
    assert.equal(e.echantillon(s, 0, x, r.y - 1, t), 0);
  }
});

test('entrées non finies, mouvement réduit, déterminisme inter-VM et état intact', () => {
  const e = charger(), autre = charger();
  const defaut = JSON.stringify(e.creer());
  for (const o of [undefined, null, false, {}, { largeur: NaN, hauteur: Infinity, periode: -Infinity, variante: 'inconnue' }]) {
    assert.equal(JSON.stringify(e.creer(o)), defaut);
  }
  const o = Object.freeze({ variante: 'liste', mouvementReduit: true });
  const s = e.creer(o), a = autre.creer(o), avant = JSON.stringify(s);
  for (const t of [NaN, Infinity, -Infinity, undefined, -1, 0, 800, 1e100]) {
    proche(e.opacite(s, t), .45); proche(e.shimmer(s, 30, 30, t), 0);
    proche(e.echantillon(s, 0, 30, 30, t), autre.echantillon(a, 0, 30, 30, t));
    borne(e.opacite(e.creer(), t), .3, .6);
  }
  for (const v of [NaN, Infinity, -Infinity, undefined, 'length', -1, 100, 1.5]) {
    assert.equal(e.echantillon(s, v, 30, 30, 0), 0);
  }
  for (const v of [NaN, Infinity, -Infinity, undefined]) {
    assert.equal(e.echantillon(s, 0, v, 30, 0), 0);
    assert.equal(e.shimmer(e.creer(), 30, v, 0), 0);
  }
  assert.equal(JSON.stringify(s), avant);
  assert.equal(JSON.stringify(a), avant);
  for (const variante of variantes) {
    const s1 = e.creer({ variante }), s2 = autre.creer({ variante });
    for (let t = -100; t < 1800; t += 31) {
      proche(e.echantillon(s1, 0, 30, 30, t), autre.echantillon(s2, 0, 30, 30, t));
    }
  }
});
