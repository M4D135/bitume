import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-insectes.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-insectes.js' });
const variantes = ['cigales', 'grillons'];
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
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-insectes', 'temoin']);
  return contexte.BITUME.poste['son-insectes'].creer;
}
function verifier(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const { gauche, droite } = son;
  assert.notEqual(gauche.buffer, droite.buffer);
  let stereo = 0, pic = 0;
  for (const canal of [gauche, droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, taux * 10);
    let somme = 0, energie = 0, derivee = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x));
      pic = Math.max(pic, Math.abs(x));
      somme += x; energie += x * x;
      if (i) derivee += (x - canal[i - 1]) ** 2;
      if (canal === gauche) stereo += (x - droite[i]) ** 2;
    }
    assert.ok(Math.abs(somme / canal.length) < 1e-7, 'pas de composante continue');
    if (force) assert.ok(energie / canal.length > 1e-8, 'signal audible');
    // Un bruit périodique n’exige pas deux échantillons identiques au raccord :
    // son saut doit rester du même ordre que les différences intra-boucle.
    const rmsDiff = Math.sqrt(derivee / (canal.length - 1));
    assert.ok(Math.abs(canal[0] - canal.at(-1)) <= 10 * rmsDiff + .0001, 'raccord sans impulsion');
  }
  assert.ok(pic < .9 && pic <= .841 * force);
  if (force) assert.ok(stereo / gauche.length > 1e-9, 'sources spatialisées');
  else assert.equal(pic, 0);
}

test('insectes : registre autonome, taille et interdictions', () => {
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require|WebSocket|XMLHttpRequest)\b/);
  verifier(creer({ taux: 8000 }), 8000);
});

test('insectes : deux boucles de 10 s, échantillons finis, stéréo, crête et raccord', () => {
  const creer = charger();
  for (const variante of variantes) for (const graine of [0, 46, -17, 'garrigue']) {
    verifier(creer({ taux: 8000, variante, graine }), 8000);
  }
});

test('insectes : déterminisme, graines, variantes et indépendance', () => {
  const a = charger(), b = charger();
  for (const variante of variantes) {
    const o = Object.freeze({ taux: 8000, graine: 'soir', variante });
    const son = a(o), h = empreinte(son);
    assert.notEqual(empreinte(a({ ...o, graine: 'jour' })), h);
    assert.equal(empreinte(b(o)), h);
    son.gauche[0] = 100;
    assert.equal(empreinte(a(o)), h);
  }
  assert.notEqual(empreinte(a({ taux: 8000, variante: 'cigales' })), empreinte(a({ taux: 8000, variante: 'grillons' })));
});

test('insectes : force linéaire et bornée, silence, paramètres invalides', () => {
  const creer = charger();
  for (const variante of variantes) {
    const o = { taux: 8000, graine: 23, variante };
    const a = creer(o), b = creer({ ...o, force: .5 });
    for (const canal of ['gauche', 'droite']) for (let i = 0; i < a[canal].length; i++) {
      assert.ok(Math.abs(a[canal][i] * .5 - b[canal][i]) < 1e-7);
    }
    verifier(creer({ ...o, force: -1 }), 8000, 0);
    assert.equal(empreinte(a), empreinte(creer({ ...o, force: 2 })));
  }
  const defaut = empreinte(creer({ taux: 8000 }));
  assert.equal(empreinte(creer({ taux: 8000, graine: NaN, force: Infinity, variante: '?' })), defaut);
  assert.equal(creer({ taux: NaN, force: 0 }).gauche.length, 480000);
});

test('insectes : signature temporelle, cigales continues et grillons en salves', () => {
  const creer = charger(), taux = 16000;
  const silences = variante => {
    const { gauche, droite } = creer({ taux, graine: 46, variante });
    let creux = 0;
    for (let i = 0; i < gauche.length; i += taux / 100) {
      let e = 0;
      for (let j = i; j < i + taux / 100; j++) e += gauche[j] ** 2 + droite[j] ** 2;
      if (e / (taux / 100) < 1e-7) creux++;
    }
    return creux;
  };
  assert.ok(silences('cigales') < 10);
  assert.ok(silences('grillons') > 100);
});

test('insectes : fréquences audio natives et budget de calcul', async t => {
  // Chronométrage sans proxy de VM, comme dans le moteur, après un appel de chauffe.
  await import('../src/poste/son-insectes.js');
  const creer = globalThis.BITUME.poste['son-insectes'].creer;
  for (const variante of variantes) {
    creer({ taux: 48000, variante });
    for (const taux of [44100, 48000, 96000, 192000]) {
      const temps = [];
      let son;
      for (let i = 0; i < 3; i++) {
        const debut = performance.now();
        son = creer({ taux, graine: 46, variante });
        temps.push(performance.now() - debut);
      }
      temps.sort((a, b) => a - b);
      t.diagnostic(variante + ' ' + taux + ' Hz : médiane ' + (temps[1] / 10).toFixed(2) + ' ms/s');
      assert.ok(temps[1] < 600, 'budget médian de 60 ms/s : ' + temps[1] / 10);
      verifier(son, taux);
    }
  }
});
