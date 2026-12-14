import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';

const source = readFileSync(new URL('../src/poste/son-turbine.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-turbine.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    fetch: interdit('fetch'), require: interdit('require'),
    document: interdit('document'), Image: interdit('Image') },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-turbine', 'temoin']);
  return contexte.BITUME.poste['son-turbine'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifier(son, taux, force = 1) {
  for (const canal of [son.gauche, son.droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, taux * 8);
    let somme = 0, pic = 0, energie = 0, pasMax = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x));
      somme += x; energie += x * x; pic = Math.max(pic, Math.abs(x));
      if (i > 0 && (i < taux / 20 || i > canal.length - taux / 20))
        pasMax = Math.max(pasMax, Math.abs(x - canal[i - 1]));
    }
    assert.ok(pic < .9 && pic <= .871 * force);
    assert.ok(Math.abs(somme / canal.length) < 1e-7);
    if (force) assert.ok(energie / canal.length > .006 * force * force);
    assert.ok(Math.abs(canal[0] - canal[canal.length - 1]) <= pasMax + 1e-6,
      'le raccord ne doit pas produire de saut anormal');
  }
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
}
// Fréquence dominante mesurée par projection sinusoïdale fenêtrée.
function dominante(canal, taux, temps, min, max) {
  const n = Math.round(taux * .08), debut = Math.round(temps * taux - n / 2);
  let freq = 0, pic = -1;
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = canal[debut + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (n - 1)));
  for (let f = min; f <= max; f += 10) {
    const c = 2 * Math.cos(2 * Math.PI * f / taux);
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const y = x[i] + c * a - b; b = a; a = y; }
    const e = a * a + b * b - c * a * b;
    if (e > pic) { pic = e; freq = f; }
  }
  return freq;
}

test('son-turbine : registre autonome et budget source', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  charger();
  assert.doesNotMatch(source, /Math\.random\s*\(|\bDate\s*\(|\b(?:fetch|require|importScripts)\s*\(/);
});
test('son-turbine : durée, amplitudes, continuité et absence de composante continue', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000]) {
    for (const graine of [0, 149, 'turbo']) verifier(creer({ taux, graine }), taux);
  }
});
test('son-turbine : montée du sifflement de 200 Hz à 3 kHz et retour', () => {
  const taux = 22050, creer = charger();
  const { gauche } = creer({ taux, graine: 149 });
  const f = [.08, 2, 4, 5.65, 7.92].map(t => dominante(gauche, taux, t, 100, 3200));
  assert.ok(f[0] >= 180 && f[0] <= 230, f.join(', '));
  assert.ok(f[0] < f[1] && f[1] < f[2] && f[2] < f[3], f.join(', '));
  assert.ok(f[3] >= 2900 && f[3] <= 3050, f.join(', '));
  assert.ok(f[4] >= 180 && f[4] <= 250, f.join(', '));
});
test('son-turbine : déterminisme inter-VM, graine et variante', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 8000, graine: 'turbo', variante: 2, force: .7 });
  const x = a(o), ref = empreinte(x);
  assert.notEqual(ref, empreinte(a({ ...o, graine: 1 })));
  assert.notEqual(ref, empreinte(a({ ...o, variante: 3 })));
  assert.equal(ref, empreinte(a(o)));
  assert.equal(ref, empreinte(b(o)));
  x.gauche[0] = 100;
  assert.equal(ref, empreinte(a(o)));
});
test('son-turbine : force, silence et entrées hors domaine', () => {
  const creer = charger(), taux = 8000;
  const a = creer({ taux }), b = creer({ taux, force: .25 });
  verifier(b, taux, .25);
  for (let i = 0; i < a.gauche.length; i++) assert.equal(b.gauche[i], a.gauche[i] * .25);
  verifier(creer({ taux, force: -1 }), taux, 0);
  assert.equal(empreinte(creer({ taux, force: 8 })), empreinte(a));
  assert.equal(empreinte(creer({ taux, force: NaN, graine: Infinity, variante: null })), empreinte(a));
  assert.equal(creer({ taux: NaN, force: 0 }).gauche.length, 48000 * 8);
});
test('son-turbine : synthèse temps réel à 48 kHz', () => {
  // Mesure directe, sans coût des assertions par échantillon ou du bac VM.
  const contexte = { BITUME: {} };
  script.runInNewContext(contexte);
  const creer = contexte.BITUME.poste['son-turbine'].creer;
  creer({ taux: 48000 });
  const mesures = [];
  for (let i = 0; i < 3; i++) {
    const debut = performance.now();
    creer({ taux: 48000, graine: i });
    mesures.push((performance.now() - debut) / 8);
  }
  assert.ok(Math.min(...mesures) < 60, mesures.join(', ') + ' ms/s');
});
