import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-scroll.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-scroll.js' });
const tauxTestes = [8000, 11025, 22050, 44100, 48000, 96000, 192000];
const graines = [0, 1, 46, -17, 0xffffffff, 'bitume', ''];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random interdit"); }; Object.freeze(Math);', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-scroll', 'temoin']);
  const creer = contexte.BITUME.poste['son-scroll'].creer;
  assert.equal(typeof creer, 'function');
  return creer;
}

function verifier(son, taux, nombre, force) {
  const n = Math.round(taux * .005);
  const taille = Math.round((nombre - 1) * taux * .030) + n;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  for (const canal of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, taille);
    for (let k = 0; k < nombre; k++) {
      const debut = Math.round(k * taux * .030), fin = debut + n;
      assert.equal(canal[debut], 0);
      assert.equal(canal[fin - 1], 0);
      let somme = 0, pic = 0;
      for (let i = debut; i < fin; i++) {
        const x = canal[i];
        assert.ok(Number.isFinite(x));
        somme += x;
        pic = Math.max(pic, Math.abs(x));
      }
      assert.ok(Math.abs(somme / n) < 1e-8, 'composante continue par cran');
      assert.ok(pic < .9 && pic <= .220001 * force, 'crête bornée');
      if (force > 0) assert.ok(pic >= .19 * force, 'cran audible');
      const prochain = k + 1 < nombre ? Math.round((k + 1) * taux * .030) : taille;
      for (let i = fin; i < prochain; i++) assert.equal(canal[i], 0, 'silence entre crans');
    }
  }
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
}

test('son-scroll : module autonome, taille et options par défaut', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  verifier(creer(), 48000, 6, .65);
  const attendu = empreinte(creer());
  for (const o of [undefined, null, false, 0, 'scroll', {}, { taux: NaN, force: Infinity, variante: NaN, graine: null }]) {
    assert.equal(empreinte(creer(o)), attendu);
  }
  assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, ''), /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});

test('son-scroll : ticks de 5 ms, période de 30 ms, zéro DC et arrêt net', () => {
  const creer = charger();
  for (const taux of tauxTestes) for (const graine of graines) {
    verifier(creer({ taux, graine, force: 1, variante: 6 }), taux, 6, 1);
  }
  verifier(creer({ taux: 44100, variante: 1, force: .5 }), 44100, 1, .5);
  verifier(creer({ taux: 8000, variante: 1000, force: 2 }), 8000, 64, 1);
  verifier(creer({ taux: -1, variante: -1, force: 0 }), 8000, 1, 0);
});

test('son-scroll : amplitude proportionnelle à la vitesse, sens indifférent, silence à zéro', () => {
  const creer = charger();
  const o = { taux: 48000, graine: 'cran', variante: 4 };
  const plein = creer({ ...o, force: 1 });
  for (const force of [0, .1, .25, .5, .75]) {
    const son = creer({ ...o, force });
    verifier(son, 48000, 4, force);
    assert.equal(empreinte(son), empreinte(creer({ ...o, force: -force })));
    for (const cle of ['gauche', 'droite']) for (let i = 0; i < son[cle].length; i++) {
      assert.ok(Math.abs(son[cle][i] - force * plein[cle][i]) < 3e-8);
    }
  }
  assert.equal(empreinte(plein), empreinte(creer({ ...o, force: 99 })));
});

test('son-scroll : graines variées et déterminisme entre VM, sans mémoire partagée', () => {
  const creer = charger(), autre = charger();
  const empreintes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine, force: .8, taux: 44100, variante: 7 });
    const a = creer(o), attendu = empreinte(a);
    empreintes.add(attendu);
    creer({ graine: 555, force: .2 });
    assert.equal(empreinte(creer(o)), attendu);
    const b = autre(o);
    assert.equal(empreinte(b), attendu);
    a.gauche[0] = 123;
    assert.equal(empreinte(b), attendu);
    assert.equal(empreinte(creer(o)), attendu);
  }
  assert.equal(empreintes.size, graines.length);
});

test('son-scroll : coût inférieur à 60 ms par seconde de son', t => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    const o = { taux, graine: 46, force: 1, variante: 64 };
    for (let i = 0; i < 3; i++) creer(o);
    const mesures = [];
    for (let i = 0; i < 7; i++) {
      const debut = performance.now();
      const son = creer(o);
      mesures.push((performance.now() - debut) / (son.gauche.length / taux));
    }
    mesures.sort((a, b) => a - b);
    const mediane = mesures[3];
    t.diagnostic(`${taux} Hz : ${mediane.toFixed(2)} ms/s (médiane)`);
    assert.ok(mediane < 60, 'budget de synthèse');
  }
});
