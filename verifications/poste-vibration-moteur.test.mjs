import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/vibration-moteur.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/vibration-moteur.js' });
const nom = 'vibration-moteur';
const graines = [0, 1, 153, -17, 0xffffffff];
const proche = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit, fetch: interdit, Image: interdit, require: interdit,
    performance: Object.freeze({ now: interdit }), crypto: Object.freeze({ getRandomValues: interdit })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['temoin', nom]);
  return contexte.BITUME.poste[nom];
}

test('registre autonome, budget et fonctions pures sans dépendance', () => {
  const e = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  for (const f of ['creer', 'avancer', 'evaluer']) assert.equal(typeof e[f], 'function');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  for (const f of [e.avancer, e.evaluer]) {
    const corps = f.toString().slice(f.toString().indexOf('{') + 1);
    assert.doesNotMatch(corps, /\bnew\s|\b(?:Array|Object|Float32Array|Float64Array)\s*\(|\breturn\s*[\[{]/);
  }
});

test('déplacement fini et rayon maximal de deux millimètres, coupure exacte', () => {
  const e = charger();
  const s = new Float64Array(3);
  let pic = 0;
  for (const graine of graines) {
    const v = e.creer({ graine });
    for (const r of [0, 1, 800, 3000, 6000, 12000, 30000]) {
      for (const c of [0, .5, 1]) for (const cadence of [30, 60, Infinity]) {
        for (let i = 0; i < 256; i++) {
          assert.equal(v.evaluer(i / 256, r, s, c, cadence), s);
          assert.ok(s.every(Number.isFinite));
          const rayon = Math.hypot(...s);
          assert.ok(rayon <= .002 + 1e-12);
          if (r === 0) assert.deepEqual([...s], [0, 0, 0]);
          if (r === 12000 && c === 1 && cadence === Infinity) pic = Math.max(pic, rayon);
        }
      }
    }
  }
  assert.ok(pic > .0019, 'amplitude haute réellement atteinte');
});

test('régime, fréquence et intégration de phase trapézoïdale', () => {
  const { avancer } = charger();
  proche(avancer(0, 600, .025), .25);
  proche(avancer(0, 1200, .025), .5);
  proche(avancer(.9, 1200, .01, 600), .05);
  proche(avancer(.3, 0, .1, 0), .3);
  proche(avancer(-.25, 0, 0), .75);
  proche(avancer(.9, 1200, .02), .3);
  let phase = .2;
  for (let i = 0; i < 120; i++) phase = avancer(phase, 600, 1 / 120);
  proche(phase, .2, 1e-10);
});

test('ordres moteur 1, 2, 6 et 12, moyenne nulle', () => {
  const e = charger(), s = new Float64Array(3), n = 1024;
  const signal = [];
  for (let i = 0; i < n; i++) { e.evaluer(i / n, 12000, s); signal.push(s[1]); }
  const module = k => {
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      a += signal[i] * Math.cos(2 * Math.PI * k * i / n);
      b += signal[i] * Math.sin(2 * Math.PI * k * i / n);
    }
    return 2 * Math.hypot(a, b) / n;
  };
  for (const k of [1, 2, 6, 12]) assert.ok(module(k) > .00004, `ordre ${k}`);
  for (const k of [0, 3, 4, 5, 7, 11]) assert.ok(module(k) < 1e-10, `ordre parasite ${k}`);
});

test('charge et régime modulent le rayon ; filtre visuel facultatif', () => {
  const e = charger(), s = new Float64Array(3);
  const rms = (r, c, f = Infinity) => {
    let total = 0;
    for (let i = 0; i < 512; i++) {
      e.evaluer(i / 512, r, s, c, f);
      total += s[0] ** 2 + s[1] ** 2 + s[2] ** 2;
    }
    return Math.sqrt(total / 512);
  };
  assert.ok(rms(800, 1) < rms(6000, 1));
  assert.ok(rms(6000, 1) < rms(12000, 1));
  assert.ok(rms(12000, 0) < rms(12000, 1));
  assert.ok(rms(12000, 1, 60) < rms(12000, 1) / 10);
});

test('entrées non finies, bornes et valeurs par défaut', () => {
  const e = charger(), s = new Float32Array(3);
  for (const v of [undefined, null, NaN, Infinity, -Infinity, -1, {}, '1200']) {
    e.evaluer(v, 1200, s, v, v);
    assert.ok(s.every(Number.isFinite));
    assert.ok(Math.hypot(...s) <= .002);
    e.evaluer(0, v, s);
    assert.deepEqual([...s], [0, 0, 0]);
    assert.ok(Number.isFinite(e.avancer(v, v, v, v)));
  }
  e.evaluer(0, 1200, s, 1, Number.MIN_VALUE);
  assert.ok(s.every(Number.isFinite));
  const a = e.creer({ regimeMax: NaN, graine: NaN });
  const b = e.creer();
  assert.deepEqual([...a.evaluer(.3, 1000, s)], [...b.evaluer(.3, 1000, s)]);
});

test('déterminisme inter-VM, options intactes et tampons indépendants', () => {
  const a = charger(), b = charger(), s = new Float64Array(3), t = new Float64Array(3);
  for (const graine of graines) {
    const options = Object.freeze({ graine, regimeMax: 9000 });
    const x = a.creer(options), y = b.creer(options);
    x.evaluer(.312, 4200, s, .7);
    const attendu = [...s];
    x.evaluer(.841, 700, t, .2);
    assert.deepEqual([...s], attendu);
    assert.deepEqual([...y.evaluer(.312, 4200, t, .7)], attendu);
    assert.deepEqual([...x.evaluer(.312, 4200, s, .7)], attendu);
    assert.deepEqual(options, { graine, regimeMax: 9000 });
  }
  assert.notDeepEqual([...a.creer({ graine: 1 }).evaluer(.3, 1200, s)],
    [...a.creer({ graine: 2 }).evaluer(.3, 1200, t)]);
});
