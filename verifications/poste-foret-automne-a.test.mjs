import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/foret-automne-a.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/foret-automne-a.js' });
const nom = 'foret-automne-a';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Float32Array,
    Date: interdit('Date'), fetch: interdit('fetch'), require: interdit('require'),
    Image: interdit('Image'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), document: undefined, window: undefined },
    { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random interdit"); };', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return contexte.BITUME.poste[nom].creer;
}
function empreinte({ gauche, droite }) {
  return createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
}
function verifier(son, taux, muet = false) {
  const { gauche, droite } = son;
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.ok(gauche instanceof Float32Array && droite instanceof Float32Array);
  assert.notEqual(gauche.buffer, droite.buffer);
  let energieCote = 0;
  for (const canal of [gauche, droite]) {
    assert.equal(canal.length, taux * 10);
    let somme = 0, pic = 0, energie = 0;
    for (const v of canal) {
      assert.ok(Number.isFinite(v), 'ni NaN ni infini');
      pic = Math.max(pic, Math.abs(v)); somme += v; energie += v * v;
    }
    assert.ok(pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(somme / canal.length) < 1e-7, 'pas de composante continue');
    assert.ok(Math.abs(canal[0] - canal[canal.length - 1]) < 1e-7, 'raccord sans saut');
    assert.ok(muet ? energie === 0 : energie / canal.length > 1e-6, 'énergie attendue');
  }
  for (let i = 0; i < gauche.length; i++) energieCote += (gauche[i] - droite[i]) ** 2;
  assert.ok(muet ? energieCote === 0 : energieCote / gauche.length > 1e-6, 'champ stéréo réel');
}

test('forêt : module autonome, limite de taille et registre', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof charger(), 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
test('forêt : dix secondes, crêtes, moyenne, boucle et stéréo aux taux usuels', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) verifier(creer({ taux, graine: 46, force: 1 }), taux);
});
test('forêt : graine et variante déterministes entre VM et appels intercalés', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ taux: 8000, graine: 'érable', variante: 2, force: .8 });
  const h = empreinte(creer(o));
  assert.notEqual(empreinte(creer({ ...o, graine: 0 })), h);
  assert.notEqual(empreinte(creer({ ...o, variante: 3 })), h);
  assert.equal(empreinte(creer(o)), h);
  assert.equal(empreinte(autre(o)), h);
});
test('forêt : options invalides, valeurs par défaut et silence', () => {
  const creer = charger();
  const son = creer({ taux: NaN, graine: Infinity, variante: {}, force: NaN });
  verifier(son, 48000);
  assert.equal(empreinte(son), empreinte(creer()));
  verifier(creer({ taux: 8000, force: -1 }), 8000, true);
  const o = { taux: 8000, graine: -17 };
  assert.equal(empreinte(creer({ ...o, force: 2 })), empreinte(creer({ ...o, force: 1 })));
});
test('forêt : force proportionnelle et buffers indépendants', () => {
  const creer = charger(), o = { taux: 8000, graine: 2 };
  const a = creer({ ...o, force: 1 }), b = creer({ ...o, force: .5 });
  for (let i = 0; i < a.gauche.length; i++) {
    assert.ok(Math.abs(a.gauche[i] * .5 - b.gauche[i]) < 1e-7);
    assert.ok(Math.abs(a.droite[i] * .5 - b.droite[i]) < 1e-7);
  }
  const h = empreinte(b);
  a.gauche.fill(0); a.droite.fill(0);
  assert.equal(empreinte(b), h);
});
test('forêt : coût de synthèse natif sous 60 ms par seconde de son à 48 kHz', t => {
  const avant = globalThis.BITUME;
  try {
    globalThis.BITUME = {};
    script.runInThisContext();
    const creer = globalThis.BITUME.poste[nom].creer;
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      creer({ taux: 48000, graine: i, force: 1 });
      mesures.push((performance.now() - debut) / 10);
    }
    const mediane = mesures.sort((a, b) => a - b)[1];
    t.diagnostic('médiane : ' + mediane.toFixed(2) + ' ms/s');
    assert.ok(mediane < 60, 'budget CPU dépassé : ' + mediane);
  } finally {
    if (avant === undefined) delete globalThis.BITUME; else globalThis.BITUME = avant;
  }
});
