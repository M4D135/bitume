import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/foret-automne-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/foret-automne-b.js' });
const nom = 'foret-automne-b';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), Image: interdit('Image'), Audio: interdit('Audio'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    setInterval: interdit('setInterval'), Float32Array
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext("Object.defineProperty(Math, 'random', {value:()=>{throw Error('Math.random')}}); Object.freeze(Math)", contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.equal(typeof contexte.BITUME.poste[nom]?.creer, 'function');
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = a => createHash('sha256')
  .update(Buffer.from(a.gauche.buffer, a.gauche.byteOffset, a.gauche.byteLength))
  .update(Buffer.from(a.droite.buffer, a.droite.byteOffset, a.droite.byteLength)).digest('hex');
function verifier(a, taux, silencieux = false) {
  assert.deepEqual(Object.keys(a).sort(), ['droite', 'gauche']);
  assert.notEqual(a.gauche.buffer, a.droite.buffer);
  let inter = 0, energie = 0;
  for (const canal of [a.gauche, a.droite]) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, taux * 10);
    let somme = 0, carre = 0, pic = 0, diff = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; carre += x * x; pic = Math.max(pic, Math.abs(x));
      if (i) diff += (x - canal[i - 1]) ** 2;
      if (canal === a.gauche) { inter += (x - a.droite[i]) ** 2; energie += x * x; }
    }
    assert.ok(pic < .9, 'crête : ' + pic);
    assert.ok(Math.abs(somme / canal.length) < 1e-7, 'pas de composante continue');
    if (silencieux) { assert.equal(pic, 0); continue; }
    assert.ok(Math.sqrt(carre / canal.length) > .003, 'ambiance audible');
    const pente = Math.sqrt(diff / (canal.length - 1));
    const raccord = Math.abs(canal[0] - canal[canal.length - 1]);
    // Le bruit circulaire n'a pas à dupliquer le dernier échantillon.
    // Le saut au raccord doit rester dans la distribution naturelle des pentes.
    assert.ok(raccord < 7 * pente + 1e-6, 'raccord sans impulsion : ' + raccord);
    for (const debut of [0, canal.length - Math.floor(taux * .02)]) {
      let e = 0;
      for (let i = debut; i < debut + Math.floor(taux * .02); i++) e += canal[i] ** 2;
      assert.ok(e > 1e-7, 'pas de fondu au silence artificiel au raccord');
    }
  }
  if (!silencieux) assert.ok(inter / energie > .12, 'stéréo non dupliquée');
}

test('forêt : module autonome, registre préservé et budget source', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|Audio|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(charger()(), 48000);
});
test('forêt : dix secondes stéréo, amplitudes, moyenne et raccord sur plusieurs taux et graines', () => {
  const creer = charger();
  for (const [taux, graine] of [[8000, 0], [16000, 1], [22050, -17], [44100, 'érable'], [48000, 445], [96000, 0xffffffff], [192000, 42]]) {
    verifier(creer({ taux, graine, force: 1 }), taux);
  }
  for (const graine of [0, 1, 2, 3, 5, 13, 37, 445, -1, 'lisière']) verifier(creer({ taux: 8000, graine }), 8000);
});
test('forêt : déterminisme inter-VM, variantes distinctes, options intactes et tableaux indépendants', () => {
  const a = charger(), b = charger(), o = Object.freeze({ taux: 8000, graine: 'lisière', force: .8, variante: 'est' });
  const x = a(o), h = empreinte(x);
  assert.notEqual(empreinte(a({ ...o, graine: 5 })), h);
  assert.notEqual(empreinte(a({ ...o, variante: 'ouest' })), h);
  assert.equal(empreinte(a(o)), h);
  const y = b(o);
  assert.equal(empreinte(y), h);
  x.gauche[0] = 123; x.droite[0] = 123;
  assert.equal(empreinte(y), h);
  assert.equal(empreinte(a(o)), h);
  assert.deepEqual(o, { taux: 8000, graine: 'lisière', force: .8, variante: 'est' });
});
test('forêt : paramètres invalides, force et silence', () => {
  const creer = charger(), h = empreinte(creer());
  assert.equal(empreinte(creer({ taux: NaN, graine: Infinity, variante: {}, force: NaN })), h);
  assert.equal(empreinte(creer(null)), h);
  verifier(creer({ taux: 8000, force: 0 }), 8000, true);
  verifier(creer({ taux: 8000, force: -1 }), 8000, true);
  assert.equal(empreinte(creer({ taux: 8000, force: 8 })), empreinte(creer({ taux: 8000, force: 1 })));
  const fort = creer({ taux: 8000, force: 1 }), faible = creer({ taux: 8000, force: .25 });
  for (let i = 0; i < fort.gauche.length; i += 47) assert.ok(Math.abs(fort.gauche[i] * .25 - faible.gauche[i]) < 1e-7);
});
test('forêt : budget de calcul < 60 ms par seconde à 48 kHz', () => {
  const creer = charger();
  creer({ taux: 8000 });
  let meilleur = Infinity;
  for (const graine of [445, 446, 447]) {
    const debut = performance.now();
    const a = creer({ taux: 48000, graine, force: 1 });
    const duree = performance.now() - debut;
    assert.equal(a.gauche.length, 480000);
    meilleur = Math.min(meilleur, duree);
  }
  assert.ok(meilleur < 600, 'synthèse : ' + meilleur / 10 + ' ms/s');
});
