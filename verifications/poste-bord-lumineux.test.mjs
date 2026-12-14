import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/bord-lumineux.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/bord-lumineux.js' });
const proche = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const circulaire = (a, b, p) => ((b - a) % p + p) % p;

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['bord-lumineux', 'temoin']);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return contexte.BITUME.poste['bord-lumineux'];
}

test('module autonome, taille et interface du poste', () => {
  const e = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  for (const nom of ['creer', 'avance', 'point', 'intensite', 'couverture', 'teinte', 'echantillon'])
    assert.equal(typeof e[nom], 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.ok(Object.isFrozen(e.creer()));
});

test('cotes, périmètre et normale du rectangle arrondi, rectangle vif et cercle', () => {
  const e = charger(), out = new Float64Array(4);
  for (const options of [{ largeur: 286, hauteur: 110, rayon: 18 },
    { largeur: 90, hauteur: 50, rayon: 0 }, { largeur: 40, hauteur: 40, rayon: 20 },
    { largeur: 40, hauteur: 90, rayon: 20 }, { largeur: 2, hauteur: 2, rayon: 1 }]) {
    const c = e.creer(options);
    proche(c.perimetre, 2 * (c.largeur + c.hauteur - 4 * c.rayon) + 2 * Math.PI * c.rayon);
    const min = [Infinity, Infinity], max = [-Infinity, -Infinity];
    for (let k = 0; k < 1000; k++) {
      assert.equal(e.point(c, c.perimetre * k / 1000, out), out);
      assert.ok(out.every(Number.isFinite));
      proche(Math.hypot(out[2], out[3]), 1);
      assert.ok(out[0] >= -1e-8 && out[0] <= c.largeur + 1e-8);
      assert.ok(out[1] >= -1e-8 && out[1] <= c.hauteur + 1e-8);
      for (let i = 0; i < 2; i++) { min[i] = Math.min(min[i], out[i]); max[i] = Math.max(max[i], out[i]); }
    }
    for (let i = 0; i < 2; i++) proche(min[i], 0, .01);
    proche(max[0], c.largeur, .01); proche(max[1], c.hauteur, .01);
    const debut = Array.from(e.point(c, 0, out));
    assert.deepEqual(Array.from(e.point(c, c.perimetre, out)), debut);
  }
});

test('vitesse constante par longueur d’arc et période complète', () => {
  const e = charger(), a = new Float64Array(4), b = new Float64Array(4);
  const c = e.creer({ largeur: 100, hauteur: 70, rayon: 14, vitesse: 137, phase: .37 });
  const dt = .00001;
  for (let i = -500; i < 500; i++) {
    const t = i * c.periode / 137;
    const s = e.avance(c, t), sn = e.avance(c, t + dt);
    proche(circulaire(s, sn, c.perimetre), c.vitesse * dt, 1e-9);
    e.point(c, s, a); e.point(c, sn, b);
    proche(Math.hypot(b[0] - a[0], b[1] - a[1]), c.vitesse * dt, 1e-7);
    proche(e.avance(c, t + 3 * c.periode), s, 1e-8);
  }
});

test('projection du fragment conforme à la longueur d’arc, y compris les quatre coins', () => {
  const e = charger(), p = new Float64Array(4), a = new Float64Array(4), b = new Float64Array(4);
  for (const rayon of [0, 3, 14, 35]) {
    const c = e.creer({ largeur: 120, hauteur: 70, rayon, vitesse: 111 });
    for (let i = 0; i < 800; i++) {
      const s = (i + .31) * c.perimetre / 800;
      e.point(c, s, p);
      const t = (s + .25 * c.longueur) / c.vitesse;
      e.teinte(c, t, s, 0, a);
      assert.equal(e.echantillon(c, t, p[0], p[1], b), b);
      for (let k = 0; k < 4; k++) proche(a[k], b[k], 1e-8);
      // À l’extérieur, même projection et couverture à 0,5 pixel.
      e.teinte(c, t, s, .5, a);
      e.echantillon(c, t, p[0] + .5 * p[2], p[1] + .5 * p[3], b);
      for (let k = 0; k < 4; k++) proche(a[k], b[k], 1e-8);
    }
  }
});

test('épaisseur 1 px à mi-hauteur, antialias symétrique, aucun halo hors trait', () => {
  const e = charger(), c = e.creer(), out = new Float64Array(4);
  assert.equal(c.epaisseur, 1);
  assert.equal(e.couverture(0), 1);
  for (const d of [.25, .5, .75, 1, 2]) {
    proche(e.couverture(d), Math.max(0, 1 - d));
    proche(e.couverture(-d), e.couverture(d));
  }
  proche(e.couverture(.5), .5);
  for (const [x, y] of [[-5, 50], [c.largeur / 2, c.hauteur / 2], [c.largeur + 1, 50]]) {
    e.echantillon(c, 0, x, y, out); assert.deepEqual(Array.from(out), [0, 0, 0, 0]);
  }
});

test('ambre saturé variable, tête et queue continues au raccord, RGBA bornés', () => {
  const e = charger(), c = e.creer(), a = new Float64Array(4), b = new Float64Array(4);
  const eps = 1e-6;
  for (let i = 0; i < 500; i++) {
    const t = i * c.periode / 500, s = e.avance(c, t) - c.longueur * .2;
    e.teinte(c, t, s, 0, a);
    e.teinte(c, t + c.periode, s, 0, b);
    for (let k = 0; k < 4; k++) proche(a[k], b[k]);
    assert.ok(a.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
    assert.ok(a[0] > a[1] && a[1] > 4 * a[2] && a[3] > .9);
    for (const bord of [e.avance(c, t), e.avance(c, t) - c.longueur]) {
      proche(e.intensite(c, t, bord - eps), e.intensite(c, t, bord + eps), 1e-8);
    }
  }
  e.teinte(c, 0, -c.longueur * .2, 0, a);
  e.teinte(c, c.periode / 2, c.perimetre / 2 - c.longueur * .2, 0, b);
  assert.ok(Math.abs(a[1] - b[1]) > .1);
});

test('déterminisme, valeurs non finies et sorties réutilisées sans état caché', () => {
  const e = charger(), autre = charger(), a = new Float64Array(4), b = new Float64Array(4);
  const options = Object.freeze({ largeur: 180, hauteur: 50, rayon: 10, phase: -.25 });
  const c = e.creer(options), d = autre.creer(options);
  const invalides = [NaN, Infinity, -Infinity, undefined, null, '', {}, -1e300, 1e300];
  for (const n of invalides) {
    const k = e.creer({ largeur: n, hauteur: n, rayon: n, vitesse: n, longueur: n, phase: n });
    assert.ok(Object.values(k).every(Number.isFinite));
    assert.ok(k.perimetre > 0 && k.periode > 0);
    assert.ok(Number.isFinite(e.avance(k, n)));
    assert.equal(e.point(k, n, a), a); assert.ok(a.every(Number.isFinite));
    assert.equal(e.echantillon(k, n, n, n, a), a); assert.ok(a.every(Number.isFinite));
    assert.equal(e.teinte(k, n, n, n, a), a); assert.ok(a.every(Number.isFinite));
  }
  for (let i = 0; i < 10000; i++) {
    const t = (i - 3000) / 83, s = i / 3;
    assert.equal(e.teinte(c, t, s, 0, a), a);
    autre.point(d, s + 3, b);
    assert.equal(autre.teinte(d, t, s, 0, b), b);
    assert.deepEqual(a, b);
  }
  assert.deepEqual(options, { largeur: 180, hauteur: 50, rayon: 10, phase: -.25 });
});
