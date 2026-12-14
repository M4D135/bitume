import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/heatmap-overlay.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/heatmap-overlay.js' });
const proche = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + " != " + b);
const empreinte = a => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dependance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  let allocations = 0;
  class Tableau extends Float32Array {
    constructor(...args) { super(...args); allocations++; }
  }
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Float32Array: Tableau, Date: interdit('Date'), fetch: interdit('fetch'),
    Image: interdit('Image'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), require: interdit('require'),
    performance: Object.freeze({ now: interdit('performance.now') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { e: contexte.BITUME.poste['heatmap-overlay'], contexte, allocations: () => allocations };
}

test('heatmap : module autonome, registre preserve et taille bornee', () => {
  const { e, contexte } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['heatmap-overlay', 'temoin']);
  for (const nom of ['creer', 'couleur', 'interpoler', 'actualiser', 'echantillonner']) assert.equal(typeof e[nom], 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
});

test('heatmap : trois couleurs, alpha 0.6, continuite et bornes', () => {
  const { e } = charger(), a = new Float32Array(4), b = new Float32Array(4);
  e.couleur(0, a); assert.ok(a[2] > a[1] && a[1] > a[0]);
  e.couleur(.5, a); assert.ok(a[0] > a[1] && a[1] > a[2] * 10);
  e.couleur(1, a); assert.ok(a[0] > 10 * a[1] && a[0] > 10 * a[2]);
  for (let i = 0; i <= 1000; i++) {
    e.couleur(i / 1000, a);
    assert.ok(a.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
    proche(a[3], .6);
    if (i) for (let j = 0; j < 3; j++) assert.ok(Math.abs(a[j] - b[j]) < .01);
    b.set(a);
  }
  e.couleur(0, b);
  for (const v of [NaN, Infinity, -Infinity, -1, null, undefined]) {
    assert.equal(e.couleur(v, a), a);
    assert.deepEqual(a, b);
  }
  e.couleur(1, b); e.couleur(2, a); assert.deepEqual(a, b);
  const tampon = new Float32Array(12).fill(-1);
  e.couleur(.5, tampon, 4);
  assert.ok(tampon.slice(0, 4).every(x => x === -1) && tampon.slice(8).every(x => x === -1));
});

test('heatmap : demi-vie, convergence sans depassement, independance de cadence', () => {
  const { e } = charger();
  proche(e.interpoler(0, 1, .12), .5);
  proche(e.interpoler(1, 0, .12), .5);
  proche(e.interpoler(0, 1, .24), .75);
  proche(e.interpoler(.3, 1, 0), .3);
  for (const dt of [-1, NaN, Infinity, undefined]) proche(e.interpoler(.3, 1, dt), .3);
  assert.ok(Number.isFinite(e.interpoler(NaN, NaN, 1, NaN)));
  const a = e.creer({ largeur: 3, hauteur: 1 }), b = e.creer({ largeur: 3, hauteur: 1 });
  const c = new Float32Array([1, .4, .8]);
  for (let i = 0; i < 60; i++) e.actualiser(a, c, 1 / 60);
  for (let i = 0; i < 120; i++) e.actualiser(b, c, 1 / 120);
  for (let i = 0; i < c.length; i++) {
    proche(a.intensites[i], b.intensites[i], 2e-6);
    proche(a.intensites[i], e.interpoler(0, c[i], 1), 2e-6);
    assert.ok(a.intensites[i] <= c[i]);
  }
});

test('heatmap : grille, limites, interpolation spatiale et dimensions invalides', () => {
  const { e } = charger();
  const a = e.creer({ largeur: 2, hauteur: 2 });
  assert.equal(a.intensites.length, 4); assert.equal(a.rgba.length, 16);
  e.actualiser(a, [0, 1, .5, .25], 100);
  proche(e.echantillonner(a, 0, 0), 0);
  proche(e.echantillonner(a, 1, 0), 1);
  proche(e.echantillonner(a, .5, .5), .4375);
  proche(e.echantillonner(a, 2, -1), 1);
  proche(e.echantillonner(a, NaN, Infinity), 0);
  assert.throws(() => e.actualiser(a, [0], 1), /Dimensions/);
  const b = e.creer({ largeur: Infinity, hauteur: -2, initiale: NaN, demiVie: NaN });
  assert.equal(b.largeur, 64); assert.equal(b.hauteur, 64); proche(b.demiVie, .12);
  const c = e.creer({ largeur: 9999, hauteur: 1.8, initiale: 2 });
  assert.equal(c.largeur, 512); assert.equal(c.hauteur, 1);
  proche(e.echantillonner(c, .5, .5), 1);
  e.actualiser(a, [NaN, Infinity, -2, 2], 100);
  assert.deepEqual(Array.from(a.intensites), [0, 0, 0, 1]);
  assert.ok(a.rgba.every(Number.isFinite));
});

test('heatmap : deux buffers seulement a la creation, identites stables par image', () => {
  const { e, allocations } = charger();
  const a = e.creer({ largeur: 32, hauteur: 16 });
  assert.equal(allocations(), 2);
  const intensites = a.intensites, rgba = a.rgba, cible = new Float32Array(512).fill(.7);
  const pixel = new Float32Array(4);
  for (let i = 0; i < 120; i++) {
    assert.equal(e.actualiser(a, cible, 1 / 60), rgba);
    assert.equal(a.intensites, intensites);
    assert.equal(e.couleur(e.echantillonner(a, .3, .7), pixel), pixel);
  }
  assert.equal(allocations(), 2);
  assert.ok(cible.every(v => v === Math.fround(.7)));
});

test('heatmap : determinisme entre VM, sans dependance saisonniere ni etat cache', () => {
  const premiere = charger().e, seconde = charger().e;
  const jouer = (e, saison) => {
    const a = e.creer(Object.freeze({ largeur: 5, hauteur: 3, saison }));
    const cible = Float32Array.from({ length: 15 }, (_, i) => i / 14);
    for (let i = 0; i < 90; i++) e.actualiser(a, cible, (i % 3 + 1) / 120);
    return a;
  };
  const a = jouer(premiere, 'automne'), attendu = empreinte(a.rgba);
  a.rgba[0] = 123; a.intensites[0] = 123;
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    assert.equal(empreinte(jouer(premiere, saison).rgba), attendu);
    assert.equal(empreinte(jouer(seconde, saison).rgba), attendu);
  }
});
