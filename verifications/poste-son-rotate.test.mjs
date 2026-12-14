import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-rotate.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-rotate.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array, Float64Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: { now: interdit('performance.now') }, crypto: { getRandomValues: interdit('crypto') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), document: undefined, window: undefined, require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['son-rotate'].creer };
}

function verifier(son, taux, crans) {
  const { gauche, droite } = son;
  const n = Math.round(.008 * taux);
  let crete = 0;
  for (const voie of [gauche, droite]) {
    assert.ok(voie instanceof Float32Array);
    assert.equal(voie.length, taux, 'une seconde');
    let position = 0, moyenne = 0;
    for (let k = 0; k < crans; k++) {
      const debut = Math.floor(k * taux / crans);
      while (position < debut) assert.equal(voie[position++], 0, 'silence entre crans');
      assert.equal(voie[debut], 0);
      assert.equal(voie[debut + n - 1], 0);
      let dc = 0, energie = 0;
      for (; position < debut + n; position++) {
        const v = voie[position];
        assert.ok(Number.isFinite(v));
        crete = Math.max(crete, Math.abs(v));
        dc += v; energie += v * v;
      }
      assert.ok(energie > .0001, 'cran audible');
      assert.ok(Math.abs(dc / n) < 1e-8, 'pas de composante continue par cran');
      moyenne += dc;
    }
    while (position < taux) assert.equal(voie[position++], 0, 'silence final');
    assert.ok(Math.abs(moyenne / taux) < 1e-9);
    assert.equal(voie[0], voie[taux - 1], 'jonction de boucle nulle');
  }
  assert.ok(crete < .9, 'crête ' + crete);
  if (crans) assert.notDeepEqual(gauche, droite, 'stéréo non dupliquée');
  assert.notEqual(gauche.buffer, droite.buffer);
  return crete;
}

// Recherche du maximum spectral sur le premier cran, sans supposer la phase.
function hauteur(son, taux) {
  let max = -1, resultat = 0;
  const n = Math.round(.008 * taux);
  for (let f = 750; f <= 3150; f += 25) {
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * f * i / taux;
      x += son.gauche[i] * Math.cos(a); y += son.gauche[i] * Math.sin(a);
    }
    const p = x * x + y * y;
    if (p > max) { max = p; resultat = f; }
  }
  return resultat;
}

test('son-rotate : module autonome et registre préservé', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-rotate', 'temoin']);
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.deepEqual(Object.keys(creer()).sort(), ['droite', 'gauche']);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('son-rotate : durée, espacement, 8 ms, crête, DC et boucle sur 5 taux', () => {
  const { creer } = charger();
  let crete = 0;
  for (const taux of [8000, 22050, 44100, 48000, 192000]) {
    for (const force of [0, .001, .1, .5, .99, 1, 3]) {
      for (const graine of [0, 46, -17, 'molette']) {
        const crans = force === 0 ? 0 : Math.max(1, Math.round(30 * Math.min(1, force)));
        crete = Math.max(crete, verifier(creer({ taux, force, graine }), taux, crans));
      }
    }
  }
  console.log('Crête maximale mesurée :', crete.toFixed(6));
});

test('son-rotate : montée du pitch avec la vitesse, sans dépasser Nyquist', () => {
  const { creer } = charger();
  for (const taux of [8000, 44100, 48000, 96000]) {
    for (const graine of [0, 46, 'molette']) {
      let precedent = 0;
      for (const force of [.05, .25, .5, .75, 1]) {
        const f = hauteur(creer({ taux, graine, force }), taux);
        assert.ok(f > precedent + 150, 'pitch croissant : ' + f + ' Hz');
        assert.ok(f < taux / 2);
        precedent = f;
      }
    }
  }
});

test('son-rotate : défauts, bornes et entrées non finies', () => {
  const { creer } = charger();
  const defaut = empreinte(creer());
  for (const o of [undefined, null, false, 0, 'molette', {}, { taux: NaN, force: Infinity, graine: NaN, variante: NaN }]) {
    assert.equal(empreinte(creer(o)), defaut);
  }
  verifier(creer({ taux: -1, force: -3 }), 8000, 0);
  verifier(creer({ taux: 1e12, force: 10 }), 192000, 30);
  verifier(creer({ taux: 44100.4, force: .5 }), 44100, 15);
});

test('son-rotate : déterminisme, variantes et isolation des tableaux', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 44100, graine: 'molette', force: .5, variante: 'acier' });
  const premier = a.creer(o), attendu = empreinte(premier);
  assert.notEqual(empreinte(a.creer({ ...o, variante: 'cuivre' })), attendu);
  assert.notEqual(empreinte(a.creer({ ...o, graine: 47 })), attendu);
  assert.equal(empreinte(a.creer(o)), attendu);
  assert.equal(empreinte(b.creer(o)), attendu);
  premier.gauche[10] = 123; premier.droite[10] = 123;
  assert.equal(empreinte(a.creer(o)), attendu);
});

test('son-rotate : budget de calcul au débit maximal', () => {
  const contexte = vm.createContext({});
  script.runInContext(contexte);
  const creer = contexte.BITUME.poste['son-rotate'].creer;
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 4; i++) creer({ taux, force: 1, graine: i });
    const mesures = [];
    for (let i = 0; i < 9; i++) {
      const debut = performance.now();
      creer({ taux, force: 1, graine: i });
      mesures.push(performance.now() - debut);
    }
    mesures.sort((a, b) => a - b);
    const mediane = mesures[4];
    console.log(taux + ' Hz : médiane ' + mediane.toFixed(2) + ' ms ; max ' + mesures[8].toFixed(2) + ' ms');
    assert.ok(mediane < 60, 'budget 60 ms/s : ' + mediane);
  }
});
