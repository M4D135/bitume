import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pluie-casque-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pluie-casque-b.js' });
function charger(isole = false) {
  if (!isole) {
    const registre = { poste: {} };
    const code = source.replace(/globalThis\.BITUME = globalThis\.BITUME \|\| \{\}/, 'registre');
    return new Function('registre', code + "\nreturn registre.poste['pluie-casque-b'].creer;")(registre);
  }
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), require: interdit('require'),
    XMLHttpRequest: interdit('XHR'), WebSocket: interdit('WebSocket'),
    setTimeout: interdit('timer'), Image: interdit('Image') }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext("Math.random = () => { throw new Error('Math.random interdit'); }; Object.freeze(Math);", contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pluie-casque-b', 'temoin']);
  return contexte.BITUME.poste['pluie-casque-b'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function stats(x) {
  let somme = 0, e = 0, pic = 0, delta = 0, maxDelta = 0;
  for (let i = 0; i < x.length; i++) {
    assert.ok(Number.isFinite(x[i]), 'échantillon fini');
    somme += x[i]; e += x[i] * x[i]; pic = Math.max(pic, Math.abs(x[i]));
    if (i) { const d = x[i] - x[i - 1]; delta += d * d; maxDelta = Math.max(maxDelta, Math.abs(d)); }
  }
  return { dc: somme / x.length, rms: Math.sqrt(e / x.length), pic,
    saut: Math.abs(x[0] - x[x.length - 1]), pente: Math.sqrt(delta / (x.length - 1)), maxDelta };
}
function verifier(son, taux, actif = true) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const x of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(x), '[object Float32Array]');
    assert.equal(x.length, 6 * taux);
    const s = stats(x);
    assert.ok(s.pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(s.dc) < 1e-7, 'pas de continu');
    assert.ok(s.saut <= Math.max(.000001, s.maxDelta), 'pas de discontinuité hors enveloppe');
    assert.ok(s.saut <= 12 * s.pente + 1e-6, 'raccord comparable aux variations naturelles');
    if (actif) {
      assert.ok(s.rms > .001 && s.rms < .20, 'fond de pluie présent');
      assert.ok(s.pic / s.rms > 4, 'impacts distincts du fond');
    } else assert.equal(s.pic, 0);
  }
}

test('pluie-casque-b : module autonome, taille et interface', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  const creer = charger();
  verifier(creer(), 48000);
  verifier(charger(true)({ taux: 8000, graine: 44 }), 8000);
});

test('pluie-casque-b : durée, amplitude, finitude, continu et raccord selon graine/taux/force', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, -17, 'visière', 444]) {
      verifier(creer({ taux, graine, force: .68, variante: 'pluie' }), taux);
    }
  }
  for (const force of [0, .05, .25, 1, 2, -1]) verifier(creer({ taux: 44100, force }), 44100, force > 0);
});

test('pluie-casque-b : déterminisme, variantes et indépendance des tableaux', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 22050, graine: 'casque', force: .7, variante: 2 });
  const x = a(o), h = empreinte(x);
  assert.equal(empreinte(b(o)), h);
  assert.notEqual(empreinte(a({ ...o, graine: 11 })), h);
  assert.notEqual(empreinte(a({ ...o, variante: 3 })), h);
  x.gauche[0] = 123; x.droite[0] = 456;
  assert.equal(empreinte(a(o)), h);
  assert.equal(empreinte(a({})), empreinte(a({ taux: NaN, force: Infinity, graine: {}, variante: [] })));
  assert.equal(empreinte(a(null)), empreinte(a()));
  assert.equal(a({ taux: -1 }).gauche.length, 48000);
  assert.equal(a({ taux: 1e9 }).gauche.length, 1152000);
});

test('pluie-casque-b : stéréo, densité et absence de motif répétitif court', () => {
  const creer = charger();
  const taux = 48000, { gauche: l, droite: r } = creer({ taux, graine: 444 });
  let ll = 0, rr = 0, lr = 0;
  for (let i = 0; i < l.length; i++) { ll += l[i] ** 2; rr += r[i] ** 2; lr += l[i] * r[i]; }
  const corr = lr / Math.sqrt(ll * rr);
  assert.ok(corr > .15 && corr < .96, 'fond commun et localisation des impacts');
  for (const retard of [.1, .2, .5, 1, 2].map(t => Math.round(t * taux))) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = retard; i < l.length; i += 4) {
      xy += l[i] * l[i - retard]; xx += l[i] ** 2; yy += l[i - retard] ** 2;
    }
    assert.ok(Math.abs(xy / Math.sqrt(xx * yy)) < .18, 'pas de motif à ' + retard / taux + ' s');
  }
  const faibles = stats(creer({ taux, graine: 444, force: .2 }).gauche).rms;
  const forts = stats(creer({ taux, graine: 444, force: 1 }).gauche).rms;
  assert.ok(forts > 2 * faibles, 'intensité de la pluie modulable');
  // Les gouttes donnent des crêtes locales irrégulières et le fond ne tombe jamais à zéro.
  const fenetre = taux / 10;
  for (let i = 0; i < l.length; i += fenetre) {
    let e = 0;
    for (let j = i; j < i + fenetre; j++) e += l[j] ** 2;
    assert.ok(e / fenetre > 1e-6, 'fond continu');
  }
});

test('pluie-casque-b : calcul natif inférieur à 60 ms par seconde de son', () => {
  // Mesure dans le contexte natif pour ne pas chronométrer les accès VM.
  const creer = charger();
  creer({ taux: 48000, force: 1 });
  for (const taux of [48000, 192000]) {
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      creer({ taux, force: 1, graine: i });
      mesures.push((performance.now() - debut) / 6);
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, taux + ' Hz : ' + mesures[1].toFixed(2) + ' ms/s');
  }
});
