import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-sifflement.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-sifflement.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), AudioContext: interdit('AudioContext'),
    require: interdit('require'), setTimeout: interdit('setTimeout') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-sifflement', 'temoin']);
  return contexte.BITUME.poste['son-sifflement'].creer;
}
function empreinte({ gauche, droite }) {
  return createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
}
function verifier(son, taux, silence = false) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const { gauche, droite } = son;
  assert.notEqual(gauche.buffer, droite.buffer);
  let energie = 0, stereo = 0, pic = 0;
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, taux * 14);
    let somme = 0, carres = 0, derivee = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      if (!Number.isFinite(x) || Math.abs(x) >= .9) assert.fail('Échantillon invalide à ' + i);
      pic = Math.max(pic, Math.abs(x)); somme += x; carres += x * x;
      if (i) derivee += (x - canal[i - 1]) ** 2;
      if (canal === gauche) stereo += (x - droite[i]) ** 2;
    }
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'composante continue');
    const rms = Math.sqrt(carres / canal.length);
    const pas = Math.sqrt(derivee / (canal.length - 1));
    const couture = Math.abs(canal[0] - canal.at(-1));
    assert.ok(couture <= 2 * pas + 1e-8 && couture < .012, 'raccord sans saut : ' + couture);
    energie += rms;
  }
  if (silence) assert.equal(pic, 0);
  else {
    assert.ok(energie > .0001, 'son présent');
    assert.ok(stereo / gauche.length > 1e-9, 'stéréo réelle');
  }
  return { energie, pic };
}

test('module autonome, taille et valeur par défaut', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const creer = charger();
  verifier(creer(), 48000);
  assert.equal(empreinte(creer()), empreinte(creer({})));
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});

test('durée, crête, moyenne, stéréo, couture sur taux et graines variés', () => {
  const creer = charger();
  for (const taux of [8000, 11025, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'rafale']) {
      verifier(creer({ taux, graine, force: 1 }), taux);
    }
  }
});

test('déterminisme, variantes et isolation des tampons', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ taux: 8000, graine: 'câbles', force: .8 });
  const a = creer(o), h = empreinte(a);
  assert.notEqual(empreinte(creer({ ...o, graine: 'mât' })), h);
  for (const variante of ['mat', 'cable', 'grillage']) assert.notEqual(empreinte(creer({ ...o, variante })), h);
  assert.equal(empreinte(autre(o)), h);
  a.gauche[0] = 100;
  assert.equal(empreinte(creer(o)), h);
});

test('force, accalmies et entrées hors domaine', () => {
  const creer = charger(), taux = 8000, graine = 22;
  verifier(creer({ taux, force: 0 }), taux, true);
  verifier(creer({ taux, force: -1 }), taux, true);
  const faible = verifier(creer({ taux, graine, force: .2 }), taux);
  const fort = creer({ taux, graine, force: 1 });
  assert.ok(verifier(fort, taux).energie > 2 * faible.energie);
  assert.equal(empreinte(creer({ taux, graine, force: 99 })), empreinte(fort));
  const repli = empreinte(creer({ taux }));
  for (const invalide of [NaN, Infinity, null, {}, undefined]) {
    assert.equal(empreinte(creer({ taux, graine: invalide, force: invalide })), repli);
  }
  verifier(creer({ taux: NaN }), 48000);
  const rms = [];
  for (let i = 0; i < 14; i++) {
    let e = 0;
    for (let j = i * taux; j < (i + 1) * taux; j++) e += fort.gauche[j] ** 2;
    rms.push(Math.sqrt(e / taux));
  }
  assert.ok(Math.max(...rms) > 2 * Math.min(...rms), 'rafales et accalmies distinctes');
});

test('budget de synthèse : médiane de trois essais sous 60 ms/s', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      creer({ taux, graine: i, force: 1 });
      mesures.push((performance.now() - t) / 14);
    }
    mesures.sort((a, b) => a - b);
    console.log(taux + ' Hz : ' + mesures[1].toFixed(2) + ' ms/s');
    assert.ok(mesures[1] < 60, 'budget CPU : ' + mesures[1]);
  }
});
