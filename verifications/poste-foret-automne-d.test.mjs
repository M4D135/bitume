import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/foret-automne-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/foret-automne-d.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Date: interdit,
    fetch: interdit, XMLHttpRequest: interdit, WebSocket: interdit, Image: interdit,
    require: interdit, performance: { now: interdit }, crypto: { getRandomValues: interdit } },
    { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = () => { throw new Error("Math.random"); }; Object.freeze(Math)', contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['foret-automne-d', 'temoin']);
  // Le contrat est validé en VM ; les longs buffers sont générés dans le realm natif.
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  return vm.compileFunction(source + '\n;return globalThis.BITUME.poste["foret-automne-d"].creer;',
    ['globalThis', 'Math', 'Date', 'fetch', 'require'])({ BITUME: { poste: {} } }, math, interdit, interdit, interdit);
}
function empreinte(son) {
  const h = createHash('sha256');
  for (const a of [son.gauche, son.droite]) h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  return h.digest('hex');
}
function verifier(son, taux, silencieux = false) {
  assert.deepEqual(Object.keys(son).sort(), ['droite', 'gauche']);
  assert.notEqual(son.gauche.buffer, son.droite.buffer);
  for (const a of [son.gauche, son.droite]) {
    assert.equal(Object.prototype.toString.call(a), '[object Float32Array]');
    assert.equal(a.length, taux * 10);
    let somme = 0, carre = 0, pas = 0, max = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      assert.ok(Number.isFinite(x));
      somme += x; carre += x*x; max = Math.max(max, Math.abs(x));
      if (i) pas += (x-a[i-1])**2;
    }
    assert.ok(max < .9, 'crête');
    assert.ok(Math.abs(somme/a.length) < 1e-8, 'composante continue');
    if (silencieux) assert.equal(max, 0);
    else {
      assert.ok(Math.sqrt(carre/a.length) > .002, 'ambiance non silencieuse');
      assert.ok(Math.abs(a[0]-a[a.length-1]) < 8*Math.sqrt(pas/(a.length-1)), 'pas de raccord aberrant');
      const m = Math.floor(taux*.10);
      let debut = 0, fin = 0;
      for (let i = 0; i < m; i++) { debut += a[i]**2; fin += a[a.length-1-i]**2; }
      assert.ok(debut > fin*.20 && fin > debut*.20, 'raccord sans coupure ni silence');
    }
  }
  if (!silencieux) {
    let gd = 0, gg = 0, dd = 0;
    for (let i = 0; i < son.gauche.length; i++) {
      const g = son.gauche[i], d = son.droite[i]; gd += g*d; gg += g*g; dd += d*d;
    }
    assert.ok(Math.abs(gd/Math.sqrt(gg*dd)) < .95, 'stéréo réelle');
  }
}

test('module autonome et taille', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(typeof charger(), 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
});
test('10 s, échantillons finis, crête, DC et boucle stéréo', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    verifier(creer({ taux, graine: taux, force: 1 }), taux);
  }
  for (const graine of [0, -17, 631, 0xffffffff, 'lisière']) verifier(creer({ taux: 16000, graine }), 16000);
});
test('déterminisme, diversité, absence de partage et options intactes', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ taux: 16000, graine: 'lisière', force: .8, variante: 'sec' });
  const a = creer(o), attendu = empreinte(a);
  assert.notEqual(empreinte(creer({ ...o, graine: 3 })), attendu);
  assert.notEqual(empreinte(creer({ ...o, variante: 2 })), attendu);
  assert.equal(empreinte(creer(o)), attendu);
  assert.equal(empreinte(autre(o)), attendu);
  a.gauche.fill(0); a.droite.fill(0);
  assert.equal(empreinte(creer(o)), attendu);
});
test('force et replis numériques', () => {
  const creer = charger();
  verifier(creer({ taux: 8000, force: 0 }), 8000, true);
  verifier(creer({ taux: 8000, force: -1 }), 8000, true);
  const base = { taux: 8000, graine: 1 };
  const fort = creer({ ...base, force: 1 }), faible = creer({ ...base, force: .25 });
  for (let i = 0; i < fort.gauche.length; i++) assert.ok(Math.abs(faible.gauche[i] - fort.gauche[i]*.25) < 1e-7);
  assert.equal(empreinte(creer({ taux: 8000, graine: NaN, force: NaN, variante: Infinity })), empreinte(creer({ taux: 8000 })));
  assert.equal(creer({ taux: Infinity }).gauche.length, 480000);
});
test('coût de synthèse hors VM isolée : moins de 60 ms/s à 48 kHz', () => {
  const creer = vm.compileFunction(source + '\n;return globalThis.BITUME.poste["foret-automne-d"].creer;', ['globalThis'])({});
  creer({ taux: 48000, graine: 631 });
  const t = performance.now();
  creer({ taux: 48000, graine: 42, force: 1 });
  const ms = (performance.now()-t)/10;
  assert.ok(ms < 60, `synthèse : ${ms.toFixed(2)} ms/s`);
});
