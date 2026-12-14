import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pluie-casque-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pluie-casque-d.js' });
const nom = 'pluie-casque-d';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), require: interdit('require'),
    WebSocket: interdit('WebSocket'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random interdit"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifier(son, taux, silencieux = false) {
  const { gauche, droite } = son;
  assert.notEqual(gauche.buffer, droite.buffer);
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, taux * 6);
    let somme = 0, energie = 0, pic = 0, pasMax = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x));
      somme += x; energie += x * x; pic = Math.max(pic, Math.abs(x));
      if (i) pasMax = Math.max(pasMax, Math.abs(x - canal[i - 1]));
    }
    assert.ok(pic < .9);
    assert.ok(Math.abs(somme / canal.length) < 1e-7, 'pas de composante continue');
    assert.ok(Math.abs(canal[0] - canal[canal.length - 1]) <= pasMax + 1e-8, 'raccord sans saut exceptionnel');
    if (silencieux) assert.equal(pic, 0);
    else {
      assert.ok(energie / canal.length > 1e-7, 'fond audible');
      assert.ok(pic / Math.sqrt(energie / canal.length) > 3, 'impacts distincts du fond');
    }
  }
  if (!silencieux) {
    let diff = 0;
    for (let i = 0; i < gauche.length; i++) diff += (gauche[i] - droite[i]) ** 2;
    assert.ok(diff / gauche.length > 1e-7, 'stéréo réelle');
  }
}

test('enveloppe isolée et taille du source', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof charger(), 'function');
});
test('six secondes, stéréo, amplitude, DC et raccord à plusieurs taux', () => {
  const creer = charger();
  for (const [taux, graine] of [[8000, 0], [44100, -17], [48000, 630], [96000, 'casque'], [192000, 0xffffffff]]) {
    verifier(creer({ taux, graine, force: 1 }), taux);
  }
});
test('graine et variante déterministes mais distinctes, pas de buffers partagés', () => {
  const creer = charger(), o = { taux: 24000, graine: 'visière', force: .8, variante: 'a' };
  const a = creer(o), b = creer(o);
  assert.notEqual(a.gauche.buffer, b.gauche.buffer);
  assert.equal(empreinte(a), empreinte(b));
  assert.notEqual(empreinte(a), empreinte(creer({ ...o, graine: 1 })));
  assert.notEqual(empreinte(a), empreinte(creer({ ...o, variante: 'b' })));
});
test('force nulle, intensité croissante et options non finies', () => {
  const creer = charger();
  verifier(creer({ taux: 8000, force: 0 }), 8000, true);
  verifier(creer({ taux: NaN, graine: Infinity, force: NaN }), 48000);
  verifier(creer(), 48000);
  const energie = x => x.gauche.reduce((s, v) => s + v * v, 0) / x.gauche.length;
  assert.ok(energie(creer({ taux: 24000, force: 1, graine: 30 })) >
    2 * energie(creer({ taux: 24000, force: .15, graine: 30 })));
});
test('budget de synthèse inférieur à 60 ms par seconde à 48 kHz', () => {
  // Mesure hors instrumentation VM, sur le code exact, avec un tour de chauffe.
  const B = { poste: {} };
  const creer = new Function('globalThis', source + '\nreturn globalThis.BITUME.poste["pluie-casque-d"].creer;')({ BITUME: B });
  const o = { taux: 48000, graine: 630, force: 1 };
  creer(o);
  const debut = performance.now();
  creer(o);
  const ms = (performance.now() - debut) / 6;
  assert.ok(ms < 60, `${ms.toFixed(2)} ms/s`);
});
