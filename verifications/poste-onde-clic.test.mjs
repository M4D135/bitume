import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/onde-clic.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/onde-clic.js' });
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, String(a) + ' ≠ ' + String(b));

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
    require: interdit('require'), performance: { now: interdit('performance.now') },
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['onde-clic'].creer };
}

test('onde-clic : registre isolé, budget et autonomie', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['onde-clic', 'temoin']);
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random|\b(?:import|export)\b/);
  const o = creer();
  assert.ok(Object.isFrozen(o) && Object.isFrozen(o.couleur));
  assert.equal(o.couleur.length, 3);
  assert.ok(o.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
  assert.ok(o.couleur[0] > o.couleur[1] && o.couleur[1] > o.couleur[2]);
});

test('onde-clic : expansion linéaire de 0 à 60 px en 300 ms', () => {
  const o = charger().creer();
  assert.equal(o.duree, .3);
  assert.equal(o.rayonMax, 60);
  assert.equal(o.rayon(-1), 0);
  assert.equal(o.rayon(0), 0);
  for (let i = 0; i <= 300; i++) proche(o.rayon(i / 1000), i / 5);
  assert.equal(o.rayon(.3), 60);
  assert.equal(o.rayon(1e300), 60);
  assert.equal(o.actif(-.001), false);
  assert.equal(o.actif(0), true);
  assert.equal(o.actif(.299999), true);
  assert.equal(o.actif(.3), false);
});

test('onde-clic : épaisseur et opacité décroissantes, disparition complète', () => {
  const o = charger().creer();
  proche(o.epaisseur(0), 3.2);
  proche(o.epaisseur(.3), .65);
  assert.ok(o.opaciteMax > 0 && o.opaciteMax < 1);
  let e = Infinity, a = Infinity;
  for (let i = 0; i <= 300; i++) {
    const t = i / 1000;
    assert.ok(o.epaisseur(t) < e && o.epaisseur(t) > 0);
    assert.ok(o.opacite(t) < a && o.opacite(t) >= 0);
    proche(o.opacite(t), o.opaciteMax * (1 - o.rayon(t) / 60));
    proche(o.evaluer(t, o.rayon(t)), o.opacite(t));
    e = o.epaisseur(t); a = o.opacite(t);
  }
  for (const t of [-1, .3, .31, 1]) for (const d of [0, 20, 60, 100]) {
    assert.equal(o.evaluer(t, d), 0);
  }
});

test('onde-clic : anneau creux, symétrique et bords doux à support fini', () => {
  const o = charger().creer();
  for (const t of [.04, .1, .15, .2, .28]) {
    const r = o.rayon(t), a = o.opacite(t);
    assert.equal(o.evaluer(t, 0), 0);
    let precedent = a;
    for (let i = 0; i <= 80; i++) {
      const d = i / 20, valeur = o.evaluer(t, r + d);
      assert.ok(valeur >= 0 && valeur <= precedent + 1e-12);
      proche(valeur, o.evaluer(t, r - d));
      precedent = valeur;
    }
    assert.equal(o.evaluer(t, r + 4), 0);
    const bord = o.epaisseur(t) / 2;
    assert.ok(o.evaluer(t, r + bord) > 0 && o.evaluer(t, r + bord) < a);
    assert.ok(Math.abs(o.evaluer(t, r + bord - .0001) - o.evaluer(t, r + bord + .0001)) < .001);
  }
});

test('onde-clic : origine exacte du clic et invariance par translation', () => {
  const { creer } = charger();
  const options = Object.freeze({ x: -26.5, y: 145.25 });
  const a = creer(options), b = creer();
  assert.equal(a.x, options.x); assert.equal(a.y, options.y);
  proche(a.pixel(0, a.x, a.y), a.opaciteMax);
  for (const t of [0, .05, .15, .25, .3]) {
    const r = a.rayon(t);
    for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r], [.6 * r, .8 * r], [r + 3, 0]]) {
      proche(a.pixel(t, a.x + dx, a.y + dy), b.pixel(t, dx, dy));
      proche(a.pixel(t, a.x + dx, a.y + dy), a.evaluer(t, Math.hypot(dx, dy)));
    }
  }
});

test('onde-clic : entrées invalides, NaN, infinis et débordements', () => {
  const { creer } = charger();
  const invalides = [NaN, Infinity, -Infinity, undefined, null, '0', {}, []];
  for (const valeur of invalides) {
    const o = creer({ x: valeur, y: valeur });
    assert.equal(o.x, 0); assert.equal(o.y, 0);
    assert.equal(o.actif(valeur), false);
    assert.equal(o.opacite(valeur), 0);
    assert.equal(o.evaluer(valeur, 0), 0);
    assert.equal(o.evaluer(0, valeur), 0);
    assert.equal(o.pixel(0, valeur, 0), 0);
    assert.ok(Number.isFinite(o.rayon(valeur)) && Number.isFinite(o.epaisseur(valeur)));
  }
  for (const options of invalides) assert.equal(creer(options).x, 0);
  assert.equal(creer().evaluer(.15, -1), 0);
  assert.equal(creer({ x: 1e308 }).pixel(.15, -1e308, 0), 0);
});

test('onde-clic : déterminisme inter-VM, sans état ni sortie allouée par image', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ x: 10, y: 20 });
  const premier = a.creer(options), second = b.creer(options);
  const profil = o => {
    const valeurs = [];
    for (let t = 0; t <= 300; t += 3) for (let r = 0; r <= 65; r += .25) {
      const v = o.pixel(t / 1000, 10 + r, 20);
      assert.equal(typeof v, 'number');
      assert.ok(Number.isFinite(v) && v >= 0 && v <= o.opaciteMax);
      valeurs.push(v);
    }
    return valeurs;
  };
  const attendu = profil(premier);
  a.creer({ x: -500, y: 900 }).pixel(.1, -500, 900);
  assert.deepEqual(profil(premier), attendu);
  assert.deepEqual(profil(second), attendu);
  assert.deepEqual(profil(a.creer(options)), attendu);
  assert.deepEqual(options, { x: 10, y: 20 });
  assert.throws(() => { premier.couleur[0] = 0; }, TypeError);
});
