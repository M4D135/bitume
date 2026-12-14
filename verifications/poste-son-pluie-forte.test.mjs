import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-pluie-forte.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-pluie-forte.js' });
const variantes = ['route', 'carrosserie'];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), Audio: interdit('Audio'), require: interdit('require'),
    setTimeout: interdit('setTimeout'), setInterval: interdit('setInterval') },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-pluie-forte', 'temoin']);
  const creer = contexte.BITUME.poste['son-pluie-forte'].creer;
  assert.equal(typeof creer, 'function');
  return creer;
}
function empreinte({ gauche, droite }) {
  return createHash('sha256').update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
    .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');
}
function verifier(son, taux, force = 1) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  const { gauche: g, droite: d } = son;
  assert.notEqual(g.buffer, d.buffer);
  let sommeG = 0, sommeD = 0, gg = 0, dd = 0, gd = 0, pic = 0, diff = 0, haut = 0;
  for (const canal of [g, d]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, taux * 10);
    assert.ok(Math.abs(canal[0] - canal[canal.length - 1]) < .045, 'raccord sans saut');
  }
  for (let i = 0; i < g.length; i++) {
    const l = g[i], r = d[i];
    assert.ok(Number.isFinite(l) && Number.isFinite(r), 'ni NaN ni infini');
    pic = Math.max(pic, Math.abs(l), Math.abs(r));
    sommeG += l; sommeD += r; gg += l*l; dd += r*r; gd += l*r;
    if (i) { diff += (l - g[i-1]) ** 2 + (r - d[i-1]) ** 2; }
    haut += l ** 4 + r ** 4;
  }
  assert.ok(pic < .9, 'crête sous 0,9');
  assert.ok(Math.abs(sommeG / g.length) < 1e-7 && Math.abs(sommeD / d.length) < 1e-7, 'pas de composante continue');
  const rms = Math.sqrt((gg + dd) / (2 * g.length));
  if (force === 0) { assert.equal(pic, 0); return { rms }; }
  assert.ok(rms > .025 * force && rms < .16 * force, 'niveau utile');
  const correlation = gd / Math.sqrt(gg * dd);
  assert.ok(correlation > -.15 && correlation < .95, 'stéréo ni mono ni opposition');
  const raccord = (g[0]-g.at(-1))**2 + (d[0]-d.at(-1))**2;
  assert.ok(raccord <= diff / (g.length-1), 'raccord sous la dérivée quadratique courante');
  return { rms, brillance: diff / (gg + dd), kurtosis: haut / (2 * g.length * rms**4) };
}

test('son-pluie-forte : module autonome, valeurs par défaut et taille', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|Audio|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  const defaut = creer(); verifier(defaut, 48000);
  assert.equal(empreinte(defaut), empreinte(creer({ taux: 48000, force: 1, variante: 'route', graine: 21 })));
  assert.equal(empreinte(defaut), empreinte(creer({ taux: NaN, force: NaN, graine: Infinity, variante: 'inconnue' })));
});

test('son-pluie-forte : durée, amplitude, DC, stéréo et raccord aux taux usuels', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const variante of variantes) verifier(creer({ taux, graine: 20261214, variante }), taux);
  }
});

test('son-pluie-forte : signatures distinctes, route brillante et impacts de tôle', () => {
  const creer = charger(), taux = 48000;
  for (const graine of [0, 21, 'averse']) {
    const route = creer({ taux, graine, variante: 'route' });
    const car = creer({ taux, graine, variante: 'carrosserie' });
    const a = verifier(route, taux), b = verifier(car, taux);
    assert.notEqual(empreinte(route), empreinte(car));
    assert.ok(a.brillance > b.brillance * 1.15, 'route plus brillante');
    assert.ok(b.kurtosis > a.kurtosis * 1.12, 'impacts de carrosserie plus saillants');
  }
});

test('son-pluie-forte : force silencieuse, graduée et bornée', () => {
  const creer = charger(), taux = 22050;
  for (const variante of variantes) {
    let avant = 0;
    for (const force of [0, .1, .35, .7, 1]) {
      const { rms } = verifier(creer({ taux, variante, force }), taux, force);
      if (force) assert.ok(rms > avant, 'intensité croissante');
      avant = rms;
    }
    assert.equal(empreinte(creer({ taux, variante, force: -1 })), empreinte(creer({ taux, variante, force: 0 })));
    assert.equal(empreinte(creer({ taux, variante, force: 2 })), empreinte(creer({ taux, variante, force: 1 })));
  }
});

test('son-pluie-forte : déterminisme, variantes numériques, graines et indépendance', () => {
  const a = charger(), b = charger(), taux = 16000;
  for (const [i, variante] of variantes.entries()) {
    const hashes = new Set();
    for (const graine of [0, -17, 0xffffffff, 'averse', '']) {
      const o = Object.freeze({ taux, variante, graine });
      const son = a(o), attendu = empreinte(son); hashes.add(attendu);
      a({ taux, graine: 51, variante: 1-i });
      assert.equal(empreinte(a(o)), attendu);
      assert.equal(empreinte(b({ ...o, variante: i })), attendu);
      son.gauche[0] = 123; son.droite[1] = -123;
      assert.equal(empreinte(a(o)), attendu);
    }
    assert.equal(hashes.size, 5);
  }
});

test('son-pluie-forte : calcul inférieur à 60 ms par seconde de son', () => {
  // Mesure du module dans un contexte natif (sans surcoût des garde-fous VM).
  const contexte = vm.createContext({}); script.runInContext(contexte);
  const creer = contexte.BITUME.poste['son-pluie-forte'].creer;
  for (const variante of variantes) {
    creer({ taux: 48000, variante, graine: 20 });
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now(); creer({ taux: 48000, variante, graine: i });
      mesures.push((performance.now() - debut) / 10);
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, variante + ' : ' + mesures[1].toFixed(2) + ' ms/s');
    console.log(variante + ' : ' + mesures[1].toFixed(2) + ' ms/s (médiane)');
  }
});
