import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-herbe-seche.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-herbe-seche.js' });
const graines = [0, 1, 161, -17, 0xffffffff, 'prairie sèche', ''];
const canaux = son => [son.gauche, son.droite];
const empreinte = son => createHash('sha256').update(Buffer.from(son.gauche.buffer))
  .update(Buffer.from(son.droite.buffer)).digest('hex');

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin }, Float32Array,
    Date: interdit('Date'), performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  const poste = contexte.BITUME.poste['son-herbe-seche'];
  assert.equal(typeof poste?.creer, 'function');
  return { contexte, creer: options => poste.creer(options) };
}

function mesurer(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  let energie = 0, pic = 0, produit = 0;
  for (const canal of canaux(son)) {
    assert.ok(canal instanceof Float32Array);
    assert.equal(canal.length, taux * 8, 'boucle exacte de huit secondes');
    let somme = 0, e = 0, deltas = 0;
    for (let i = 0; i < canal.length; i++) {
      const x = canal[i];
      assert.ok(Number.isFinite(x), 'ni NaN ni infini');
      somme += x; e += x * x; pic = Math.max(pic, Math.abs(x));
      if (i) deltas += (x - canal[i - 1]) ** 2;
    }
    assert.ok(Math.abs(somme / canal.length) < 1e-7, 'pas de composante continue');
    const jonction = Math.abs(canal[0] - canal[canal.length - 1]);
    const deltaRms = Math.sqrt(deltas / (canal.length - 1));
    assert.ok(jonction <= .04 * force + 1e-8, 'écart absolu à la boucle');
    assert.ok(jonction <= .25 * deltaRms + 1e-8, 'jonction sous le bruit naturel');
    energie += e / canal.length;
  }
  assert.ok(pic < .9, 'crête sous 0,9');
  if (force > 0) {
    const rms = Math.sqrt(energie / 2);
    assert.ok(rms > .045 * force && rms < .125 * force, 'niveau utile sans saturation');
    for (let i = 0; i < son.gauche.length; i++) produit += son.gauche[i] * son.droite[i];
    const correlation = 2 * produit / (son.gauche.length * energie);
    assert.ok(correlation > .35 && correlation < .95, 'stéréo cohérente, non monophonique');
  } else assert.equal(pic, 0);
  return pic;
}

test('herbe sèche : module autonome et registre préservé', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-herbe-seche', 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000, 'budget fichier');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b/);
  mesurer(creer(), 48000);
});

test('herbe sèche : amplitude, silence, durée, jonction et stéréo pour plusieurs taux et graines', () => {
  const { creer } = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, 161, 'prairie sèche']) mesurer(creer({ taux, graine, variante: 2 }), taux);
  }
  mesurer(creer({ taux: 44100, force: 0 }), 44100, 0);
});

test('herbe sèche : amplitude proportionnelle à la vitesse normalisée', () => {
  const { creer } = charger(), options = { taux: 48000, graine: 161, variante: 3 };
  const fort = creer({ ...options, force: 1 });
  for (const force of [.05, .25, .6, .9]) {
    const faible = creer({ ...options, force });
    mesurer(faible, options.taux, force);
    for (const nom of ['gauche', 'droite']) for (let i = 0; i < fort[nom].length; i++) {
      assert.ok(Math.abs(faible[nom][i] - force * fort[nom][i]) < 1e-7);
    }
  }
  assert.equal(empreinte(creer({ ...options, force: 2 })), empreinte(fort));
  mesurer(creer({ ...options, force: -1 }), options.taux, 0);
});

test('herbe sèche : déterminisme, variantes distinctes, aucune mutation ni mémoire partagée', () => {
  const a = charger(), b = charger(), signatures = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine, taux: 8000, force: .8, variante: 3 });
    const son = a.creer(o), signature = empreinte(son);
    signatures.add(signature);
    assert.notEqual(empreinte(a.creer({ ...o, variante: 4 })), signature);
    assert.equal(empreinte(a.creer(o)), signature);
    assert.equal(empreinte(b.creer(o)), signature);
    son.gauche[0] = 123;
    assert.equal(empreinte(a.creer(o)), signature);
  }
  assert.equal(signatures.size, graines.length);
});

test('herbe sèche : paramètres non finis, défauts et bornes de sécurité', () => {
  const { creer } = charger();
  const defaut = empreinte(creer());
  for (const options of [null, false, 0, '', {}, { taux: NaN, graine: NaN, force: NaN, variante: NaN },
    { taux: Infinity, graine: Infinity, force: -Infinity, variante: {} }]) {
    assert.equal(empreinte(creer(options)), defaut);
  }
  mesurer(creer({ taux: -1 }), 8000);
  mesurer(creer({ taux: 48000.3 }), 48000);
  mesurer(creer({ taux: 1e9 }), 192000);
});

test('herbe sèche : coût CPU inférieur à 60 ms par seconde de son', () => {
  const { creer } = charger();
  creer({ taux: 48000 }); // Préchauffage JIT, pas de cache de signal.
  for (const taux of [48000, 192000]) {
    const debut = performance.now();
    const son = creer({ taux, graine: 161, variante: 7 });
    const ms = (performance.now() - debut) / 8;
    assert.equal(son.gauche.length, taux * 8);
    assert.ok(ms < 60, taux + ' Hz : ' + ms.toFixed(2) + ' ms/s');
  }
});
