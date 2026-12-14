import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-drop.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-drop.js' });
const graines = [0, 1, 46, 20261214, -17, 0x7fffffff, 0xffffffff, 'pose', ''];
const tauxValides = [8000, 22050, 44100, 48000, 96000, 192000];
const empreinte = ({ gauche, droite }) => createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Object.defineProperty(Math, "random", { value() { throw new Error("Math.random interdit"); } });', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['son-drop'].creer };
}

function rms(a, debut = 0, fin = a.length) {
  let energie = 0;
  for (let i = debut; i < fin; i++) energie += a[i] * a[i];
  return Math.sqrt(energie / (fin - debut));
}

// Projection sinusoïdale avec fenêtre de Hann : distingue le clic du grave
// même avec un tampon aussi bref (pas besoin de FFT ou d'une dépendance).
function amplitude(a, taux, frequence, debut, fin) {
  let re = 0, im = 0, poids = 0;
  for (let i = debut; i < fin; i++) {
    const w = .5 - .5 * Math.cos(2 * Math.PI * (i - debut) / (fin - debut - 1));
    const angle = 2 * Math.PI * frequence * i / taux;
    re += a[i] * w * Math.cos(angle);
    im += a[i] * w * Math.sin(angle);
    poids += w;
  }
  return 2 * Math.hypot(re, im) / poids;
}

test('son-drop : registre autonome, contrat et taille', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-drop', 'temoin']);
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source, 'utf8') <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.deepEqual(Object.keys(creer()).sort(), ['droite', 'gauche']);
  const neuf = vm.createContext({});
  script.runInContext(neuf);
  assert.equal(typeof neuf.BITUME.poste['son-drop'].creer, 'function');
});

test('son-drop : 60 ms stéréo, échantillons finis, crête, DC et extrémités', () => {
  const { creer } = charger();
  for (const taux of tauxValides) for (const graine of graines) {
    const { gauche, droite } = creer({ taux, graine, force: 1, variante: 'solide' });
    assert.notEqual(gauche.buffer, droite.buffer);
    for (const canal of [gauche, droite]) {
      assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
      assert.equal(canal.length, Math.round(.060 * taux));
      let somme = 0, crete = 0;
      for (const v of canal) {
        assert.ok(Number.isFinite(v));
        somme += v;
        crete = Math.max(crete, Math.abs(v));
      }
      assert.ok(crete > .35 && crete < .9, 'impact sans saturation');
      assert.ok(Math.abs(somme / canal.length) < 1e-8, 'pas de composante continue');
      assert.equal(canal[0], 0);
      assert.equal(canal.at(-1), 0);
      assert.ok(Math.abs(canal.at(-2)) < .001, 'retour progressif au silence');
      const dix = Math.round(taux * .01);
      assert.ok(rms(canal, canal.length - dix) < rms(canal, 0, dix) * .06, 'queue amortie');
    }
  }
});

test('son-drop : corps 150 Hz et clic 2 kHz superposés, bref et non métallique', () => {
  const { creer } = charger();
  for (const taux of [8000, 44100, 48000, 96000]) for (const graine of graines) {
    const { gauche, droite } = creer({ taux, graine });
    for (const a of [gauche, droite]) {
      const debut = Math.round(.010 * taux), court = Math.round(.008 * taux);
      const grave = amplitude(a, taux, 150, debut, a.length);
      const clic = amplitude(a, taux, 2000, 0, court);
      assert.ok(grave > .025);
      for (const f of [100, 200, 300]) assert.ok(grave > 5 * amplitude(a, taux, f, debut, a.length));
      assert.ok(clic > .012 && clic < .09);
      for (const f of [1100, 1500, 2500, 2800]) assert.ok(clic > 4 * amplitude(a, taux, f, 0, court));
      assert.ok(amplitude(a, taux, 2000, debut, a.length) < clic * .01, 'pas de sonnerie persistante');
      assert.ok(rms(a, 0, court) > clic * 5, 'grave dominant dès le contact');
    }
    let ecart = 0, energie = 0;
    for (let i = 0; i < gauche.length; i++) {
      ecart += (gauche[i] - droite[i]) ** 2;
      energie += gauche[i] ** 2;
    }
    assert.ok(ecart > 0 && ecart / energie < .001, 'impact centré, stéréo discrète');
  }
});

test('son-drop : déterminisme, variantes et mémoire indépendante', () => {
  const a = charger(), b = charger();
  const variantes = new Set();
  for (const graine of graines) {
    const options = Object.freeze({ taux: 44100, graine, force: .8, variante: 'doux' });
    const sortie = a.creer(options), attendu = empreinte(sortie);
    variantes.add(attendu);
    const autre = a.creer({ ...options, variante: 'dur' });
    assert.notEqual(empreinte(autre), attendu);
    assert.equal(empreinte(a.creer(options)), attendu);
    assert.equal(empreinte(b.creer(options)), attendu);
    sortie.gauche[10] = 123;
    sortie.droite[11] = 123;
    assert.equal(empreinte(a.creer(options)), attendu);
  }
  assert.equal(variantes.size, graines.length);
});

test('son-drop : force proportionnelle, silence et paramètres hors domaine', () => {
  const { creer } = charger();
  const a = creer(), faible = creer({ force: .25 });
  for (const canal of ['gauche', 'droite']) {
    for (let i = 0; i < a[canal].length; i++) assert.ok(Math.abs(faible[canal][i] - a[canal][i] * .25) < 1e-7);
    for (const force of [0, -1]) assert.ok(creer({ force })[canal].every(v => v === 0));
  }
  const attendu = empreinte(a);
  for (const options of [null, undefined, {}, false, 'pose', { force: NaN }, { taux: Infinity }, { graine: NaN }, { variante: {} }, { force: 2 }]) {
    assert.equal(empreinte(creer(options)), attendu);
  }
  assert.equal(creer({ taux: -1 }).gauche.length, 480);
  assert.equal(creer({ taux: 1e9 }).gauche.length, 11520);
});

test('son-drop : coût moyen inférieur à 60 ms par seconde synthétisée', () => {
  // Mesure les appels directs, hors chargement du script et calcul des contrôles.
  const { creer } = charger();
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 50; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let lot = 0; lot < 3; lot++) {
      const debut = performance.now();
      for (let i = 0; i < 200; i++) creer({ taux, graine: i + lot * 200 });
      mesures.push((performance.now() - debut) / (200 * .060));
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, taux + ' Hz : ' + mesures[1].toFixed(2) + ' ms/s');
  }
});
