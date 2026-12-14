import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-ambiant-ui.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-ambiant-ui.js' });
const nom = 'son-ambiant-ui';
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    require: interdit('require'), setTimeout: interdit('setTimeout'),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  assert.equal(typeof contexte.BITUME.poste[nom].creer, 'function');
  return contexte.BITUME.poste[nom].creer;
}
function empreinte({ gauche, droite }) {
  return createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
}
function verifier({ gauche, droite }, taux) {
  const n = taux * 30;
  for (const canal of [gauche, droite]) {
    assert.equal(Object.prototype.toString.call(canal), '[object Float32Array]');
    assert.equal(canal.length, n);
    let somme = 0, energie = 0, crete = 0;
    for (const v of canal) {
      assert.ok(Number.isFinite(v), 'ni NaN ni infini');
      somme += v; energie += v * v; crete = Math.max(crete, Math.abs(v));
    }
    assert.ok(crete < .008 && crete < .9, 'bourdon très faible');
    assert.ok(Math.abs(somme / n) < 2e-9, 'absence de composante continue');
    const rms = Math.sqrt(energie / n);
    assert.ok(rms > .0028 && rms < .0036, 'niveau RMS discret');
    const raccord = canal[0] - canal[n - 1];
    assert.ok(Math.abs(raccord) < .25 / taux * 10, 'pas de saut à la couture');
    assert.ok(Math.abs(raccord - (canal[1] - canal[0])) < 1e-5, 'pente continue après couture');
    assert.ok(Math.abs(raccord - (canal[n - 1] - canal[n - 2])) < 1e-5, 'pente continue avant couture');
    let re = 0, im = 0, e = 0;
    for (let i = 0; i < taux; i++) {
      const p = 2 * Math.PI * 60 * i / taux, v = canal[i];
      re += v * Math.cos(p); im += v * Math.sin(p); e += v * v;
    }
    const amplitude = 2 * Math.hypot(re, im) / taux;
    assert.ok(amplitude > .004 && amplitude < .005, 'porteuse à 60 Hz');
    assert.ok(amplitude ** 2 / (2 * e / taux) > .94, '60 Hz dominant');
  }
  assert.notEqual(gauche.buffer, droite.buffer);
  let milieu = 0, cote = 0;
  for (let i = 0; i < n; i++) {
    milieu += ((gauche[i] + droite[i]) * .5) ** 2;
    cote += ((gauche[i] - droite[i]) * .5) ** 2;
  }
  assert.ok(cote / milieu > .0001 && cote / milieu < .01, 'grain stéréo discret et compatible mono');
}

test('module autonome et taille bornée', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|import|export)\b/);
  charger();
});

test('30 secondes, spectre, amplitudes, stéréo et couture à plusieurs taux', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 48001, 96000, 192000]) {
    verifier(creer({ taux, graine: taux, variante: 'graphite' }), taux);
  }
});

test('graine, variante, indépendance entre VM et appels', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ taux: 8000, graine: 'ambre', variante: 2 });
  const a = creer(o), h = empreinte(a);
  assert.notEqual(empreinte(creer({ ...o, graine: 0 })), h);
  assert.notEqual(empreinte(creer({ ...o, variante: 3 })), h);
  assert.equal(empreinte(creer(o)), h);
  assert.equal(empreinte(autre(o)), h);
  a.gauche[0] = 123;
  assert.equal(empreinte(creer(o)), h);
  assert.deepEqual(o, { taux: 8000, graine: 'ambre', variante: 2 });
});

test('force linéaire, silence et paramètres invalides', () => {
  const creer = charger(), taux = 8000;
  const a = creer({ taux }), b = creer({ taux, force: .25 });
  for (const c of ['gauche', 'droite']) {
    for (let i = 0; i < a[c].length; i++) assert.ok(Math.abs(a[c][i] * .25 - b[c][i]) < 1e-9);
    assert.ok(creer({ taux, force: -1 })[c].every(v => v === 0));
  }
  assert.equal(empreinte(a), empreinte(creer({ taux, force: Infinity, graine: NaN, variante: null })));
  assert.equal(empreinte(a), empreinte(creer({ taux, force: 2 })));
  assert.equal(empreinte(a), empreinte(creer({ taux: -123 })));
  const defaut = creer();
  assert.equal(defaut.gauche.length, 48000 * 30);
  assert.equal(empreinte(defaut), empreinte(creer({ taux: NaN })));
});

test('coût de synthèse inférieur à 60 ms par seconde audio', () => {
  const creer = charger();
  creer({ taux: 8000 });
  for (const taux of [48000, 192000]) {
    const debut = performance.now();
    const resultat = creer({ taux, graine: 49 });
    const ms = (performance.now() - debut) / 30;
    assert.equal(resultat.gauche.length, taux * 30);
    assert.ok(ms < 60, 'coût mesuré : ' + ms.toFixed(2) + ' ms/s');
    console.log(taux + ' Hz : ' + ms.toFixed(2) + ' ms/s');
  }
});
