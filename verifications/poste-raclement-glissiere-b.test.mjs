import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/raclement-glissiere-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/raclement-glissiere-b.js' });
const nom = 'raclement-glissiere-b';
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit, fetch: interdit,
    Image: interdit, require: interdit, WebSocket: interdit, document: undefined,
    performance: Object.freeze({ now: interdit }) }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext("Math.random = () => { throw new Error('Dépendance interdite'); }; Object.freeze(Math);", contexte);
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), [nom, 'temoin']);
  return contexte.BITUME.poste[nom].creer;
}
function empreinte(s) {
  const h = createHash('sha256');
  for (const c of [s.gauche, s.droite]) h.update(Buffer.from(c.buffer, c.byteOffset, c.byteLength));
  return h.digest('hex');
}
function stats(c) {
  let crete = 0, somme = 0, energie = 0;
  for (const x of c) {
    assert.ok(Number.isFinite(x), 'ni NaN ni infini');
    crete = Math.max(crete, Math.abs(x)); somme += x; energie += x*x;
  }
  return { crete, dc: somme/c.length, rms: Math.sqrt(energie/c.length) };
}
function rms(c, a, b) {
  let e = 0; for (let i = a; i < b; i++) e += c[i]*c[i];
  return Math.sqrt(e/(b-a));
}
test('module autonome, taille et interface du registre', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|WebSocket|require)\b/);
  const creer = charger();
  assert.equal(typeof creer, 'function');
  assert.equal(empreinte(creer()), empreinte(creer({})));
});
test('durée 1,8 s, stéréo, amplitudes, continu et extinction', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 50000, 96000, 192000]) {
    for (const graine of [0, 446, -17, 'lisse']) {
      const s = creer({ taux, graine });
      assert.deepEqual(Object.keys(s).sort(), ['droite', 'gauche']);
      for (const c of [s.gauche, s.droite]) {
        assert.ok(c instanceof Float32Array);
        assert.equal(c.length, Math.round(1.8*taux));
        const v = stats(c);
        assert.ok(v.crete < .9 && v.crete > .12);
        assert.ok(Math.abs(v.dc) < 1e-7);
        assert.ok(v.rms > .015);
        assert.ok(c[0] === 0 && c[c.length-1] === 0);
        assert.ok(rms(c, Math.round(1.7*taux), c.length) < v.rms*.12);
      }
      assert.notDeepEqual(s.gauche, s.droite);
    }
  }
});
test('rebonds irréguliers : contact initial, relâchement, reprises et résonance', () => {
  const { gauche: c } = charger()({ taux: 48000, graine: 446 });
  const e = (a,b) => rms(c, Math.round(a*48000), Math.round(b*48000));
  assert.ok(e(.02,.12) > e(.285,.325)*1.5);
  assert.ok(e(.35,.41) > e(.285,.325)*1.3);
  assert.ok(e(.92,.98) > e(.85,.89)*1.3);
  assert.ok(e(1.59,1.66) > e(1.73,1.79)*2);
});
test('déterminisme, diversité des graines et variantes, sans état partagé', () => {
  const creer = charger(), autre = charger();
  const o = Object.freeze({ taux: 44100, graine: 'acier', variante: 2, force: .8 });
  const h = empreinte(creer(o));
  const a = creer(o), b = creer(o); a.gauche.fill(0);
  assert.equal(empreinte(b), h);
  assert.notEqual(empreinte(creer({ ...o, graine: 'tôle' })), h);
  assert.notEqual(empreinte(creer({ ...o, variante: 3 })), h);
  assert.equal(empreinte(creer(o)), h);
  assert.equal(empreinte(autre(o)), h);
});
test('force proportionnelle, silence à zéro et paramètres hors domaine', () => {
  const creer = charger(), o = { taux: 48000, graine: 17 };
  const a = creer(o), b = creer({ ...o, force: .25 });
  assert.ok(Math.abs(stats(b.gauche).rms / stats(a.gauche).rms - .25) < 1e-6);
  assert.ok(creer({ ...o, force: 0 }).gauche.every(x => x === 0));
  assert.equal(empreinte(creer({ ...o, force: 9 })), empreinte(a));
  assert.equal(empreinte(creer({ taux: NaN, graine: Infinity, variante: null, force: NaN })), empreinte(creer()));
});
test('budget CPU : moins de 60 ms par seconde à 48 et 192 kHz, après chauffe', (t) => {
  // Mesure en contexte natif, sans surcoût des appels inter-contextes de vm.
  const registre = {};
  new Function('globalThis', source)(registre);
  const creer = registre.BITUME.poste[nom].creer;
  for (const taux of [48000, 192000]) {
    for (let i = 0; i < 5; i++) creer({ taux, graine: i });
    const mesures = [];
    for (let tour = 0; tour < 3; tour++) {
      const debut = performance.now();
      for (let i = 0; i < 6; i++) creer({ taux, graine: i + tour*6 });
      mesures.push((performance.now()-debut)/10.8);
    }
    mesures.sort((a,b) => a-b);
    t.diagnostic(`${taux} Hz : ${mesures[1].toFixed(2)} ms/s`);
    assert.ok(mesures[1] < 60, `${taux} Hz : ${mesures[1].toFixed(2)} ms/s`);
  }
});
