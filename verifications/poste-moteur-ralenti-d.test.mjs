import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/moteur-ralenti-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/moteur-ralenti-d.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random interdit"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const poste = contexte.BITUME.poste['moteur-ralenti-d'];
  assert.equal(typeof poste?.creer, 'function');
  return { contexte, creer: poste.creer };
}
const empreinte = a => createHash('sha256').update(Buffer.from(a.gauche.buffer)).update(Buffer.from(a.droite.buffer)).digest('hex');
function verifier(a, taux, force) {
  assert.deepEqual(Object.keys(a).sort(), ['droite', 'gauche']);
  assert.notEqual(a.gauche.buffer, a.droite.buffer);
  let energie = 0, stereo = 0, pic = 0;
  for (const piste of [a.gauche, a.droite]) {
    assert.equal(Object.prototype.toString.call(piste), '[object Float32Array]');
    assert.equal(piste.length, taux * 4);
    let somme = 0, e = 0, diff = 0;
    for (let i = 0; i < piste.length; i++) {
      const x = piste[i];
      assert.ok(Number.isFinite(x) && Math.abs(x) < .9, 'amplitude finie, sans écrêtage');
      somme += x; e += x * x; pic = Math.max(pic, Math.abs(x));
      if (i) diff += (x - piste[i - 1]) ** 2;
      if (piste === a.gauche) stereo += (x - a.droite[i]) ** 2;
    }
    assert.ok(Math.abs(somme / piste.length) < 1e-7, 'pas de composante continue');
    const raccord = Math.abs(piste[0] - piste[piste.length - 1]);
    assert.ok(raccord <= Math.max(1e-8, Math.sqrt(diff / (piste.length - 1))), 'raccord inférieur à la pente RMS');
    energie += e;
  }
  if (force === 0) assert.equal(pic, 0);
  else {
    assert.ok(Math.abs(pic - .80 * Math.sqrt(force)) < 1e-6, 'gain commun contrôlé');
    assert.ok(energie / (2 * a.gauche.length) > .003 * force, 'signal non silencieux');
    assert.ok(stereo / energie > .005 && stereo / energie < .8, 'stéréo centrée mais distincte');
  }
}

test('ralenti D : registre autonome, taille et options par défaut', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['moteur-ralenti-d', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const a = creer(); verifier(a, 48000, .72);
  assert.equal(empreinte(a), empreinte(creer({ taux: NaN, force: Infinity, graine: null, variante: {} })));
});

test('ralenti D : quatre secondes, amplitudes, DC, stéréo et raccord', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'collecteur']) verifier(creer({ taux, graine, force: .8 }), taux, .8);
  }
  for (const force of [0, .01, .5, 1]) verifier(creer({ taux: 16000, force }), 16000, force);
  verifier(creer({ taux: -1, force: -3 }), 8000, 0);
  verifier(creer({ taux: 1e9, force: 9 }), 192000, 1);
});

test('ralenti D : graines, variantes, déterminisme et indépendance', () => {
  const a = charger(), b = charger();
  const options = Object.freeze({ taux: 24000, graine: 'V6', force: .85, variante: 2 });
  const sortie = a.creer(options), hash = empreinte(sortie);
  assert.notEqual(hash, empreinte(a.creer({ ...options, graine: 0 })));
  assert.notEqual(hash, empreinte(a.creer({ ...options, variante: 3 })));
  assert.equal(hash, empreinte(b.creer(options)));
  sortie.gauche[0] = 123; sortie.droite[7] = 123;
  assert.equal(hash, empreinte(a.creer(options)));
});

test('ralenti D : énergie grave, irrégularité et budget de calcul', async () => {
  const { creer } = charger();
  const taux = 48000, o = { taux, graine: 46, force: 1 };
  const a = creer(o), p = a.gauche;
  // Comparer la puissance après filtrage à 300 Hz avec la puissance totale.
  const c = 1 - Math.exp(-2 * Math.PI * 300 / taux);
  let bas = 0, energie = 0, grave = 0;
  for (let i = -taux / 10; i < p.length; i++) {
    const x = p[(i + p.length) % p.length]; bas += c * (x - bas);
    if (i >= 0) { grave += bas * bas; energie += x * x; }
  }
  assert.ok(grave / energie > .6, 'dominante grave de ralenti');
  const fenetres = [];
  for (let i = 0; i < p.length; i += taux / 10) {
    let e = 0; for (let j = i; j < i + taux / 10; j++) e += p[j] * p[j];
    fenetres.push(e);
  }
  assert.ok(Math.max(...fenetres) / Math.min(...fenetres) > 1.15, 'ralenti irrégulier');
  // La VM isolée sert aux contrôles de contrat, pas aux mesures JIT du jeu.
  await import('../src/poste/moteur-ralenti-d.js');
  const creerNatif = globalThis.BITUME.poste['moteur-ralenti-d'].creer;
  assert.equal(empreinte(creerNatif(o)), empreinte(a));
  for (const taux of [48000, 96000, 192000]) {
    const options = { ...o, taux };
    creerNatif(options); // chauffe JIT
    const mesures = [];
    for (let i = 0; i < 3; i++) { const t = performance.now(); creerNatif(options); mesures.push((performance.now() - t) / 4); }
    const ms = mesures.sort((a, b) => a - b)[1];
    assert.ok(ms < 60, `budget : ${ms.toFixed(2)} ms par seconde à ${taux} Hz`);
    console.log(`  ${taux} Hz : ${ms.toFixed(2)} ms/s (médiane)`);
  }
});
