import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/cliquet-metal.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/cliquet-metal.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'carter', ''];
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Float32Array, Float64Array, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const creer = contexte.BITUME.poste['cliquet-metal'].creer;
  assert.equal(typeof creer, 'function');
  return { contexte, creer };
}

function verifier(son, taux, actif = true) {
  const { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(gauche.buffer, droite.buffer);
  let energie = 0, pic = 0;
  for (const canal of [gauche, droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, taux * 12);
    let somme = 0;
    for (const x of canal) {
      if (!Number.isFinite(x) || Math.abs(x) >= .9) assert.fail('échantillon non fini ou écrêté');
      pic = Math.max(pic, Math.abs(x));
      energie += x * x;
      somme += x;
    }
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'composante continue');
    assert.equal(canal[0], 0);
    assert.equal(canal[canal.length - 1], 0);
  }
  if (!actif) { assert.equal(pic, 0); return { energie, impacts: [], pic }; }
  assert.ok(pic > 0);
  const impacts = [];
  let debut = -1, dernier = -1, max = 0;
  for (let i = 0; i < gauche.length; i++) {
    const v = Math.max(Math.abs(gauche[i]), Math.abs(droite[i]));
    if (v <= 1e-7) continue;
    if (i - dernier > .15 * taux || debut < 0) {
      if (debut >= 0) impacts.push({ debut, fin: dernier, pic: max });
      debut = i; max = 0;
    }
    dernier = i; max = Math.max(max, v);
  }
  impacts.push({ debut, fin: dernier, pic: max });
  assert.ok(impacts.length >= 5 && impacts.length <= 38, 'nombre de claquements');
  for (let j = 0; j < impacts.length; j++) {
    const { debut, fin } = impacts[j];
    assert.ok((fin - debut) / taux >= .015 && (fin - debut) / taux < .075, 'claquement bref');
    if (j) {
      const ecart = (debut - impacts[j - 1].debut) / taux;
      assert.ok(ecart >= .3 && ecart <= 2, 'intervalle irrégulier borné : ' + ecart);
    }
  }
  assert.notEqual(Math.min(...impacts.map(x => x.pic)), Math.max(...impacts.map(x => x.pic)));
  return { energie, impacts, pic };
}

test('cliquet : autonomie, registre et taille', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['cliquet-metal', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b/);
  verifier(creer(), 48000);
});

test('cliquet : amplitudes, silence, durée et intervalles à différents taux et graines', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of graines) verifier(creer({ taux, graine, force: 1 }), taux);
  }
});

test('cliquet : chaleur, intensité, cadence et variante', () => {
  const { creer } = charger();
  const o = { taux: 16000, graine: 46 };
  const froid = verifier(creer({ ...o, force: 0 }), o.taux, false);
  const tiede = verifier(creer({ ...o, force: .2 }), o.taux);
  const chaud = verifier(creer({ ...o, force: 1 }), o.taux);
  assert.ok(froid.energie < tiede.energie && tiede.energie < chaud.energie);
  assert.ok(chaud.impacts.length > tiede.impacts.length);
  assert.ok(chaud.pic > tiede.pic);
  assert.notEqual(empreinte(creer(o)), empreinte(creer({ ...o, variante: 'tôle' })));
  assert.notEqual(empreinte(creer(o)), empreinte(creer({ ...o, graine: 47 })));
  const a = creer(o);
  assert.notEqual(Buffer.compare(Buffer.from(a.gauche.buffer), Buffer.from(a.droite.buffer)), 0);
});

test('cliquet : déterminisme entre VM, options intactes et tableaux indépendants', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ taux: 8000, graine: 'carter', force: .75, variante: 2 });
  const son = a.creer(options), h = empreinte(son);
  a.creer({ graine: 123, taux: 16000 });
  assert.equal(empreinte(a.creer(options)), h);
  assert.equal(empreinte(b.creer(options)), h);
  const nouveau = a.creer(options);
  son.gauche[0] = 123;
  assert.equal(empreinte(nouveau), h);
  assert.equal(empreinte(a.creer(options)), h);
  assert.deepEqual(options, { taux: 8000, graine: 'carter', force: .75, variante: 2 });
});

test('cliquet : valeurs hors domaine et NaN', () => {
  const { creer } = charger();
  const o = { taux: 8000 }, defaut = empreinte(creer(o));
  for (const v of [undefined, null, NaN, Infinity, -Infinity, {}, []]) {
    assert.equal(empreinte(creer({ ...o, graine: v, variante: v, force: v })), defaut);
  }
  const h = empreinte(creer());
  for (const taux of [NaN, Infinity, -1, 0, 7999, 192001, '48000']) assert.equal(empreinte(creer({ taux })), h);
  verifier(creer({ ...o, force: -1 }), o.taux, false);
  assert.equal(empreinte(creer({ ...o, force: 2 })), empreinte(creer({ ...o, force: 1 })));
});

test('cliquet : budget de synthèse inférieur à 60 ms par seconde audio', () => {
  const { creer } = charger();
  for (const taux of [48000, 192000]) {
    const o = { taux, graine: 46, force: 1 };
    creer(o);
    const durees = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      creer(o);
      durees.push((performance.now() - debut) / 12);
    }
    durees.sort((a, b) => a - b);
    console.log(taux + ' Hz : ' + durees[1].toFixed(2) + ' ms/s');
    assert.ok(durees[1] < 60, 'budget CPU : ' + durees[1] + ' ms/s');
  }
});
