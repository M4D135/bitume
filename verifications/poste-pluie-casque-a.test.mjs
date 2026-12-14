import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pluie-casque-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pluie-casque-a.js' });
const nom = 'pluie-casque-a';
function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), Float32Array, BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste[nom]), ['creer']);
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifier(son, taux, silence = false) {
  const { gauche, droite } = son;
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.equal(gauche.length, 6 * taux);
  assert.equal(droite.length, 6 * taux);
  assert.notEqual(gauche.buffer, droite.buffer);
  let energie = 0, stereo = 0, pic = 0, aigus = 0;
  for (const canal of [gauche, droite]) {
    let somme = 0, e = 0, d = 0, maxSaut = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      pic = Math.max(pic, Math.abs(x));
      somme += x; e += x * x;
      if (i) {
        const saut = Math.abs(x - canal[i - 1]);
        d += saut * saut; maxSaut = Math.max(maxSaut, saut);
      }
    }
    assert.ok(Math.abs(somme / canal.length) < 1e-8, 'composante continue négligeable');
    const joint = Math.abs(canal[0] - canal[canal.length - 1]);
    assert.ok(joint <= Math.max(1e-8, maxSaut), 'aucun saut exceptionnel à la couture');
    assert.ok(joint <= 8 * Math.sqrt(d / (canal.length - 1)) + .005, 'raccord dans le régime du signal');
    energie += e; aigus += d;
  }
  for (let i = 0; i < gauche.length; i++) stereo += (gauche[i] - droite[i]) ** 2;
  assert.ok(pic < .9, 'crête sous 0,9');
  const rms = Math.sqrt(energie / (2 * gauche.length));
  if (silence) assert.equal(pic, 0);
  else {
    assert.ok(rms > .0001, 'son présent');
    assert.ok(stereo > .02 * energie, 'champ stéréo distinct');
  }
  return { rms, pic, brillance: aigus / Math.max(1e-30, energie) };
}

test('pluie casque : registre autonome, taille et interdictions', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(), 48000);
});

test('pluie casque : six secondes, amplitude, DC et couture sur plusieurs taux', () => {
  const creer = charger();
  for (const [taux, graine, variante, force] of [
    [8000, 0, 0, .35], [22050, -17, 1, 1], [44100, 'pluie', 2, .65],
    [48000, 351, 0, 1], [96000, 0xffffffff, 1, .8], [192000, 42, 2, .6], [48000, 0, 0, 0]
  ]) verifier(creer({ taux, graine, variante, force }), taux, force === 0);
});

test('pluie casque : déterminisme intercalé, nouvelles VM et buffers indépendants', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 8000, graine: 'visière', force: .8, variante: 1 });
  const x = a(o), attendu = empreinte(x);
  const y = a({ ...o, graine: 47 });
  assert.notEqual(empreinte(y), attendu);
  assert.equal(empreinte(a(o)), attendu);
  assert.equal(empreinte(b(o)), attendu);
  x.gauche[0] = 123; x.droite[0] = 123;
  assert.equal(empreinte(a(o)), attendu);
});

test('pluie casque : valeurs invalides, variantes et intensité', () => {
  const creer = charger();
  const o = { taux: 8000, graine: 351 };
  const defaut = empreinte(creer(o));
  assert.equal(empreinte(creer({ taux: 8000, graine: NaN, force: Infinity, variante: 'inconnue' })), defaut);
  assert.equal(empreinte(creer({ ...o, force: -1 })), empreinte(creer({ ...o, force: 0 })));
  assert.equal(empreinte(creer({ ...o, force: 9 })), empreinte(creer({ ...o, force: 1 })));
  const v = creer({ ...o, variante: 1 }), c = creer({ ...o, variante: 2 });
  assert.equal(empreinte(v), empreinte(creer({ ...o, variante: 'visiere' })));
  assert.equal(empreinte(c), empreinte(creer({ ...o, variante: 'coque' })));
  assert.notEqual(empreinte(v), empreinte(c));
  assert.ok(verifier(v, 8000).brillance > verifier(c, 8000).brillance, 'visière plus claire que coque');
  const faible = verifier(creer({ ...o, force: .2 }), 8000);
  const fort = verifier(creer({ ...o, force: .9 }), 8000);
  assert.ok(fort.rms > 2 * faible.rms, 'force change réellement le mix');
  const moyen = verifier(creer(o), 8000);
  assert.ok(moyen.pic > 5 * moyen.rms, 'impacts distincts du fond');
});

test('pluie casque : budget CPU natif sous 60 ms par seconde de son', async (t) => {
  // Mesurer le chemin réel et non le surcoût des proxys du bac à sable VM.
  await import('../src/poste/pluie-casque-a.js');
  const creer = globalThis.BITUME.poste[nom].creer;
  for (const taux of [44100, 48000, 96000, 192000]) {
    const o = { taux, graine: 351, force: 1, variante: 1 };
    creer(o);
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now(); creer(o);
      mesures.push((performance.now() - debut) / 6);
    }
    mesures.sort((a, b) => a - b);
    t.diagnostic(taux + ' Hz : ' + mesures[1].toFixed(2) + ' ms/s (médiane)');
    assert.ok(mesures[1] < 60, 'budget CPU à ' + taux + ' Hz');
  }
});
