import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pneus-mouille-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pneus-mouille-d.js' });
const nom = 'pneus-mouille-d';
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste[nom]?.creer, 'function');
  return { contexte, creer: o => contexte.BITUME.poste[nom].creer(o) };
}

function verifier(son, taux, actif = true) {
  const { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.equal(gauche.length, taux * 5); assert.equal(droite.length, taux * 5);
  assert.notEqual(gauche.buffer, droite.buffer);
  const rms = [], energie = [], n = gauche.length;
  let croise = 0;
  for (const canal of [gauche, droite]) {
    let dc = 0, e = 0, crete = 0, derivee = 0;
    for (let i = 0; i < n; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x));
      dc += x; e += x * x; crete = Math.max(crete, Math.abs(x));
      if (i) derivee += (x - canal[i - 1]) ** 2;
    }
    assert.ok(crete < .9, 'crête sous 0,9');
    assert.ok(Math.abs(dc / n) < 1e-7, 'pas de composante continue');
    assert.ok(Math.abs(canal[0] - canal[n - 1]) < 1e-7, 'raccord exact');
    energie.push(e); rms.push(Math.sqrt(e / n));
    if (actif) {
      assert.ok(crete > .015 && rms.at(-1) > .003, 'son non muet');
      const pas = Math.sqrt(derivee / (n - 1));
      assert.ok(Math.abs(canal[1] - canal[0]) < 7 * pas);
      assert.ok(Math.abs(canal[n - 1] - canal[n - 2]) < 7 * pas);
      const fenetre = Math.round(taux * .02);
      let bord = 0;
      for (let j = 0; j < fenetre; j++) bord += canal[j] ** 2 + canal[n - 1 - j] ** 2;
      assert.ok(bord / (2 * fenetre) > .12 * e / n, 'pas de silence au raccord');
    } else assert.equal(crete, 0);
  }
  for (let i = 0; i < n; i++) croise += gauche[i] * droite[i];
  if (actif) {
    const correlation = croise / Math.sqrt(energie[0] * energie[1]);
    assert.ok(correlation > .04 && correlation < .9, 'stéréo large avec caisse commune');
    assert.ok(rms[0] / rms[1] > .55 && rms[0] / rms[1] < 1.8, 'balance stable');
  }
  return (rms[0] + rms[1]) / 2;
}

test('pneus mouillés : registre isolé, source autonome, plafond 14 Ko', () => {
  const { contexte } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('pneus mouillés : durée, amplitude, DC, raccord et stéréo', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const force of [.15, .8, 1]) verifier(creer({ taux, graine: 629, force }), taux);
  }
  for (const graine of [0, -17, 0xffffffff, 'bitume', '']) verifier(creer({ taux: 24000, graine }), 24000);
  verifier(creer({ taux: 48000, force: 0 }), 48000, false);
});

test('pneus mouillés : graines, variantes, déterminisme et indépendance', () => {
  const a = charger(), b = charger(), options = Object.freeze({ taux: 22050, graine: 629, force: .7, variante: 'plaque' });
  const attendu = empreinte(a.creer(options));
  const graines = [0, 1, 46, -17, 0xffffffff, 'piste', ''];
  assert.equal(new Set(graines.map(graine => empreinte(a.creer({ ...options, graine })))).size, graines.length);
  assert.equal(new Set([0, 1, 2, 'gauche'].map(variante => empreinte(a.creer({ ...options, variante })))).size, 4);
  assert.equal(empreinte(a.creer(options)), attendu);
  assert.equal(empreinte(b.creer(options)), attendu);
  const x = a.creer(options), y = a.creer(options);
  x.gauche[0] = 123; x.droite[7] = -123;
  assert.equal(empreinte(y), attendu);
  assert.equal(empreinte(a.creer(options)), attendu);
});

test('pneus mouillés : force, entrées hors domaine et valeurs par défaut', () => {
  const { creer } = charger();
  const options = { taux: 22050, graine: 46 };
  const faible = verifier(creer({ ...options, force: .2 }), 22050);
  const fort = verifier(creer({ ...options, force: 1 }), 22050);
  assert.ok(fort > 3 * faible);
  assert.equal(empreinte(creer({ ...options, force: 2 })), empreinte(creer({ ...options, force: 1 })));
  const defaut = empreinte(creer());
  for (const o of [null, false, {}, { taux: NaN, graine: Infinity, force: NaN, variante: {} }]) assert.equal(empreinte(creer(o)), defaut);
  assert.equal(creer({ taux: -1 }).gauche.length, 8000 * 5);
  assert.equal(creer({ taux: 999999 }).gauche.length, 192000 * 5);
});

test('pneus mouillés : moins de 60 ms de calcul par seconde de son', () => {
  const { creer } = charger();
  creer({ taux: 48000 });
  for (const taux of [44100, 48000, 96000, 192000]) {
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      creer({ taux, graine: 629 + i, force: 1 });
      mesures.push((performance.now() - debut) / 5);
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, taux + ' Hz : ' + mesures[1].toFixed(2) + ' ms/s');
  }
});
