import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/son-feuillage.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/son-feuillage.js' });
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer, gauche.byteOffset, gauche.byteLength))
  .update(Buffer.from(droite.buffer, droite.byteOffset, droite.byteLength)).digest('hex');

function charger() {
  // Exécution native pour mesurer le budget réel, sans surcoût des accès à une VM.
  const racine = { BITUME: { poste: {} } };
  new Function('globalThis', source)(racine);
  return racine.BITUME.poste['son-feuillage'].creer;
}
function verifier(son, taux, silencieux = false) {
  const { gauche: g, droite: d } = son, n = taux * 12;
  let eg = 0, ed = 0, croise = 0;
  for (const a of [g, d]) {
    assert.ok(a instanceof Float32Array);
    assert.equal(a.length, n);
    let somme = 0, pic = 0;
    for (let i = 0; i < n; i++) {
      assert.ok(Number.isFinite(a[i]), 'échantillon fini');
      somme += a[i]; pic = Math.max(pic, Math.abs(a[i]));
    }
    assert.ok(pic < .9, 'crête sous 0,9');
    assert.ok(Math.abs(somme / n) < 1e-7, 'pas de composante continue');
    assert.ok(Math.abs(a[0] - a[n - 1]) < .08, 'raccord sans saut impulsif');
    assert.equal(pic === 0, silencieux);
  }
  assert.notEqual(g.buffer, d.buffer);
  for (let i = 0; i < n; i++) { eg += g[i] * g[i]; ed += d[i] * d[i]; croise += g[i] * d[i]; }
  if (!silencieux) {
    const correlation = croise / Math.sqrt(eg * ed);
    assert.ok(correlation > .12 && correlation < .85, 'stéréo cohérente, non mono');
  }
  return Math.sqrt((eg + ed) / (2 * n));
}

test('son-feuillage : autonomie, registre et taille', () => {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const ctx = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(ctx, { timeout: 1000 });
  assert.deepEqual(Object.keys(ctx.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(), ['son-feuillage', 'temoin']);
  assert.equal(ctx.BITUME.temoin, temoin);
  assert.equal(ctx.BITUME.poste.temoin, temoin);
  assert.equal(typeof ctx.BITUME.poste['son-feuillage'].creer, 'function');
  verifier(vm.runInContext("BITUME.poste['son-feuillage'].creer({ taux: 8000, graine: 18 })", ctx, { timeout: 3000 }), 8000);
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('son-feuillage : 12 s, amplitudes, continuité et stéréo sur plusieurs taux', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const force of [0, .35, 1]) verifier(creer({ taux, graine: 18, force }), taux, force === 0);
  }
  for (const graine of [0, 1, -17, 0xffffffff, 'forêt', '']) verifier(creer({ taux: 8000, graine, force: 1 }), 8000);
});

test('son-feuillage : déterminisme entre chargements, variantes et indépendance', () => {
  const a = charger(), b = charger();
  const hashes = new Set();
  for (const graine of [0, 1, 18, -17, 'forêt', '']) {
    const o = Object.freeze({ taux: 8000, graine, force: .8, variante: 2 });
    const x = a(o), h = empreinte(x);
    a({ taux: 8000, graine: 'autre' });
    assert.equal(empreinte(b(o)), h);
    assert.equal(empreinte(a(o)), h);
    x.gauche[0] = 123;
    assert.equal(empreinte(a(o)), h);
    hashes.add(h);
    assert.notEqual(empreinte(a({ ...o, variante: 1 })), h);
  }
  assert.equal(hashes.size, 6);
});

test('son-feuillage : options invalides, valeurs par défaut et force bornée', () => {
  const creer = charger(), o = { taux: 8000 };
  const h = empreinte(creer(o));
  assert.equal(empreinte(creer()), empreinte(creer({ taux: 48000 })));
  for (const mauvais of [undefined, null, NaN, Infinity, -Infinity, {}, []]) {
    assert.equal(empreinte(creer({ ...o, graine: mauvais, force: mauvais, variante: mauvais })), h);
  }
  assert.equal(empreinte(creer({ ...o, force: -3 })), empreinte(creer({ ...o, force: 0 })));
  assert.equal(empreinte(creer({ ...o, force: 2 })), empreinte(creer({ ...o, force: 1 })));
  assert.equal(creer({ taux: NaN, force: 0 }).gauche.length, 48000 * 12);
  assert.equal(creer({ taux: 1, force: 0 }).gauche.length, 8000 * 12);
  assert.equal(creer({ taux: 999999, force: 0 }).gauche.length, 192000 * 12);
});

test('son-feuillage : vagues d’énergie et force perceptible', () => {
  const creer = charger(), taux = 48000, graine = 18;
  const faible = verifier(creer({ taux, graine, force: .2 }), taux);
  const fort = creer({ taux, graine, force: 1 });
  assert.ok(verifier(fort, taux) > 3 * faible);
  const energies = [], pas = taux / 4;
  for (let i = 0; i < fort.gauche.length; i += pas) {
    let e = 0;
    for (let j = i; j < i + pas; j++) e += fort.gauche[j] ** 2;
    energies.push(Math.sqrt(e / pas));
  }
  assert.ok(Math.max(...energies) > 2 * Math.min(...energies), 'vagues distinctes de feuillage');
  assert.ok(Math.min(...energies) > .005, 'aucune coupure du souffle');
});

test('son-feuillage : budget de calcul inférieur à 60 ms/s', () => {
  const creer = charger();
  creer({ taux: 8000, force: 1 });
  for (const taux of [48000, 192000]) {
    let meilleur = Infinity;
    for (let i = 0; i < 3; i++) {
      const debut = performance.now();
      const son = creer({ taux, graine: 18 + i, force: 1 });
      const ms = (performance.now() - debut) / 12;
      assert.equal(son.gauche.length, taux * 12);
      meilleur = Math.min(meilleur, ms);
    }
    assert.ok(meilleur < 60, taux + ' Hz : ' + meilleur.toFixed(2) + ' ms/s');
  }
});
