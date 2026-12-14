import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-countdown-go.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-countdown-go.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit, fetch: interdit,
    XMLHttpRequest: interdit, WebSocket: interdit, Image: interdit, require: interdit,
    performance: Object.freeze({ now: interdit }), crypto: Object.freeze({ getRandomValues: interdit })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-countdown-go', 'temoin']);
  return contexte.BITUME.poste['son-countdown-go'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function stats(a, debut = 0, fin = a.length) {
  let crete = 0, somme = 0, energie = 0;
  for (let i = debut; i < fin; i++) {
    const x = a[i];
    assert.ok(Number.isFinite(x), 'ni NaN ni infini');
    crete = Math.max(crete, Math.abs(x)); somme += x; energie += x * x;
  }
  return { crete, dc: somme / (fin - debut), rms: Math.sqrt(energie / (fin - debut)) };
}
function frequence(a, taux, debut, duree) {
  const i0 = Math.round(debut * taux), i1 = Math.round((debut + duree) * taux);
  let cycles = 0;
  for (let i = i0 + 1; i < i1; i++) if (a[i - 1] <= 0 && a[i] > 0) cycles++;
  return cycles / duree;
}

test('signal départ : registre autonome, taille et interdictions', () => {
  assert.equal(typeof charger(), 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|AudioContext)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('signal départ : 7 s, stéréo, cinq bips de 120 ms à 1 Hz et 2 s continues', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 96000, 192000]) {
    const { gauche, droite } = creer({ taux, graine: 'départ' });
    for (const a of [gauche, droite]) {
      assert.ok(a instanceof Float32Array);
      assert.equal(a.length, 7 * taux);
      let precedent = 0;
      for (let k = 0; k < 5; k++) {
        const debut = k * taux, fin = debut + Math.round(.12 * taux);
        assert.equal(a[debut], 0); assert.equal(a[fin - 1], 0);
        const s = stats(a, debut, fin);
        assert.ok(s.rms > precedent && s.rms > .15);
        precedent = s.rms;
        assert.ok(Math.abs(s.dc) < 1e-7);
        assert.equal(stats(a, fin, (k + 1) * taux).crete, 0, 'silence entre bips');
        assert.ok(Math.abs(frequence(a, taux, k + .02, .08) - 1000) <= 15);
      }
      assert.equal(a[5 * taux], 0); assert.equal(a[a.length - 1], 0);
      for (let k = 0; k < 20; k++) {
        assert.ok(stats(a, Math.round((5 + k * .1) * taux), Math.round((5 + (k + 1) * .1) * taux)).rms > .2);
      }
      assert.ok(Math.abs(stats(a, 5 * taux).dc) < 1e-7);
      const s = stats(a);
      assert.ok(s.crete > .7 && s.crete < .9);
      assert.ok(Math.abs(s.dc) < 1e-7);
    }
    assert.notEqual(gauche.buffer, droite.buffer);
    assert.notDeepEqual(gauche, droite);
  }
});

test('signal départ : balayage continu 1–4 kHz et crescendo, limité par Nyquist', () => {
  const creer = charger();
  for (const taux of [8000, 44100, 48000, 96000]) {
    const { gauche } = creer({ taux });
    const fMax = Math.min(4000, .48 * taux);
    let derniere = 0;
    for (const t of [.05, .25, .75, 1.25, 1.85, 1.9]) {
      const f = frequence(gauche, taux, 5 + t, .05);
      assert.ok(Math.abs(f - (1000 + (fMax - 1000) * (t + .025) / 2)) <= 25, `fréquence ${f} à ${t}s`);
      assert.ok(f > derniere && f < taux / 2); derniere = f;
    }
    assert.ok(stats(gauche, Math.round(6.7 * taux), Math.round(6.9 * taux)).rms > 1.3 * stats(gauche, Math.round(5.1 * taux), Math.round(5.3 * taux)).rms);
  }
});

test('signal départ : déterminisme, graines, variantes et indépendance', () => {
  const creer = charger(), autre = charger();
  const options = Object.freeze({ taux: 44100, graine: 'bitume', variante: 2, force: .75 });
  const a = creer(options), h = empreinte(a);
  creer({ graine: -17, variante: 'course' });
  assert.equal(empreinte(creer(options)), h);
  assert.equal(empreinte(autre(options)), h);
  assert.notEqual(empreinte(creer({ ...options, graine: 'autre' })), h);
  assert.notEqual(empreinte(creer({ ...options, variante: 3 })), h);
  a.gauche[0] = 123; a.droite[1] = -123;
  assert.equal(empreinte(creer(options)), h);
});

test('signal départ : force linéaire et bornée, invalides sans NaN', () => {
  const creer = charger(), base = creer({ taux: 8000 });
  for (const force of [0, .25, .5, 1, 4, -2]) {
    const { gauche, droite } = creer({ taux: 8000, force });
    const gain = Math.max(0, Math.min(1, force));
    for (const [a, b] of [[gauche, base.gauche], [droite, base.droite]]) {
      for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - gain * b[i]) < 2e-7);
    }
  }
  const h = empreinte(creer());
  for (const o of [undefined, null, false, {}, { taux: 0 }, { taux: Infinity }, { taux: 1e9 }, { taux: '48000' }, { force: NaN }, { graine: {} }, { variante: Infinity }]) {
    assert.equal(empreinte(creer(o)), h);
  }
});

test('signal départ : crêtes et continu multi-graines', () => {
  const creer = charger();
  for (const graine of [0, 1, -17, 0xffffffff, 'départ', '', NaN]) {
    const { gauche, droite } = creer({ taux: 22050, graine, variante: graine });
    for (const a of [gauche, droite]) {
      const s = stats(a);
      assert.ok(s.crete < .9 && s.crete > .7);
      assert.ok(Math.abs(s.dc) < 1e-7);
      assert.ok(Math.abs(a[1]) < .001 && Math.abs(a[a.length - 2]) < .001, 'raccords doux');
    }
  }
});

test('signal départ : moins de 60 ms de synthèse par seconde audio', () => {
  const creer = charger();
  creer({ taux: 48000 });
  for (const taux of [48000, 192000]) {
    const mesures = [];
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      creer({ taux, graine: i });
      mesures.push((performance.now() - debut) / 7);
    }
    mesures.sort((a, b) => a - b);
    console.log(`  ${taux} Hz : ${mesures[1].toFixed(2)} ms/s (médiane)`);
    assert.ok(mesures[1] < 60, `budget CPU : ${mesures[1]} ms/s`);
  }
});
