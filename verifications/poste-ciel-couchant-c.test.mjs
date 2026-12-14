import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/ciel-couchant-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/ciel-couchant-c.js' });
const soleil = Object.freeze([1, .14, .25]);
const direction = (az, el) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
const distance = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const luminance = v => .2126 * v[0] + .7152 * v[1] + .0722 * v[2];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['ciel-couchant-c', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  return contexte.BITUME.poste['ciel-couchant-c'].couleur;
}
function verifier(rgb) {
  assert.equal(rgb.length, 3);
  for (const v of rgb) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'RGB linéaire borné : ' + v);
}

test('ciel couchant : registre autonome, budget et dépendances', () => {
  const couleur = charger();
  assert.equal(typeof couleur, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Math\s*\.\s*random)\b/);
  verifier(couleur([1, 0, 0], soleil, .5));
});

test('ciel couchant : bornes sur la sphère, couvertures, soleil bas et haut', () => {
  const couleur = charger();
  for (const s of [soleil, [-1, .05, 0], [0, 1, 0], [0, -.2, -1]]) {
    for (const c of [0, .1, .46, .75, 1]) {
      for (let j = -12; j <= 12; j++) for (let i = 0; i < 48; i++) {
        verifier(couleur(direction(i * Math.PI / 24, j * Math.PI / 24), s, c));
      }
    }
  }
  for (const v of [undefined, null, [], {}, [0, 0, 0], [NaN, Infinity, -Infinity],
    [Number.MAX_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE], [5e-324, 5e-324, 0]]) {
    verifier(couleur(v, v, NaN));
  }
  assert.deepEqual(Array.from(couleur([1, .2, 0], soleil, -1)), Array.from(couleur([1, .2, 0], soleil, 0)));
  assert.deepEqual(Array.from(couleur([1, .2, 0], soleil, 2)), Array.from(couleur([1, .2, 0], soleil, 1)));
});

test('ciel couchant : horizon miel, zénith brun gris et lueur orientée', () => {
  const couleur = charger();
  const h = Array.from(couleur([1, 0, 0], soleil, 0));
  const z = Array.from(couleur([0, 1, 0], soleil, 0));
  const loin = Array.from(couleur([-1, 0, 0], soleil, 0));
  assert.ok(h[0] > h[1] && h[1] > h[2]);
  assert.ok(h[0] - h[2] > .25 && h[0] > z[0] * 2);
  assert.ok(z[0] > z[1] && z[1] > z[2] && z[0] - z[2] < .08);
  assert.ok(luminance(h) > luminance(loin) * 1.5);
  assert.ok(distance(h, Array.from(couleur([-1, 0, 0], [-1, .14, -.25], 0))) < 1e-12);
});

test('ciel couchant : continuité angulaire, horizon, méridien et couverture', () => {
  const couleur = charger();
  const epsilon = 1e-5;
  for (const c of [0, .15, .55, 1]) for (let i = 0; i < 60; i++) {
    const az = i * Math.PI / 30;
    for (const el of [-.4, -.05, 0, .012, .145, .3, .7, 1.5]) {
      const a = Array.from(couleur(direction(az, el - epsilon), soleil, c));
      const b = Array.from(couleur(direction(az + epsilon, el + epsilon), soleil, c));
      assert.ok(distance(a, b) < .003, `discontinuité ${az} ${el} ${c}`);
      const v = direction(az, el);
      assert.ok(distance(Array.from(couleur(v, soleil, c - epsilon)),
        Array.from(couleur(v, soleil, c + epsilon))) < .003);
    }
  }
  for (const el of [0, .2, .5, 1.5]) assert.ok(distance(
    Array.from(couleur(direction(-Math.PI, el), soleil, .6)),
    Array.from(couleur(direction(Math.PI, el), soleil, .6))) < 1e-12);
});

test('ciel couchant : la couverture forme des nappes irrégulières et non uniformes', () => {
  const couleur = charger();
  let clair = 0, couvert = 0, variations = 0;
  for (let j = 1; j <= 12; j++) for (let i = 0; i < 60; i++) {
    const v = direction(i * Math.PI / 30, j * .075);
    const a = Array.from(couleur(v, soleil, 0));
    const b = Array.from(couleur(v, soleil, .40));
    const c = Array.from(couleur(v, soleil, .96));
    if (distance(a, b) > .015) clair++;
    if (distance(a, c) > .015) couvert++;
    if (distance(b, c) > .04) variations++;
  }
  assert.ok(clair > 20 && clair < 620 && couvert > clair * 1.5 && variations > 150,
    `${clair} / ${couvert} / ${variations}`);
});

test('ciel couchant : déterminisme, invariance d’échelle et réutilisation des sorties', () => {
  const a = charger(), b = charger();
  const d = Object.freeze([.9, .3, -.35]);
  const t = [0, 0, 0], u = new Float64Array(3);
  assert.equal(a(d, soleil, .55, t), t);
  const attendu = empreinte(t);
  assert.equal(a(d, soleil, .55, u), u);
  assert.equal(empreinte(Array.from(u)), attendu);
  const defaut = a(d, soleil, .55);
  assert.equal(empreinte(defaut), attendu);
  assert.equal(a([0, 1, 0], soleil, 1), defaut, 'tampon par défaut réutilisé');
  assert.equal(empreinte(t), attendu, 'sortie explicite conservée');
  assert.equal(empreinte(a(d, soleil, .55)), attendu);
  assert.equal(empreinte(b(d, soleil, .55)), attendu);
  assert.ok(distance(t, Array.from(a(d.map(x => x * 100), soleil.map(x => x * .01), .55))) < 1e-12);
  assert.deepEqual(Array.from(a({ x: d[0], y: d[1], z: d[2] }, soleil, .55)), t);
  assert.deepEqual(d, [.9, .3, -.35]);
  assert.deepEqual(soleil, [1, .14, .25]);
});
