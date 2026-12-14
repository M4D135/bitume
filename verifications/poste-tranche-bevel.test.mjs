import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/tranche-bevel.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/tranche-bevel.js' });
const face = Object.freeze([0, 0, 1]), bord = Object.freeze([1, 0, 0]);
const vue = face, lumiere = Object.freeze([1, 0, 1]);
const proche = (a, b, eps = 1e-10) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const empreinte = x => createHash('sha256').update(JSON.stringify(Array.from(x))).digest('hex');

function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, Image: interdit, require: interdit,
    performance: Object.freeze({ now: interdit }) }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['temoin', 'tranche-bevel']);
  return contexte.BITUME.poste['tranche-bevel'];
}

test('tranche : contrat autonome, taille et tampon explicite', () => {
  const poste = charger(), a = poste.creer(), b = poste.creer();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.ok(Object.isFrozen(a.parametres));
  assert.notEqual(a.sortie, b.sortie);
  assert.equal(a.sortie.length, 10);
  assert.equal(poste.evaluer(a.parametres, .001, face, bord, lumiere, vue, a.sortie), a.sortie);
  assert.equal(b.sortie.every(x => x === 0), true);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random/);
  // Chemin par échantillon : pas de création de tableau, objet, closure ou chaîne.
  const chaud = code.slice(code.indexOf('function evaluer'), code.indexOf("B.poste['tranche-bevel']"));
  assert.doesNotMatch(chaud, /\bnew\b|=>|\bfunction\s+(?!evaluer)|\b(?:map|slice|filter|concat|from|push)\s*\(/);
});

test('tranche : largeur 1 à 3 mm, chanfrein 45° et raccords', () => {
  const poste = charger();
  for (const [largeur, attendu] of [[-.1, .001], [.001, .001], [.002, .002], [.003, .003], [1, .003], [NaN, .002]]) {
    const { parametres: p, sortie: s } = poste.creer({ largeur });
    proche(p.largeur, attendu);
    const lire = d => poste.evaluer(p, d, face, bord, lumiere, vue, s);
    lire(0); proche(s[0], 1); proche(s[2], 0); proche(s[7], 1);
    lire(attendu * .5); proche(s[0], Math.SQRT1_2); proche(s[2], Math.SQRT1_2);
    lire(attendu); proche(s[0], 0); proche(s[2], 1); proche(s[7], 0);
    const hash = empreinte(s); lire(attendu * 10); assert.equal(empreinte(s), hash);
    lire(-.0001); proche(s[5], 0); proche(s[6], 0); proche(s[7], 0); proche(s[9], 0);
    let dernier = 1;
    for (let i = 0; i <= 200; i++) {
      lire(attendu * i / 200);
      assert.ok(s[0] <= dernier + 1e-12); dernier = s[0];
      proche(Math.hypot(s[0], s[1], s[2]), 1);
    }
  }
});

test('tranche : incidence, orientation directionnelle et pas de lumière arrière', () => {
  const poste = charger(), { parametres: p, sortie: s } = poste.creer();
  const lire = (l, v = vue, d = .001) => poste.evaluer(p, d, face, bord, l, v, s);
  lire([1, 0, 1]); proche(s[3], 1); proche(s[4], 0, 3e-8); assert.ok(s[5] > 0);
  lire([0, 1, 0]); proche(s[3], 0); proche(s[4], Math.PI / 2); proche(s[6], 0);
  lire([-1, 0, -1]); proche(s[4], Math.PI, 3e-8); proche(s[5], 0); proche(s[6], 0);
  lire(lumiere, [-1, 0, -1]); proche(s[6], 0);
  lire([1, 0, 0]); const eclaire = s[6]; lire([-1, 0, 0]); assert.ok(eclaire > s[6]);
});

test('tranche : lobe spéculaire GGX élargi et raccord sans rupture', () => {
  const poste = charger(), { parametres: p, sortie: s } = poste.creer({ f0: .08, f0Bord: .08 });
  // Comparaison à repère optique identique : normale de face ou du chanfrein.
  function lobe(d, angleNormal, angleLumiere) {
    const l = [Math.sin(angleNormal + angleLumiere), 0, Math.cos(angleNormal + angleLumiere)];
    const v = [Math.sin(angleNormal), 0, Math.cos(angleNormal)];
    poste.evaluer(p, d, face, bord, l, v, s);
    return s[6];
  }
  const picFace = lobe(.004, 0, 0), aileFace = lobe(.004, 0, .35);
  const picBord = lobe(.001, Math.PI / 4, 0), aileBord = lobe(.001, Math.PI / 4, .35);
  assert.ok(aileBord / picBord > aileFace / picFace);
  assert.ok(picBord > 0 && aileBord > 0);
  assert.ok(p.rugositeBord > p.rugosite);
  for (const d of [p.largeur * .22, p.largeur * .55, p.largeur * .62, p.largeur]) {
    const a = Array.from(poste.evaluer(p, d - 1e-10, face, bord, lumiere, vue, s));
    poste.evaluer(p, d + 1e-10, face, bord, lumiere, vue, s);
    a.forEach((v, i) => proche(v, s[i], 1e-5));
  }
});

test('tranche : entrées dégénérées, normales unitaires, valeurs HDR finies', () => {
  const poste = charger();
  const { parametres: p, sortie: s } = poste.creer({ largeur: Infinity, rugosite: NaN, f0: -1 });
  const vecteurs = [undefined, null, [], [0, 0, 0], [NaN, Infinity, -Infinity],
    [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 2, 3], [1e308, 1e308, 1e308], [-1e-30, 0, 0]];
  for (const f of vecteurs) for (const b of vecteurs) for (const l of vecteurs) {
    for (const d of [NaN, Infinity, -.1, 0, .001, .002, .003]) {
      poste.evaluer(p, d, f, b, l, vue, s);
      assert.ok(s.every(Number.isFinite)); proche(Math.hypot(s[0], s[1], s[2]), 1);
      assert.ok(s[4] >= 0 && s[4] <= Math.PI && s[5] >= 0 && s[6] >= 0);
      assert.ok(s[7] >= 0 && s[7] <= 1 && s[8] >= .08 && s[8] <= .85);
    }
  }
});

test('tranche : déterminisme intercalé et indépendance de deux VM', () => {
  const a = charger(), b = charger(), options = Object.freeze({ largeur: .0027, rugosite: .22 });
  const A = a.creer(options), B = b.creer(options);
  const calc = (poste, etat) => poste.evaluer(etat.parametres, .0013, face, bord, lumiere, vue, etat.sortie);
  const hash = empreinte(calc(a, A));
  for (let i = 0; i < 1000; i++) a.evaluer(A.parametres, i / 100000, face, bord, [0, 1, 0], vue, A.sortie);
  assert.equal(empreinte(calc(a, A)), hash);
  assert.equal(empreinte(calc(b, B)), hash);
});
