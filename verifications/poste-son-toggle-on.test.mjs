import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-toggle-on.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-toggle-on.js' });
const nom = 'son-toggle-on';
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit, fetch: interdit,
    require: interdit, Image: interdit, WebSocket: interdit, XMLHttpRequest: interdit,
    performance: { now: interdit }, crypto: { getRandomValues: interdit },
    setTimeout: interdit, setInterval: interdit
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return contexte.BITUME.poste[nom].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');
function verifier(s, taux, force = 1) {
  assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
  let crete = 0;
  for (const c of [s.gauche, s.droite]) {
    assert.ok(c instanceof Float32Array);
    assert.equal(c.length, Math.round(taux * .1));
    assert.ok(c[0] === 0 && c.at(-1) === 0, 'extrémités silencieuses');
    let somme = 0;
    for (const v of c) {
      assert.ok(Number.isFinite(v), 'ni NaN ni infini');
      assert.ok(Math.abs(v) < .9, 'aucune saturation');
      somme += v; crete = Math.max(crete, Math.abs(v));
    }
    assert.ok(Math.abs(somme / c.length) < 1e-8, 'composante continue nulle');
  }
  assert.notEqual(s.gauche.buffer, s.droite.buffer);
  assert.ok(Math.abs(crete - .72 * force) < 1e-6);
}
function rms(c, a, b) {
  let e = 0;
  for (let i = a; i < b; i++) e += c[i] ** 2;
  return Math.sqrt(e / (b - a));
}
function puissance(c, taux, f, debut, fin) {
  let re = 0, im = 0;
  for (let i = debut; i < fin; i++) {
    const p = 2 * Math.PI * f * i / taux;
    re += c[i] * Math.cos(p); im += c[i] * Math.sin(p);
  }
  return re * re + im * im;
}

test('toggle-on : module autonome, taille et valeurs par défaut', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|AudioContext)\b/);
  verifier(creer(), 48000);
  for (const o of [null, false, 0, 'x', {}, { taux: NaN, force: Infinity, graine: NaN }]) {
    assert.equal(empreinte(creer(o)), empreinte(creer()));
  }
});

test('toggle-on : durée 100 ms, amplitudes, silence et taux multiples', () => {
  const creer = charger();
  for (const taux of [8000, 11025, 22050, 44100, 48000, 96000, 192000]) {
    for (const force of [0, .35, 1]) verifier(creer({ taux, force, graine: 45 }), taux, force);
  }
  verifier(creer({ taux: -1, force: -1 }), 8000, 0);
  verifier(creer({ taux: 1e9, force: 9 }), 192000);
});

test('toggle-on : contact court, résonance 1200 Hz et queue amortie', () => {
  const creer = charger();
  const taux = 48000;
  for (const graine of [0, 45, -1, 'acier']) {
    const s = creer({ taux, graine });
    for (const c of [s.gauche, s.droite]) {
      const debut = rms(c, 0, 960), milieu = rms(c, 960, 1920), fin = rms(c, 3840, 4800);
      assert.ok(debut > milieu * 1.8 && milieu > fin * 5 && fin > .001);
      const pic = puissance(c, taux, 1200, 960, 3840);
      for (const f of [600, 800, 1000, 1100, 1300, 1400, 1600, 2400, 3600]) {
        assert.ok(pic > 10 * puissance(c, taux, f, 960, 3840), 'résonance dominante 1200 Hz');
      }
      assert.ok(Math.abs(c.at(-2)) < .001, 'fin sans coupure');
    }
    assert.notDeepEqual(s.gauche, s.droite, 'stéréo étroite non dupliquée');
  }
});

test('toggle-on : déterminisme, variantes, force et buffers indépendants', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 44100, graine: 'acier', variante: 2, force: .8 });
  const a = creer(options), h = empreinte(a);
  creer({ graine: 12, variante: 'x' });
  assert.equal(empreinte(creer(options)), h);
  assert.equal(empreinte(autre(options)), h);
  for (const mod of [{ graine: 'cuivre' }, { variante: 3 }, { force: .4 }]) {
    assert.notEqual(empreinte(creer({ ...options, ...mod })), h);
  }
  a.gauche.fill(0); a.droite.fill(0);
  assert.equal(empreinte(creer(options)), h);
});

test('toggle-on : synthèse native sous 60 ms par seconde à 48 kHz', () => {
  const global = {};
  vm.compileFunction(source, ['globalThis'])(global);
  const creer = global.BITUME.poste[nom].creer;
  for (let i = 0; i < 20; i++) creer({ graine: i });
  let meilleur = Infinity;
  for (let passe = 0; passe < 3; passe++) {
    const t = performance.now();
    for (let i = 0; i < 30; i++) creer({ graine: i });
    meilleur = Math.min(meilleur, (performance.now() - t) / 3);
  }
  assert.ok(meilleur < 60, `${meilleur.toFixed(2)} ms par seconde de son`);
  console.log(`toggle-on : ${meilleur.toFixed(2)} ms/s à 48 kHz`);
});
