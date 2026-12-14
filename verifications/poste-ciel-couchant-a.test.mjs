import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'ciel-couchant-a';
const source = readFileSync(new URL('../src/poste/ciel-couchant-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/ciel-couchant-a.js' });
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const direction = (az, h) => [Math.cos(h) * Math.cos(az), Math.sin(h), Math.cos(h) * Math.sin(az)];
const soleil = Object.freeze(direction(.55, .23));
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
const luminance = a => .2126 * a[0] + .7152 * a[1] + .0722 * a[2];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, poste: contexte.BITUME.poste[nom] };
}
function verifier(rgb) {
  assert.equal(rgb.length, 3);
  for (const canal of rgb) assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1, 'RVB linéaire borné');
}

test('module autonome, taille et registre', () => {
  const { contexte, poste } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.equal(typeof poste.couleur, 'function');
  assert.equal(typeof poste.creer, 'function');
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('sphère entière, plusieurs soleils, couvertures, bornes et entrées dégradées', () => {
  const { poste } = charger();
  const evaluer = poste.creer().couleur;
  for (const s of [soleil, [0, 1, 0], [0, -1, 0], [-1, 0, 0], [0, 0, -1]]) {
    for (const c of [0, .1, .35, .65, 1]) for (let j = 0; j <= 32; j++) for (let i = 0; i < 96; i++) {
      verifier(evaluer(direction(i * Math.PI / 48, (j / 32 - .5) * Math.PI), s, c));
    }
  }
  for (const v of [undefined, null, [], {}, [0, 0, 0], [NaN, Infinity, -Infinity], [1e308, -1e308, 1e308], [1e-320, 0, 0]]) {
    for (const c of [NaN, Infinity, -Infinity, -10, 10, undefined, null]) verifier(poste.couleur(v, v, c));
  }
  assert.equal(ecart(poste.couleur(soleil, soleil, -1), poste.couleur(soleil, soleil, 0)), 0);
  assert.equal(ecart(poste.couleur(soleil, soleil, 2), poste.couleur(soleil, soleil, 1)), 0);
});

test('continuité de direction et de couverture, horizon, pôles et raccord azimutal', () => {
  const { poste } = charger();
  const eps = 1e-6;
  for (const c of [0, .3, .7, 1]) for (let j = 0; j <= 32; j++) for (let i = 0; i < 48; i++) {
    const az = i * Math.PI / 24, h = (j / 32 - .5) * Math.PI;
    const a = poste.couleur(direction(az, h), soleil, c);
    assert.ok(ecart(a, poste.couleur(direction(az + eps, h + eps), soleil, c)) < .001);
    assert.ok(ecart(a, poste.couleur(direction(az, h), soleil, c + eps)) < .001);
    assert.ok(ecart(a, poste.couleur(direction(az, h), direction(.55 + eps, .23 + eps), c)) < .001);
  }
  for (const h of [-.35, 0, .075, .30, .64, Math.PI / 2]) {
    assert.ok(ecart(poste.couleur(direction(-eps, h), soleil, .8), poste.couleur(direction(2 * Math.PI + eps, h), soleil, .8)) < .001);
  }
});

test('palette automnale, horizon chaud, halo crème et nuages non uniformes', () => {
  const { poste } = charger();
  const zenith = poste.couleur([0, 1, 0], soleil, 0);
  const horizon = poste.couleur(direction(.55, 0), soleil, 0);
  const coeur = poste.couleur(soleil, soleil, 0);
  const oppose = poste.couleur(direction(.55 + Math.PI, .23), soleil, 0);
  assert.ok(zenith[0] > zenith[1] && zenith[1] > zenith[2] && zenith[0] - zenith[2] < .05);
  assert.ok(horizon[0] > horizon[1] * 1.25 && horizon[1] > horizon[2] * 1.25);
  assert.ok(coeur[0] > .85 && coeur[1] > .75 && coeur[2] > .6);
  assert.ok(luminance(coeur) > luminance(oppose) * 2);
  let differences = 0, min = 1, max = 0;
  for (let i = 0; i < 180; i++) {
    const d = direction(i * Math.PI / 90, .22);
    const a = poste.couleur(d, soleil, 0), b = poste.couleur(d, soleil, .9);
    const e = ecart(a, b);
    if (e > .02) differences++;
    min = Math.min(min, e); max = Math.max(max, e);
  }
  assert.ok(differences > 60 && max - min > .08, 'relief et densité visibles');
  assert.equal(ecart(zenith, poste.couleur([0, 1, 0], soleil, 1)), 0, 'nuages bas, pas de texture au zénith');
});

test('déterminisme, normalisation, vecteurs objets, absence de mutation des entrées', () => {
  const a = charger().poste, b = charger().poste;
  const d = Object.freeze(direction(-.57, .26));
  const attendu = empreinte(a.couleur(d, soleil, .62));
  a.couleur([1, 0, 0], [0, 0, 1], 1);
  assert.equal(empreinte(a.couleur(d, soleil, .62)), attendu);
  assert.equal(empreinte(b.couleur(d, soleil, .62)), attendu);
  assert.ok(ecart(a.couleur(d, soleil, .62), a.couleur(d.map(x => x * 50), soleil.map(x => x * .02), .62)) < 1e-12);
  assert.equal(empreinte(a.couleur({ x: d[0], y: d[1], z: d[2] }, { x: soleil[0], y: soleil[1], z: soleil[2] }, .62)), attendu);
  const copie = a.couleur(d, soleil, .62); copie[0] = 123;
  assert.equal(empreinte(a.couleur(d, soleil, .62)), attendu);
});

test('tampon explicite et instance réutilisable : aucune allocation de résultat par appel', () => {
  const { poste } = charger();
  const instance = poste.creer(), autre = poste.creer();
  const tampon = new Float64Array(3), sortie = instance.couleur(soleil, soleil, .4);
  assert.notEqual(sortie, autre.couleur(soleil, soleil, .4));
  for (let i = 0; i < 256; i++) {
    const d = direction(i * .05, .2), c = i / 255;
    const attendu = poste.couleur(d, soleil, c);
    assert.equal(instance.couleur(d, soleil, c), sortie);
    assert.equal(poste.couleur(d, soleil, c, tampon), tampon);
    assert.equal(ecart(sortie, attendu), 0);
    assert.equal(ecart(tampon, attendu), 0);
  }
});
