import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-drag.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-drag.js' });
const graines = [0, 1, 46, -17, 0xffffffff, 'glissement', ''];
const tauxTest = [8000, 22050, 44100, 48000, 96000, 192000];
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), setTimeout: interdit('setTimeout')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, creer: contexte.BITUME.poste['son-drag'].creer };
}
function empreinte(s) {
  const h = createHash('sha256');
  for (const c of [s.gauche, s.droite]) h.update(new Uint8Array(c.buffer, c.byteOffset, c.byteLength));
  return h.digest('hex');
}
function stats(c, debut = 0, fin = c.length) {
  let somme = 0, energie = 0, pic = 0, delta = 0;
  for (let i = debut; i < fin; i++) {
    const v = c[i];
    assert.ok(Number.isFinite(v), 'échantillon fini');
    somme += v; energie += v * v;
    pic = Math.max(pic, Math.abs(v));
    if (i > debut) delta = Math.max(delta, Math.abs(v - c[i - 1]));
  }
  return { moyenne: somme / (fin - debut), rms: Math.sqrt(energie / (fin - debut)), pic, delta };
}
function amplitude(c, taux, hz) {
  let x = 0, y = 0;
  for (let i = 0; i < c.length; i++) {
    const t = 2 * Math.PI * hz * i / taux;
    x += c[i] * Math.cos(t); y += c[i] * Math.sin(t);
  }
  return 2 * Math.hypot(x, y) / c.length;
}

test('son-drag : registre isolé, autonomie et taille', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['son-drag', 'temoin']);
  assert.equal(typeof creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
});

test('son-drag : PCM stéréo, durées, crête et zéro continu par segment', () => {
  const { creer } = charger();
  for (const taux of tauxTest) for (const graine of graines) for (const variante of [0, 1, 2]) {
    const s = creer({ taux, graine, variante, force: 1 });
    const nDrag = variante === 2 ? 0 : Math.round(taux * (variante === 1 ? .5 : .6));
    const nImpact = variante === 1 ? 0 : Math.round(taux * .05);
    assert.notEqual(s.gauche.buffer, s.droite.buffer);
    for (const c of [s.gauche, s.droite]) {
      assert.equal(Object.prototype.toString.call(c), '[object Float32Array]');
      assert.equal(c.length, nDrag + nImpact);
      const a = stats(c);
      assert.ok(a.pic > .1 && a.pic < .9);
      assert.ok(Math.abs(a.moyenne) < 1e-7);
      if (nDrag) assert.ok(Math.abs(stats(c, 0, nDrag).moyenne) < 1e-7);
      if (nImpact) {
        assert.ok(Math.abs(stats(c, nDrag).moyenne) < 1e-7);
        assert.ok(c[0] === 0 && c[c.length - 1] === 0);
        assert.ok(c[nDrag] === 0 && (!nDrag || c[nDrag - 1] === 0));
      } else {
        assert.ok(Math.abs(c[0] - c[c.length - 1]) <= a.delta * 1.1 + 1e-6,
          'raccord périodique sans saut atypique');
      }
    }
  }
});

test('son-drag : fond 200 Hz, texture stéréo et impact bref', () => {
  const { creer } = charger(), taux = 48000;
  const s = creer({ taux, variante: 'boucle', force: 1 });
  const a = amplitude(s.gauche, taux, 200);
  assert.ok(a > .19);
  for (const f of [100, 150, 250, 400, 800, 2000]) assert.ok(a > 3 * amplitude(s.gauche, taux, f));
  const diff = s.gauche.map((v, i) => v - s.droite[i]);
  assert.ok(stats(diff).rms > .004 && stats(diff).rms < .1);
  const complet = creer({ taux, force: 1 });
  const fin = Math.round(taux * .6), n = Math.round(taux * .05);
  const debutImpact = stats(complet.gauche, fin, fin + Math.round(.01 * taux));
  const queue = stats(complet.gauche, fin + Math.round(.035 * taux), fin + n);
  assert.ok(debutImpact.pic > .15 && debutImpact.pic < .5);
  assert.ok(queue.rms < debutImpact.rms * .15);
  const arret = stats(complet.gauche, fin - 24, fin);
  assert.ok(arret.pic < .02, 'frottement coupé avant le micro-impact');
});

test('son-drag : vitesse linéaire et silence immobile', () => {
  const { creer } = charger();
  for (const variante of [0, 1, 2]) {
    const haut = creer({ force: 1, variante }), bas = creer({ force: .25, variante });
    const zero = creer({ force: 0, variante });
    for (const k of ['gauche', 'droite']) {
      assert.equal(zero[k].length, haut[k].length);
      assert.ok(zero[k].every(v => v === 0));
      assert.ok(Math.abs(stats(bas[k]).rms / stats(haut[k]).rms - .25) < 1e-6);
    }
  }
});

test('son-drag : déterminisme, variantes et replis invalides', () => {
  const a = charger(), b = charger();
  for (const graine of graines) for (const variante of [0, 1, 2]) {
    const o = Object.freeze({ taux: 44100, graine, variante, force: .7 });
    const attendu = empreinte(a.creer(o));
    a.creer({ graine: 'autre' });
    assert.equal(empreinte(a.creer(o)), attendu);
    assert.equal(empreinte(b.creer(o)), attendu);
  }
  assert.equal(new Set(graines.map(graine => empreinte(a.creer({ graine })))).size, graines.length);
  const defaut = empreinte(a.creer());
  for (const o of [null, {}, false, { taux: NaN }, { graine: Infinity }, { force: NaN }, { variante: {} }]) {
    assert.equal(empreinte(a.creer(o)), defaut);
  }
  for (const [v1, v2] of [['boucle', 1], ['loop', 1], ['fin', 2], ['release', 2]]) {
    assert.equal(empreinte(a.creer({ variante: v1 })), empreinte(a.creer({ variante: v2 })));
  }
  const s = a.creer(), t = a.creer(); s.gauche.fill(0);
  assert.equal(empreinte(t), defaut);
  assert.equal(empreinte(a.creer()), defaut);
});

test('son-drag : budget de calcul à 48 kHz, après échauffement', () => {
  // VM isolée pour les contrôles ; ici une VM à intrinsèques natifs mesure le DSP.
  const ctx = vm.createContext({}); script.runInContext(ctx);
  const creer = ctx.BITUME.poste['son-drag'].creer;
  for (const variante of [0, 1, 2]) {
    const o = { taux: 48000, variante, force: 1 };
    for (let i = 0; i < 12; i++) creer(o);
    const duree = creer(o).gauche.length / o.taux;
    const repetitions = Math.ceil(3 / duree);
    const mesures = [];
    for (let j = 0; j < 3; j++) {
      const t0 = performance.now();
      for (let i = 0; i < repetitions; i++) creer(o);
      mesures.push((performance.now() - t0) / (repetitions * duree));
    }
    mesures.sort((a, b) => a - b);
    assert.ok(mesures[1] < 60, 'budget ms/s : ' + mesures[1].toFixed(2));
  }
});
