import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-mer.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-mer.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    WebSocket: interdit('WebSocket'), XMLHttpRequest: interdit('XMLHttpRequest'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random interdit"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-mer', 'temoin']);
  return contexte.BITUME.poste['son-mer'].creer;
}

function verifier(son, taux, silence = false) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  let energie = 0;
  for (const piste of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(piste), '[object Float32Array]');
    assert.equal(piste.length, 16 * taux);
    let somme = 0, carre = 0, crete = 0, local = 0;
    for (let i = 0; i < piste.length; i++) {
      const x = piste[i];
      assert.ok(Number.isFinite(x), 'échantillon fini');
      somme += x; carre += x * x; crete = Math.max(crete, Math.abs(x));
    }
    assert.ok(crete < .9, 'crête stricte');
    assert.ok(Math.abs(somme / piste.length) < 1e-7, 'pas de composante continue');
    const rms = Math.sqrt(carre / piste.length);
    if (silence) assert.equal(crete, 0);
    else assert.ok(rms > .001, 'signal audible');
    // Le bruit n’impose pas l’égalité de deux échantillons consécutifs ; le
    // raccord doit être du même ordre que les différences voisines.
    const k = Math.round(taux * .02), n = piste.length;
    for (let i = 1; i <= k; i++) local += (piste[i] - piste[i - 1]) ** 2 + (piste[n - i] - piste[n - i - 1]) ** 2;
    assert.ok(Math.abs(piste[0] - piste[n - 1]) <= 6 * Math.sqrt(local / (2 * k)) + .0001, 'raccord sans saut anormal');
    energie += rms;
  }
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  return energie / 2;
}

test('son-mer : enveloppe autonome, taille et options par défaut', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, ''), /\b(?:document|window|fetch|require|Date|Image|importScripts)\b|\bMath\s*\.\s*random/);
  const attendu = empreinte(creer());
  assert.equal(empreinte(creer({})), attendu);
  assert.equal(empreinte(creer({ taux: NaN, force: Infinity, graine: NaN })), attendu);
  verifier(creer(), 48000);
});

test('son-mer : deux variantes, taux, crêtes, DC et raccords circulaires', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const variante of ['calme', 'tempete']) verifier(creer({ taux, graine: 24, force: 1, variante }), taux);
  }
  for (const graine of [0, -17, 0xffffffff, 'Atlantique', '']) {
    for (const variante of ['calme', 'tempête']) verifier(creer({ taux: 16000, graine, force: .8, variante }), 16000);
  }
});

test('son-mer : force bornée, tempête plus énergique et stéréo non dupliquée', () => {
  const creer = charger(), o = { taux: 22050, graine: 24, variante: 'calme' };
  verifier(creer({ ...o, force: -1 }), o.taux, true);
  verifier(creer({ ...o, force: 0 }), o.taux, true);
  const faible = verifier(creer({ ...o, force: .2 }), o.taux);
  const fort = verifier(creer({ ...o, force: 1 }), o.taux);
  const tempete = creer({ ...o, force: 1, variante: 'tempête' });
  assert.ok(fort > 2 * faible);
  assert.ok(verifier(tempete, o.taux) > 1.15 * fort);
  let croise = 0, g = 0, d = 0;
  for (let i = 0; i < tempete.gauche.length; i++) {
    const x = tempete.gauche[i], y = tempete.droite[i];
    croise += x * y; g += x * x; d += y * y;
  }
  assert.ok(croise / Math.sqrt(g * d) > .3 && croise / Math.sqrt(g * d) < .99, 'stéréo cohérente, non identique');
  assert.equal(empreinte(creer({ ...o, force: 2 })), empreinte(creer({ ...o, force: 1 })));
  assert.equal(empreinte(tempete), empreinte(creer({ ...o, force: 1, variante: 'tempete' })));
});

test('son-mer : déterminisme, graines distinctes et absence de mémoire mutable', () => {
  const creer = charger(), autre = charger();
  for (const graine of [0, 24, 'mer']) {
    const o = Object.freeze({ taux: 16000, graine, force: .8, variante: 'tempete' });
    const a = creer(o), attendu = empreinte(a);
    assert.notEqual(attendu, empreinte(creer({ ...o, graine: 'autre' })));
    assert.equal(attendu, empreinte(creer(o)));
    assert.equal(attendu, empreinte(autre(o)));
    a.gauche.fill(123);
    assert.equal(attendu, empreinte(creer(o)));
  }
});

test('son-mer : budget de calcul sous 60 ms par seconde à 48 kHz', () => {
  const creer = charger();
  // Échauffement JIT hors chronométrage ; mesure du seul synthétiseur.
  creer({ taux: 8000, variante: 'tempete' });
  for (const variante of ['calme', 'tempete']) {
    const debut = performance.now();
    creer({ taux: 48000, graine: 24, force: 1, variante });
    const cout = (performance.now() - debut) / 16;
    assert.ok(cout < 60, variante + ' : ' + cout.toFixed(2) + ' ms/s');
  }
});
