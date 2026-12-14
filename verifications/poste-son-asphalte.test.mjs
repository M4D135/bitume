import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-asphalte.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-asphalte.js' });
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    crypto: { getRandomValues: interdit('crypto.getRandomValues') },
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-asphalte', 'temoin']);
  return contexte.BITUME.poste['son-asphalte'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function mesures(v) {
  let s = 0, e = 0, p = 0, delta = 0, maxDelta = 0;
  for (let i = 0; i < v.length; i++) {
    const x = v[i];
    assert.ok(Number.isFinite(x), 'échantillon fini');
    s += x; e += x * x; p = Math.max(p, Math.abs(x));
    if (i) { const d = x - v[i - 1]; delta += d * d; maxDelta = Math.max(maxDelta, Math.abs(d)); }
  }
  return { rms: Math.sqrt(e / v.length), dc: s / v.length, p,
    saut: Math.abs(v[0] - v[v.length - 1]), rmsDelta: Math.sqrt(delta / (v.length - 1)), maxDelta };
}
function verifier(son, taux) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const v of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(v), '[object Float32Array]');
    assert.equal(v.length, taux * 12);
    const m = mesures(v);
    assert.ok(m.p < .9, 'crête sous 0,9');
    assert.ok(Math.abs(m.dc) < 1e-8, 'sans composante continue');
    assert.ok(m.saut <= m.maxDelta + 1e-8 && m.saut <= 7 * m.rmsDelta + 1e-8, 'raccord sans saut atypique');
  }
}
// Goertzel sur seize fenêtres réparties sur les douze secondes : on mesure
// une bande de bruit, non une sinusoïde isolée ni une seule trame chanceuse.
function puissance(son, f, taux) {
  const n = 2048, c = 2 * Math.cos(2 * Math.PI * f / taux);
  let total = 0;
  for (let k = 0; k < 16; k++) {
    let a = 0, b = 0;
    const debut = Math.floor(k * (son.gauche.length - n) / 15);
    for (let j = 0; j < n; j++) {
      const x = (son.gauche[debut + j] + son.droite[debut + j]) * .5;
      const z = x + c * a - b; b = a; a = z;
    }
    total += a * a + b * b - c * a * b;
  }
  return total / 16;
}
function pic(son, taux) {
  let meilleur = -1, frequence = 0;
  for (let f = 200; f <= 1400; f += 50) {
    const p = (puissance(son, f - 25, taux) + puissance(son, f, taux) + puissance(son, f + 25, taux)) / 3;
    if (p > meilleur) { meilleur = p; frequence = f; }
  }
  return frequence;
}

test('asphalte : module autonome et taille sous 14 Ko', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  const creer = charger();
  assert.equal(typeof creer, 'function');
  verifier(creer(), 48000);
});

test('asphalte : durée, amplitude, DC et raccord, graines et taux multiples', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const [graine, force, variante] of [[0, 1, 0], ['bitume', .65, -1], [0xffffffff, .25, 1]]) {
      verifier(creer({ taux, graine, force, variante }), taux);
    }
  }
});

test('asphalte : silence à l’arrêt et force croissante', () => {
  const creer = charger(), taux = 16000;
  const silence = creer({ taux, force: 0 });
  assert.equal(mesures(silence.gauche).p, 0);
  assert.equal(mesures(silence.droite).p, 0);
  let precedent = 0;
  for (const force of [.05, .25, .65, 1]) {
    const rms = mesures(creer({ taux, force }).gauche).rms;
    assert.ok(rms > precedent); precedent = rms;
  }
});

test('asphalte : fréquence croissante, pic vers 800 Hz, aigus atténués', () => {
  const creer = charger(), taux = 48000;
  const lent = creer({ taux, graine: 46, force: .25 });
  const moyen = creer({ taux, graine: 46, force: .65 });
  const rapide = creer({ taux, graine: 46, force: 1 });
  const pics = [lent, moyen, rapide].map(son => pic(son, taux));
  assert.ok(pics[0] < pics[1] && pics[1] < pics[2], 'pics : ' + pics.join(', '));
  assert.ok(pics[2] >= 650 && pics[2] <= 950, 'pic rapide : ' + pics[2]);
  assert.ok(puissance(rapide, 4000, taux) < puissance(rapide, 800, taux) * .2);
});

test('asphalte : charge et stéréo en virage', () => {
  const creer = charger(), taux = 22050;
  const droit = creer({ taux, force: 1, variante: 0 });
  const g = creer({ taux, force: 1, variante: 'gauche' });
  const d = creer({ taux, force: 1, variante: 'droite' });
  const rms = son => [mesures(son.gauche).rms, mesures(son.droite).rms];
  const [gg, gd] = rms(g), [dg, dd] = rms(d), [ag, ad] = rms(droit);
  assert.ok(gd > gg * 1.15 && dg > dd * 1.15);
  assert.ok(Math.abs(ag / ad - 1) < .05);
  assert.ok(gg * gg + gd * gd > ag * ag + ad * ad);
  assert.notEqual(empreinte(d), empreinte(g));
  assert.equal(empreinte(g), empreinte(creer({ taux, force: 1, variante: -1 })));
});

test('asphalte : déterminisme, options invalides, tableaux indépendants', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 8000, force: .72, graine: 'asphalte', variante: .3 });
  const a = creer(options), attendu = empreinte(a);
  assert.notEqual(empreinte(creer({ ...options, graine: 'autre' })), attendu);
  const b = creer(options);
  assert.equal(empreinte(b), attendu);
  assert.equal(empreinte(autre(options)), attendu);
  a.gauche[0] = 123;
  assert.equal(empreinte(b), attendu);
  assert.equal(empreinte(creer(options)), attendu);
  const defaut = empreinte(creer({ taux: 8000 }));
  for (const invalide of [NaN, Infinity, null, {}, 'invalide']) {
    assert.equal(empreinte(creer({ taux: 8000, force: invalide, graine: NaN, variante: invalide })), defaut);
  }
  assert.equal(empreinte(creer({ taux: 8000, force: 2 })), empreinte(creer({ taux: 8000, force: 1 })));
});

test('asphalte : budget de calcul inférieur à 60 ms/s', () => {
  const creer = charger();
  for (const taux of [48000, 192000]) {
    creer({ taux, force: 1, variante: .8 });
    const durees = [];
    for (let k = 0; k < 3; k++) {
      const debut = performance.now();
      creer({ taux, force: 1, variante: .8, graine: k });
      durees.push((performance.now() - debut) / 12);
    }
    const mediane = durees.sort((a, b) => a - b)[1];
    console.log('asphalte : ' + taux + ' Hz, ' + mediane.toFixed(2) + ' ms/s');
    assert.ok(mediane < 60, 'budget temps : ' + mediane.toFixed(2) + ' ms/s');
  }
});
