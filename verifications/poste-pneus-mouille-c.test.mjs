import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pneus-mouille-c.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pneus-mouille-c.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pneus-mouille-c', 'temoin']);
  const appel = new vm.Script("BITUME.poste['pneus-mouille-c'].creer(optionsDeTest)");
  return options => {
    contexte.optionsDeTest = options;
    try { return appel.runInContext(contexte, { timeout: 3000 }); }
    finally { delete contexte.optionsDeTest; }
  };
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifierCanal(canal, n, silence) {
  assert.ok(canal instanceof Float32Array);
  assert.equal(canal.length, n);
  let somme = 0, energie = 0, pic = 0, diff = 0, diffMax = 0;
  for (let i = 0; i < n; i++) {
    const x = canal[i];
    assert.ok(Number.isFinite(x));
    somme += x; energie += x * x; pic = Math.max(pic, Math.abs(x));
    if (i) {
      const d = Math.abs(x - canal[i - 1]); diff += d * d; diffMax = Math.max(diffMax, d);
    }
  }
  const rms = Math.sqrt(energie / n), rmsDiff = Math.sqrt(diff / (n - 1));
  assert.ok(pic < .9, 'crête stricte');
  assert.ok(Math.abs(somme / n) < 1e-7, 'pas de composante continue');
  if (silence) assert.equal(pic, 0);
  else {
    assert.ok(rms > .005 && rms < .35, 'niveau utile sans saturation');
    const saut = Math.abs(canal[0] - canal[n - 1]);
    assert.ok(saut <= diffMax && saut <= 5 * rmsDiff, 'couture comparable aux variations naturelles');
    // La couture doit conserver l'énergie du roulement, sans silence artificiel.
    const k = Math.round(n / 100), fenetre = x => Math.sqrt(x / k);
    let debut = 0, fin = 0;
    for (let i = 0; i < k; i++) { debut += canal[i] ** 2; fin += canal[n - 1 - i] ** 2; }
    assert.ok(fenetre(debut) > rms * .4 && fenetre(fin) > rms * .4);
  }
  return rms;
}
function verifier(son, taux, silence = false) {
  const { gauche, droite } = son, n = taux * 5;
  assert.notEqual(gauche.buffer, droite.buffer);
  const rg = verifierCanal(gauche, n, silence), rd = verifierCanal(droite, n, silence);
  if (!silence) {
    let produit = 0;
    for (let i = 0; i < n; i++) produit += gauche[i] * droite[i];
    const correlation = produit / (n * rg * rd);
    assert.ok(correlation > .15 && correlation < .85, 'plancher commun, gerbes latérales distinctes');
    assert.ok(rg / rd > .6 && rg / rd < 1.65, 'équilibre stéréo');
  }
  return (rg + rd) / 2;
}

test('pneus pluie : registre autonome, taille et cinq secondes par canal', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require|importScripts|WebSocket)\b/);
  const creer = charger();
  verifier(creer(), 48000);
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    verifier(creer({ taux, graine: taux, variante: 'pluie' }), taux);
  }
});

test('pneus pluie : amplitude, NaN, centrage et couture sur plusieurs tirages', () => {
  const creer = charger();
  for (const graine of [0, 1, -17, 536, 0xffffffff, 'flanc', '']) {
    verifier(creer({ taux: 22050, graine, force: 1 }), 22050);
  }
  for (const force of [0, .1, .3, .7, 1, 5, -1]) {
    verifier(creer({ taux: 16000, force }), 16000, force <= 0);
  }
  const faible = verifier(creer({ taux: 22050, force: .3 }), 22050);
  const fort = verifier(creer({ taux: 22050, force: .9 }), 22050);
  assert.ok(fort > 2 * faible);
});

test('pneus pluie : déterminisme, variantes, options invalides et buffers indépendants', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ taux: 16000, graine: 'averse', force: .8, variante: 2 });
  const h = empreinte(a(options));
  a({ taux: 16000, graine: 3 });
  assert.equal(empreinte(a(options)), h);
  assert.equal(empreinte(b(options)), h);
  assert.notEqual(empreinte(a({ ...options, graine: 3 })), h);
  assert.notEqual(empreinte(a({ ...options, variante: 3 })), h);
  const x = a(options), y = a(options); x.gauche[0] = 123;
  assert.equal(empreinte(y), h);
  const defaut = empreinte(a({ taux: 8000 }));
  for (const graine of [undefined, null, NaN, Infinity, {}, []]) {
    assert.equal(empreinte(a({ taux: 8000, graine, force: NaN, variante: Infinity })), defaut);
  }
  assert.equal(empreinte(a({ taux: NaN })), empreinte(a()));
});

test('pneus pluie : calcul inférieur à 60 ms/s de son à 48 kHz', () => {
  const creer = charger();
  creer({ taux: 48000 }); // Préchauffage du moteur JavaScript.
  const mesures = [];
  for (let i = 0; i < 3; i++) {
    const debut = performance.now();
    creer({ taux: 48000, graine: i });
    mesures.push((performance.now() - debut) / 5);
  }
  mesures.sort((a, b) => a - b);
  assert.ok(mesures[1] < 60, 'médiane : ' + mesures[1].toFixed(2) + ' ms/s');
});
