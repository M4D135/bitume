import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/snap-feedback.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/snap-feedback.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    performance: { now: interdit('performance.now') }, require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['snap-feedback', 'temoin']);
  return contexte.BITUME.poste['snap-feedback'];
}
const instant = (api, etat, ms, image, l = 180, h = 44) => api.evaluer(etat, ms, image, l, h);
const valeurs = etat => [etat.flash, etat.echelle, etat.actif, etat.nombreParticules, ...etat.particules];

test('module autonome, budget de 14 Ko, aucune dépendance', () => {
  const api = charger();
  for (const nom of ['creer', 'flash', 'echelle', 'evaluer']) assert.equal(typeof api[nom], 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\s*\.\s*random|\bimport\s*\(/);
});

test('flash blanc sur exactement deux images, même à cadence variable', () => {
  const api = charger();
  for (const cadence of [24, 30, 60, 120, 144, 240]) {
    const e = api.creer();
    let compte = 0;
    for (let i = 0; i < 50; i++) {
      instant(api, e, i * 1000 / cadence, i);
      assert.equal(e.flash, i === 0 ? .58 : i === 1 ? .20 : 0);
      compte += +(e.flash > 0);
    }
    assert.equal(compte, 2);
    instant(api, e, 150, 1);
    assert.equal(e.flash, .20, 'seconde image tardive conservée');
    assert.equal(e.nombreParticules, 0);
  }
});

test('rebond +5 % puis retour exact à 100 ms', () => {
  const api = charger(), e = api.creer();
  assert.equal(instant(api, e, 0, 0).echelle, 1.05);
  let precedente = 1.05;
  for (let ms = 1; ms < 100; ms++) {
    const v = instant(api, e, ms, 2).echelle;
    assert.ok(v >= 1 && v <= precedente);
    precedente = v;
  }
  assert.equal(instant(api, e, 100, 6).echelle, 1);
  assert.equal(e.actif, false);
  assert.equal(e.nombreParticules, 0);
  assert.ok(e.particules.every(v => v === 0));
});

test('quatre éclats bornés, hors des coins, sans NaN ni infini', () => {
  const api = charger();
  for (const graine of [0, 52, -1, 0xffffffff, 'ferro', '', NaN, Infinity]) {
    const e = api.creer({ graine });
    for (const [l, h] of [[180, 44], [1, 1], [0, 0], [300, 180]]) {
      for (let ms = 0; ms < 100; ms++) {
        instant(api, e, ms, 2, l, h);
        assert.equal(e.nombreParticules, 4);
        assert.equal(e.particules.length, 16);
        assert.ok(e.particules.every(Number.isFinite));
        for (let j = 0; j < 16; j += 4) {
          const x = e.particules[j], y = e.particules[j + 1];
          assert.ok(Math.abs(x) >= l * e.echelle / 2 && Math.abs(y) >= h * e.echelle / 2);
          assert.ok(Math.hypot(Math.abs(x) - l * e.echelle / 2, Math.abs(y) - h * e.echelle / 2) <= 11);
          assert.ok(e.particules[j + 2] > 0 && e.particules[j + 2] <= 1.6);
          assert.ok(e.particules[j + 3] >= 0 && e.particules[j + 3] <= .62);
        }
      }
    }
  }
});

test('entrées non finies et dimensions invalides : état neutre ou borné', () => {
  const api = charger(), e = api.creer();
  for (const ms of [NaN, Infinity, -Infinity, -1, undefined, null, '0']) {
    instant(api, e, ms, 0);
    assert.equal(e.echelle, 1); assert.equal(e.flash, 0); assert.equal(e.actif, false);
    assert.ok(e.particules.every(v => v === 0));
  }
  for (const dimension of [NaN, Infinity, -Infinity, -1, Number.MAX_VALUE, undefined, null, '12']) {
    instant(api, e, 25, NaN, dimension, dimension);
    assert.ok(e.particules.every(v => Number.isFinite(v) && Math.abs(v) < 600000));
    assert.equal(e.flash, 0);
  }
});

test('rejeu déterministe, échantillonnage sans historique et tampons indépendants', () => {
  const a = charger(), b = charger();
  for (const graine of [0, 52, -17, 'ferro', '']) {
    const options = Object.freeze({ graine });
    const e = a.creer(options), f = b.creer(options);
    const p = e.particules, d = e.directions;
    const attendu = empreinte(valeurs(instant(a, e, 23, 1)));
    instant(a, e, 150, 9); instant(a, e, 0, 0);
    assert.equal(empreinte(valeurs(instant(a, e, 23, 1))), attendu);
    assert.equal(empreinte(valeurs(instant(b, f, 23, 1))), attendu);
    assert.notEqual(p, f.particules); assert.notEqual(d, f.directions);
    for (let i = 0; i < 1000; i++) {
      assert.equal(instant(a, e, i % 101, i % 8), e);
      assert.equal(e.particules, p); assert.equal(e.directions, d);
    }
    assert.notEqual(empreinte(a.creer({ graine: 'autre' }).directions), empreinte(d));
  }
});

test('effet UI indépendant des saisons et options absentes', () => {
  const api = charger();
  const attendu = empreinte(valeurs(instant(api, api.creer(), 25, 1)));
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    assert.equal(empreinte(valeurs(instant(api, api.creer({ saison }), 25, 1))), attendu);
  }
  for (const graine of [undefined, null, NaN, Infinity, {}, []]) {
    assert.equal(empreinte(valeurs(instant(api, api.creer({ graine }), 25, 1))), attendu);
  }
});
