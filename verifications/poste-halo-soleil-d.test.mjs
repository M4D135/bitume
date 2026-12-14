import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halo-soleil-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/halo-soleil-d.js' });
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const nom = 'halo-soleil-d';
const noir = [0, 0, 0];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, effet: contexte.BITUME.poste[nom] };
}
const { contexte, effet } = charger();
const { profil, scintille } = effet;
const deg = a => a * Math.PI / 180;

function verifier(rgb) {
  assert.equal(rgb.length, 3);
  for (const x of rgb) assert.ok(Number.isFinite(x) && x >= 0 && x <= 1, 'RGB linéaire borné : ' + x);
  assert.ok(rgb[0] >= rgb[1] && rgb[1] >= rgb[2], 'teinte chaude, sans inversion');
}

test('halo solaire : registre isolé, autonomie et budget de source', () => {
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.deepEqual(Object.keys(effet).sort(), ['profil', 'scintille']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
});

test('halo solaire : RGB finis, bornés et décroissants sur tout le domaine', () => {
  const sortie = [0, 0, 0];
  for (const h of [-Math.PI / 2, -.045, -.04, -.015, 0, .018, .08, .12, .3, .65, Math.PI / 2]) {
    let avant = [1, 1, 1], avantExact = [1, 1, 1];
    for (let i = 0; i <= 8000; i++) {
      const a = i * .7 / 8000;
      const rgb = profil(a, h);
      assert.equal(profil(a, h, sortie), sortie);
      verifier(rgb); verifier(sortie);
      for (let c = 0; c < 3; c++) {
        assert.ok(rgb[c] <= avant[c] + 1e-12, 'pas d’anneau');
        assert.ok(sortie[c] <= avantExact[c] + 1e-12, 'pas d’anneau analytique');
        assert.ok(Math.abs(rgb[c] - sortie[c]) < .025, 'table proche du profil continu');
        avantExact[c] = sortie[c];
      }
      avant = rgb;
      assert.equal(profil(-a, h), rgb, 'symétrie angulaire');
    }
  }
});

test('halo solaire : disque de taille solaire, épaule dorée, extinction douce', () => {
  const h = deg(7), exact = a => profil(a, h, [0, 0, 0]);
  const centre = exact(0), bord = exact(deg(.27)), epaule = exact(deg(2)), voile = exact(deg(10));
  assert.ok(centre[0] >= .98 && centre[2] > .60);
  assert.ok(bord[0] > .45 && bord[0] < .85);
  assert.ok(epaule[0] > .10 && epaule[0] < .25 && epaule[0] > 2 * epaule[2]);
  assert.ok(voile[0] > .015 && voile[0] < .05);
  assert.deepEqual(Array.from(exact(.56)), noir);
  assert.ok(exact(.5599)[0] < 1e-7);
  const bas = profil(deg(2), deg(4)), haut = profil(deg(2), deg(40));
  assert.ok(bas[0] > haut[0]);
  assert.ok(bas[2] / bas[0] < haut[2] / haut[0], 'soleil bas plus chaud');
  assert.deepEqual(Array.from(profil(0, -.045)), noir);
  assert.ok(profil(0, -.04)[0] < .03 && profil(0, 0)[0] < profil(0, .018)[0]);
});

test('halo solaire : valeurs hors domaine sans NaN', () => {
  const invalides = [NaN, Infinity, -Infinity, undefined, null, {}, '', '0', 1n];
  const sortie = [0, 0, 0];
  for (const x of invalides) {
    assert.deepEqual(Array.from(profil(x, .12)), noir);
    assert.deepEqual(Array.from(profil(0, x)), noir);
    assert.deepEqual(Array.from(profil(x, .12, sortie)), noir);
    assert.deepEqual(Array.from(profil(0, x, sortie)), noir);
    assert.equal(scintille(x), scintille(0));
  }
  for (const x of [-Number.MAX_VALUE, Number.MAX_VALUE]) {
    verifier(profil(0, x)); verifier(profil(x, .12));
    assert.ok(scintille(x) >= .89 && scintille(x) <= 1);
  }
});

test('halo solaire : scintillement lent, borné, non constant', () => {
  let min = 1, max = 0, avant = scintille(-600);
  for (let i = 1; i <= 120000; i++) {
    const gain = scintille(-600 + i / 100);
    assert.ok(Number.isFinite(gain) && gain >= .89 && gain <= 1);
    assert.ok(Math.abs(gain - avant) <= .00043, 'pente inférieure à 0,043/s');
    min = Math.min(min, gain); max = Math.max(max, gain); avant = gain;
  }
  assert.ok(max - min > .07 && max - min <= .11);
});

test('halo solaire : appels purs, références immuables et tampon réutilisable', () => {
  const autre = charger().effet;
  const valeurs = [[0, .12], [.00465, .05], [.02, .2], [.4, .45], [.1, -.02]];
  const attendu = empreinte(valeurs.map(([a, h]) => [profil(a, h), scintille(a * 80)]));
  for (const [a, h] of valeurs) {
    const rgb = profil(a, h);
    assert.ok(Object.isFrozen(rgb));
    assert.throws(() => { rgb[0] = 123; }, TypeError);
    profil(.17, -.02); scintille(456.7);
    assert.equal(profil(a, h), rgb, 'même tableau, pas d’allocation');
    const tampon = new Float64Array(3);
    assert.equal(profil(a, h, tampon), tampon);
    assert.deepEqual(Array.from(tampon), Array.from(autre.profil(a, h, [0, 0, 0])));
  }
  assert.equal(empreinte(valeurs.map(([a, h]) => [profil(a, h), scintille(a * 80)])), attendu);
  assert.equal(empreinte(valeurs.map(([a, h]) => [autre.profil(a, h), autre.scintille(a * 80)])), attendu);
});
