import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-detente.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-detente.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array, Float64Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: { now: interdit('performance.now') }, fetch: interdit('fetch'),
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-detente', 'temoin']);
  return contexte.BITUME.poste['son-detente'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function verifier({ gauche: g, droite: d }, taux) {
  assert.ok(g instanceof Float32Array && d instanceof Float32Array);
  assert.equal(g.length, d.length);
  assert.notEqual(g.buffer, d.buffer);
  assert.ok(g.length / taux >= 12 && g.length / taux <= 30);
  const tics = [];
  let sg = 0, sd = 0, crete = 0, different = false, dernier = -taux;
  for (let i = 0; i < g.length; i++) {
    const a = g[i], b = d[i];
    assert.ok(Number.isFinite(a) && Number.isFinite(b), 'échantillon non fini');
    crete = Math.max(crete, Math.abs(a), Math.abs(b));
    sg += a; sd += b;
    if (a !== b) different = true;
    if (a !== 0 || b !== 0) {
      if (i - dernier > taux) tics.push({ debut: i, fin: i, energie: 0, queue: 0 });
      const tic = tics[tics.length - 1], e = a * a + b * b;
      tic.fin = i; tic.energie += e;
      if (i - tic.debut > .055 * taux) tic.queue += e;
      dernier = i;
    }
  }
  assert.ok(crete > 0 && crete < .9, 'crête');
  assert.ok(different, 'stéréo réelle');
  assert.ok(Math.abs(sg / g.length) < 1e-8 && Math.abs(sd / d.length) < 1e-8, 'DC');
  assert.equal(tics.length, 6);
  const intervalles = [];
  for (let k = 0; k < tics.length; k++) {
    const tic = tics[k], suivant = tics[(k + 1) % tics.length];
    assert.ok((tic.fin - tic.debut) / taux <= .095, 'amortissement court');
    assert.ok(tic.queue / tic.energie < .002, 'moins de 0,2 % d’énergie après 55 ms');
    const delta = (suivant.debut - tic.debut + (k === 5 ? g.length : 0)) / taux;
    assert.ok(delta >= 2 && delta <= 5, 'intervalle de 2 à 5 s, jointure incluse');
    intervalles.push(delta);
  }
  assert.ok(intervalles[4] < intervalles[0], 'accélération thermique');
  for (let i = 0; i < .5 * taux; i++) {
    assert.equal(g[i], 0); assert.equal(d[i], 0);
    assert.equal(g[g.length - 1 - i], 0); assert.equal(d[d.length - 1 - i], 0);
  }
  return { crete, intervalles, duree: g.length / taux };
}

test('module autonome, taille et registre', () => {
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random/);
});

test('amplitudes, DC, tics espacés, stéréo et jointure silencieuse', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 96000, 192000]) {
    verifier(creer({ taux, graine: 46, force: 1, variante: 'boucle' }), taux);
  }
  for (const graine of [0, -17, 0xffffffff, 'détente', '']) {
    verifier(creer({ taux: 8000, graine, force: .6 }), 8000);
  }
});

test('chauffe, froid et chaud, force et silence', () => {
  const creer = charger(), taux = 16000, graine = 42;
  const mesure = (force, variante) => verifier(creer({ taux, graine, force, variante }), taux);
  const froid = mesure(1, 'froid'), normal = mesure(1, 'chauffe'), chaud = mesure(1, 'chaud');
  assert.ok(froid.duree > normal.duree && normal.duree > chaud.duree);
  assert.ok(mesure(.2).crete < normal.crete * .4);
  const muet = creer({ taux, graine, force: 0 });
  assert.ok(muet.gauche.every(x => x === 0) && muet.droite.every(x => x === 0));
  assert.equal(empreinte(muet), empreinte(creer({ taux, graine, force: -5 })));
  assert.equal(empreinte(creer({ taux, graine, force: 10 })), empreinte(creer({ taux, graine, force: 1 })));
});

test('déterminisme, diversité des graines et tableaux indépendants', () => {
  const a = charger(), b = charger();
  const graines = [0, 46, -17, 0xffffffff, 'détente', ''];
  const empreintes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ taux: 8000, graine, force: .6, variante: 'boucle' });
    const premier = a(o), e = empreinte(premier);
    a({ taux: 8000, graine: 'autre' });
    assert.equal(empreinte(a(o)), e);
    assert.equal(empreinte(b(o)), e);
    premier.gauche[0] = 123;
    assert.equal(empreinte(a(o)), e);
    empreintes.add(e);
  }
  assert.equal(empreintes.size, graines.length);
});

test('entrées hors domaine : repli sûr', () => {
  const creer = charger(), taux = 8000;
  const defaut = empreinte(creer({ taux }));
  for (const o of [{ force: NaN }, { graine: Infinity }, { variante: {} }, { graine: [] }]) {
    assert.equal(empreinte(creer({ taux, ...o })), defaut);
  }
  assert.equal(empreinte(creer({ taux: -1 })), defaut);
  assert.equal(empreinte(creer({ taux: NaN })), empreinte(creer()));
});

test('budget de synthèse inférieur à 60 ms par seconde de son', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    let meilleur = Infinity;
    for (let k = 0; k < 3; k++) {
      const debut = performance.now();
      const a = creer({ taux, graine: 46 + k, force: 1 });
      meilleur = Math.min(meilleur, (performance.now() - debut) / (a.gauche.length / taux));
    }
    console.log('Synthèse à ' + taux + ' Hz : ' + meilleur.toFixed(2) + ' ms/s');
    assert.ok(meilleur < 60, 'budget CPU dépassé');
  }
});
