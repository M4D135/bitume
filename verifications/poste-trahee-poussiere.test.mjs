import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/trahee-poussiere.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/trahee-poussiere.js' });
const empreinte = a => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit, fetch: interdit, Image: interdit, require: interdit, setTimeout: interdit },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['temoin', 'trahee-poussiere']);
  return contexte.BITUME.poste['trahee-poussiere'];
}
const pose = { x: 0, y: 0, z: 0, cap: 0 };
function rouler(p, e, sol, hz = 60, secondes = 3, v = 20, h = 0, g = 1) {
  const q = { ...pose };
  for (let i = 1; i <= hz * secondes; i++) {
    q.x = i / hz * v;
    p.mettreAJour(e, 1 / hz, q, v, sol, h, g);
  }
  return e;
}
function verifier(p, e, solY = 0) {
  assert.ok(e.nombre <= e.capacite);
  assert.ok(e.nombre <= 2 * p.MAX_DEBIT * p.VIE + 2);
  for (let i = 0; i < e.nombre; i++) {
    const k = i * p.STRIDE, a = e.particules;
    for (let j = 0; j < p.STRIDE; j++) assert.ok(Number.isFinite(a[k + j]));
    assert.ok(a[k + 3] >= .01 - 1e-8 && a[k + 3] <= .03 + 1e-8);
    assert.ok(a[k + 4] >= a[k + 3] && a[k + 4] <= .053);
    assert.ok(a[k + 1] >= solY + a[k + 3] / 2 - 1e-6);
    for (let j = 5; j <= 8; j++) assert.ok(a[k + j] >= 0 && a[k + j] <= 1);
  }
}

test('module autonome, taille et constantes', () => {
  const p = charger();
  assert.equal(p.VIE, 2); assert.equal(p.STRIDE, 10);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
test('densité et couleurs par sol, humidité et vitesse', () => {
  const p = charger(), sols = ['sable', 'terre', 'gravier', 'herbe', 'boue', 'asphalte'];
  let precedent = Infinity, couleur = new Set();
  for (const sol of sols) {
    const e = rouler(p, p.creer(), sol); verifier(p, e);
    assert.ok(e.nombre > 0 && e.nombre < precedent, sol); precedent = e.nombre;
    couleur.add(Array.from(e.particules.slice(5, 8)).join(','));
    assert.ok(p.densite(sol, .5) < p.densite(sol, 0));
    assert.equal(p.densite(sol, 1), 0);
    assert.equal(p.debit(0, sol), 0);
    assert.ok(p.debit(10, sol, 0, 1) > p.debit(2, sol, 0, 1));
  }
  assert.equal(couleur.size, sols.length);
  assert.equal(rouler(p, p.creer(), 'sable', 60, 3, 20, 1).nombre, 0);
});
test('deux roues, coordonnées monde et surfaces indépendantes', () => {
  const p = charger(), e = p.creer();
  const q = { x: 10, y: 2, z: 4, cap: Math.PI / 2, voie: 1.5, recul: 1.2,
    solGauche: 'sable', solDroite: 'asphalte' };
  p.mettreAJour(e, .1, q, 20, 'terre', 0, 1); verifier(p, e, 2);
  let gauche = 0, droite = 0;
  for (let k = 0; k < e.nombre * p.STRIDE; k += p.STRIDE) {
    assert.ok(e.particules[k + 2] < q.z);
    if (e.particules[k] > q.x) gauche++; else droite++;
  }
  assert.ok(gauche > 10 * droite && droite > 0);
  const n = e.nombre;
  p.mettreAJour(e, .05, { ...q, x: 100, auSol: false }, 20, 'sable');
  assert.equal(e.nombre, n);
  assert.ok(e.particules[0] < 20, 'les grains restent dans le monde');
});
test('fondu continu et disparition au plus tard à deux secondes', () => {
  const p = charger(), e = p.creer({ capacite: 1 });
  p.mettreAJour(e, .2, pose, 20, 'sable', 0, 1);
  const t = e.donnees[0], a = new Float32Array(p.STRIDE);
  assert.equal(p.evaluer(e, t, a), 1); assert.equal(a[8], 0);
  p.evaluer(e, t + .1, a); const sommet = a[8]; assert.ok(sommet > 0);
  p.evaluer(e, t + 1.9, a); assert.ok(a[8] < sommet * .05);
  assert.equal(p.evaluer(e, t + 2, a), 0);
  p.mettreAJour(e, 2, pose, 0, 'sable'); assert.equal(e.nombre, 0);
});
test('déterminisme, indépendance de la cadence et de la graine', () => {
  const p = charger(), q = charger();
  for (const graine of [0, 46, -1, 0xffffffff, 'poussière']) {
    const a = rouler(p, p.creer({ graine }), 'terre'), b = rouler(q, q.creer({ graine }), 'terre');
    assert.equal(empreinte(a.particules), empreinte(b.particules));
    const c = rouler(p, p.creer({ graine }), 'terre', 30);
    assert.ok(Math.abs(a.nombre - c.nombre) <= 2);
    const moy = e => { let s = 0; for (let i = 0; i < e.nombre; i++) s += e.particules[i * p.STRIDE]; return s / e.nombre; };
    assert.ok(Math.abs(moy(a) - moy(c)) < .05);
  }
  assert.notEqual(empreinte(rouler(p, p.creer({ graine: 1 }), 'terre').particules),
    empreinte(rouler(p, p.creer({ graine: 2 }), 'terre').particules));
});
test('réserve bornée, tampons stables et évaluation sans modifier les entrées', () => {
  const p = charger(), e = p.creer({ capacite: 17 });
  const { particules, donnees, restes, series, calendrier } = e;
  for (let i = 0; i < 100; i++) p.mettreAJour(e, .03, pose, 40, 'sable', 0, 1);
  assert.equal(e.nombre, 17); verifier(p, e);
  for (const [k, a] of Object.entries({ particules, donnees, restes, series, calendrier })) assert.equal(e[k], a);
  const avant = empreinte(donnees), out = new Float32Array(2 * p.STRIDE);
  assert.equal(p.evaluer(e, e.temps, out), 2); assert.equal(empreinte(donnees), avant);
  p.reinitialiser(e); assert.equal(e.nombre, 0); assert.equal(e.particules, particules);
  assert.ok(particules.every(x => x === 0));
});
test('entrées non finies, pause longue et saisons non applicables', () => {
  const p = charger();
  for (const graine of [undefined, NaN, Infinity, null, {}, '']) {
    const e = p.creer({ graine, capacite: NaN });
    p.mettreAJour(e, NaN, pose, 15, 'terre'); assert.equal(e.nombre, 0);
    p.mettreAJour(e, 1, { ...pose, y: NaN }, 20, 'terre'); assert.equal(e.nombre, 0);
    p.mettreAJour(e, 1, pose, NaN, 'terre', NaN, Infinity, NaN, Infinity); assert.equal(e.nombre, 0);
    p.mettreAJour(e, 60, pose, 40, 'sable', NaN, 1); verifier(p, e);
    assert.ok(e.nombre > 0 && e.nombre <= 3600);
    p.mettreAJour(e, 2.01, pose, 0, 'terre'); assert.equal(e.nombre, 0);
  }
  const traces = ['printemps', 'ete', 'automne', 'hiver'].map(saison =>
    empreinte(rouler(p, p.creer({ graine: 155, saison }), 'terre').particules));
  assert.equal(new Set(traces).size, 1, 'effet non végétal : humidité et sol explicites');
});
