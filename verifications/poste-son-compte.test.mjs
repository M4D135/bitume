import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-compte.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-compte.js' });

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin }, Math: Object.freeze(math),
    Date: interdit('Date'), fetch: interdit('fetch'), require: interdit('require'),
    Float32Array, performance: Object.freeze({ now: interdit('performance.now') }),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-compte', 'temoin']);
  return contexte.BITUME.poste['son-compte'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function verifier(son, taux) {
  const { gauche, droite } = son;
  const court = Math.round(.15 * taux), long = Math.round(.6 * taux);
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.equal(gauche.length, 5 * taux + long);
  assert.equal(droite.length, gauche.length);
  assert.notEqual(gauche.buffer, droite.buffer);
  let crete = 0, somme = 0;
  for (let i = 0; i < gauche.length; i++) {
    const v = gauche[i];
    assert.ok(Number.isFinite(v) && Math.abs(v) < .9);
    assert.equal(v, droite[i]);
    crete = Math.max(crete, Math.abs(v));
    somme += v;
  }
  assert.ok(crete > .69 && crete <= .701);
  assert.ok(Math.abs(somme / gauche.length) < 1e-10);
  for (let b = 0; b < 6; b++) {
    const debut = b * taux, n = b === 5 ? long : court;
    const hz = b === 5 ? 800 : 600, gain = b === 5 ? .70 : .55;
    assert.equal(gauche[debut], 0);
    assert.equal(gauche[debut + n - 1], 0);
    assert.ok(Math.abs(gauche[debut + 1]) < .001);
    for (let i = 0; i < n; i++) {
      const v = gauche[debut + i];
      assert.ok(Math.abs(v + gauche[debut + n - 1 - i]) < 1e-12);
      if (b < 5) assert.equal(v, gauche[i]);
      // Le plateau est une sinusoïde pure, à la phase centrale attendue.
      if (i >= .03 * taux && i < n - .03 * taux) {
        const attendu = gain * Math.sin(2 * Math.PI * hz / taux * (i - (n - 1) / 2));
        assert.ok(Math.abs(v - attendu) < 1e-6);
      }
    }
    if (b < 5) for (let i = debut + court; i < (b + 1) * taux; i++) assert.equal(gauche[i], 0);
  }
}

test('son-compte : registre autonome et taille', () => {
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|require|Date)\b|Math\s*\.\s*random/);
});

test('son-compte : cadence, durée, sinus, silences, crête et DC', () => {
  const creer = charger();
  for (const taux of [8000, 22051, 44100, 48000, 96000, 192000]) verifier(creer({ taux }), taux);
});

test('son-compte : déterminisme, repli et isolation', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 44100, force: .5, graine: 'ambre', variante: 2 });
  const a = creer(options), b = creer(options), hash = empreinte(b);
  a.gauche[10] = 123;
  a.droite[11] = 456;
  creer({ taux: 8000, force: 0 });
  assert.equal(empreinte(b), hash);
  assert.equal(empreinte(creer(options)), hash);
  assert.equal(empreinte(autre(options)), hash);
  assert.equal(empreinte(creer({ ...options, graine: 99, variante: 1 })), hash);
  const defaut = empreinte(creer());
  for (const o of [null, {}, false, { taux: NaN }, { taux: Infinity }, { taux: -1 }, { taux: 1e20 }, { force: NaN }]) {
    assert.equal(empreinte(creer(o)), defaut);
  }
  assert.equal(empreinte(creer({ force: 2 })), defaut);
  for (const force of [0, -1]) {
    const { gauche, droite } = creer({ force });
    assert.ok(gauche.every(v => v === 0) && droite.every(v => v === 0));
  }
  const plein = creer({ taux: 8000 }).gauche, demi = creer({ taux: 8000, force: .5 }).gauche;
  for (let i = 0; i < plein.length; i++) assert.equal(demi[i], plein[i] * .5);
});

test('son-compte : budget CPU inférieur à 60 ms par seconde de son', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    creer({ taux });
    const mesures = [];
    for (let i = 0; i < 5; i++) {
      const t = performance.now();
      const son = creer({ taux });
      mesures.push((performance.now() - t) / (son.gauche.length / taux));
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[2] < 60, taux + ' Hz : ' + mesures[2] + ' ms/s');
  }
});
