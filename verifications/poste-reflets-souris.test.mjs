import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/reflets-souris.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/reflets-souris.js' });
const proche = (a, b, e = 1e-12) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const fini = x => assert.ok(Number.isFinite(x));
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    document: undefined, window: undefined, require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { api: contexte.BITUME.poste['reflets-souris'], contexte };
}
const { api } = charger();
const { creer, lisser, projeter, distance, evaluer, couleur } = api;

test('enveloppe, taille, paramètres physiques et buffers indépendants', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const p = creer(), q = creer();
  assert.equal(api.tauMs, 80);
  assert.equal(p.largeur, .30); assert.equal(p.hauteur, .12);
  assert.ok(Object.isFrozen(p) && Object.isFrozen(p.teinte));
  for (const nom of ['curseur', 'projection', 'rgb']) assert.notEqual(p[nom], q[nom]);
  assert.deepEqual(Array.from(p.projection), [.5, .5]);
  assert.ok(p.marge > 0 && p.rayon > 0);
  proche(distance(p, .5, .5), p.hauteur / 2);
  proche(distance(p, .5, 0), 0);
  proche(distance(p, 0, .5), 0);
  assert.ok(distance(p, 0, 0) < 0);
});

test('lissage exact de 80 ms, indépendant du découpage des images', () => {
  const p = creer({ u: 0, v: 1 }), q = creer({ u: 0, v: 1 });
  const cible = [1, 0];
  assert.equal(lisser(p.curseur, ...cible, 80, p.curseur), p.curseur);
  proche(p.curseur[0], 1 - Math.exp(-1)); proche(p.curseur[1], Math.exp(-1));
  for (const dt of [1, 7, 16, 23, 33]) lisser(q.curseur, ...cible, dt, q.curseur);
  proche(p.curseur[0], q.curseur[0]); proche(p.curseur[1], q.curseur[1]);
  const avant = Array.from(p.curseur);
  for (const dt of [0, -20, NaN, Infinity]) lisser(p.curseur, 0, 1, dt, p.curseur);
  assert.deepEqual(Array.from(p.curseur), avant);
  lisser(p.curseur, ...cible, 800, p.curseur);
  assert.ok(p.curseur[0] > .9999 && p.curseur[1] < .0001);
});

test('parallaxe croissante, symétrique, bornée et proportionnée aux cotes', () => {
  for (const u of [.1, .3, .7, .9]) {
    const v = 1 - u;
    const p0 = creer({ u, v, profondeur: 0 });
    const p1 = creer({ u, v, profondeur: .01 });
    const p2 = creer({ u, v, profondeur: .08 });
    const p3 = creer({ u, v, profondeur: 100, parallaxe: 4 });
    for (let i = 0; i < 2; i++) {
      const x = p0.curseur[i];
      proche(p0.projection[i], x);
      assert.ok(Math.abs(p2.projection[i] - x) > Math.abs(p1.projection[i] - x));
      assert.ok(Math.sign(p1.projection[i] - x) === Math.sign(x - .5));
      assert.ok(Math.abs(p3.projection[i] - x) <= .140000000001);
    }
    const oppose = creer({ u: 1 - u, v: 1 - v, profondeur: .08 });
    proche(p2.projection[0] + oppose.projection[0], 1);
    proche(p2.projection[1] + oppose.projection[1], 1);
    const grand = creer({ u, v, largeur: .60, hauteur: .24, profondeur: .02 });
    proche(grand.projection[0], p1.projection[0]); proche(grand.projection[1], p1.projection[1]);
  }
  const p = creer({ profondeur: 100 });
  proche(p.projection[0], .5); proche(p.projection[1], .5);
});

test('le pic suit la souris dans les quatre quadrants et le centre', () => {
  const p = creer({ profondeur: .015 });
  for (const [u, v] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75], [.5, .5]]) {
    lisser(p.curseur, u, v, 2000, p.curseur);
    assert.equal(projeter(p, p.curseur, p.projection), p.projection);
    const [x, y] = p.projection;
    const pic = evaluer(p, p.projection, x, y);
    proche(pic, p.intensite);
    assert.ok(pic > evaluer(p, p.projection, 1 - x, y) || u === .5);
    assert.ok(pic > evaluer(p, p.projection, x, 1 - y) || v === .5);
  }
});

test('atténuation C1 aux bords, découpe personnalisée et teinte linéaire', () => {
  const p = creer({ rayon: 0, teinte: [1, .5, .25], intensite: .6 });
  const pos = p.projection;
  for (const [u, v] of [[0, .5], [1, .5], [.5, 0], [.5, 1], [-.1, .5]]) {
    proche(evaluer(p, pos, u, v), 0);
  }
  const e = d => evaluer(p, pos, .5, .5, d);
  assert.equal(e(-.001), 0); assert.equal(e(0), 0);
  proche(e(p.marge / 2), .3); proche(e(p.marge), .6);
  assert.ok(e(p.marge * .001) < .000002);
  assert.ok(.6 - e(p.marge * .999) < .000002);
  assert.equal(couleur(p, pos, .5, .5, p.rgb), p.rgb);
  for (let i = 0; i < 3; i++) proche(p.rgb[i], .6 * p.teinte[i], 1e-7);
});

test('valeurs invalides et extrêmes : aucune NaN, intensité et couleurs bornées', () => {
  for (const x of [undefined, null, NaN, Infinity, -Infinity, -1e300, 1e300, 0, 'x']) {
    const p = creer({ largeur: x, hauteur: x, profondeur: x, rugosite: x, parallaxe: x,
      intensite: x, marge: x, rayon: x, angle: x, allongement: x, teinte: [x, x, x], u: x, v: x });
    lisser(p.curseur, x, x, x, p.curseur); projeter(p, p.curseur, p.projection);
    for (const a of [...p.curseur, ...p.projection, distance(p, x, x)]) fini(a);
    for (const u of [0, .1, .5, .9, 1, x]) for (const v of [0, .5, 1, x]) {
      const i = evaluer(p, p.projection, u, v, x);
      assert.ok(Number.isFinite(i) && i >= 0 && i <= 1);
      for (const c of couleur(p, p.projection, u, v, p.rgb, x)) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1);
    }
  }
});

test('déterminisme inter-VM, sans état caché ni mutation des entrées', () => {
  const autre = charger().api;
  const options = Object.freeze({ profondeur: .023, u: .23, v: .8 });
  function parcours(a) {
    const p = a.creer(options), valeurs = [];
    for (let i = 0; i < 100; i++) {
      a.lisser(p.curseur, Math.sin(i) * .5 + .5, Math.cos(i) * .5 + .5, 17, p.curseur);
      a.projeter(p, p.curseur, p.projection);
      valeurs.push(...a.couleur(p, p.projection, .3, .6, p.rgb));
    }
    return valeurs;
  }
  assert.deepEqual(parcours(api), parcours(autre));
  const p = creer(options), entree = Object.freeze([.2, .8]), sortie = new Float64Array(2);
  lisser(entree, .4, .1, 16, sortie); projeter(p, entree, sortie);
  assert.deepEqual(entree, [.2, .8]); assert.deepEqual(Array.from(p.curseur), [.23, .8]);
});

test('chemin par image avec buffers préalloués, sans construction de tableaux typés', () => {
  const { contexte } = charger();
  vm.runInContext(`const a = BITUME.poste['reflets-souris']; const p = a.creer();
    const stop = () => { throw new Error('Allocation après creer'); };
    globalThis.Float64Array = stop; globalThis.Float32Array = stop; globalThis.Array = stop;
    for (let i = 0; i < 200; i++) {
      if (a.lisser(p.curseur, .7, .3, 16, p.curseur) !== p.curseur) throw Error('curseur');
      if (a.projeter(p, p.curseur, p.projection) !== p.projection) throw Error('projection');
      if (a.couleur(p, p.projection, .5, .5, p.rgb) !== p.rgb) throw Error('rgb');
    }`, contexte, { timeout: 2000 });
});
