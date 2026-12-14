import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pneus-mouille-b.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pneus-mouille-b.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), Float32Array,
    BITUME: { poste: { temoin }, temoin }, Date: interdit, fetch: interdit,
    Image: interdit, XMLHttpRequest: interdit, WebSocket: interdit, require: interdit,
    performance: Object.freeze({ now: interdit }) }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pneus-mouille-b', 'temoin']);
  return contexte.BITUME.poste['pneus-mouille-b'].creer;
}
const empreinte = ({ gauche, droite }) => createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');

function verifier(son, taux, force = 1) {
  const { gauche: g, droite: d } = son;
  assert.ok(g instanceof Float32Array && d instanceof Float32Array);
  assert.notEqual(g.buffer, d.buffer);
  assert.equal(g.length, 5 * taux);
  assert.equal(d.length, g.length);
  let eg = 0, ed = 0, gd = 0, mg = 0, md = 0, pic = 0;
  for (let i = 0; i < g.length; i++) {
    assert.ok(Number.isFinite(g[i]) && Number.isFinite(d[i]));
    pic = Math.max(pic, Math.abs(g[i]), Math.abs(d[i]));
    eg += g[i] * g[i]; ed += d[i] * d[i]; gd += g[i] * d[i];
    mg += g[i]; md += d[i];
  }
  assert.ok(pic < .9 && pic <= .840001 * force);
  assert.ok(Math.abs(mg / g.length) < 1e-7 && Math.abs(md / d.length) < 1e-7);
  assert.ok(Math.abs(g[0] - g.at(-1)) < 1e-7 && Math.abs(d[0] - d.at(-1)) < 1e-7);
  if (force > 0) {
    assert.ok(Math.sqrt(eg / g.length) > .05 * force);
    assert.ok(Math.sqrt(ed / d.length) > .05 * force);
    assert.ok(gd / Math.sqrt(eg * ed) > .15 && gd / Math.sqrt(eg * ed) < .85, 'centre et flancs distincts');
    // La boucle n'est ni constituée de silences ni de sous-boucles répétées.
    const bloc = Math.round(taux * .1);
    const vus = new Set();
    for (let i = 0; i + bloc <= g.length; i += bloc) {
      const s = g.subarray(i, i + bloc);
      let e = 0; for (const x of s) e += x * x;
      assert.ok(Math.sqrt(e / bloc) > .025 * force);
      vus.add(createHash('sha256').update(Buffer.from(s.buffer, s.byteOffset, s.byteLength)).digest('hex'));
    }
    assert.equal(vus.size, Math.floor(g.length / bloc));
  } else assert.equal(pic, 0);
  return pic;
}

test('pneus mouillés : registre autonome, taille et valeur par défaut', () => {
  const creer = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  verifier(creer(), 48000, .82);
  assert.equal(empreinte(creer()), empreinte(creer({})));
  assert.equal(empreinte(creer(null)), empreinte(creer({ taux: NaN, graine: Infinity, force: NaN })));
});

test('pneus mouillés : durée, amplitudes, absence de NaN, DC et raccord', () => {
  const creer = charger();
  for (const taux of [8000, 22050, 44100, 48000, 96000, 192000]) {
    for (const graine of [0, 443, 'pluie froide']) verifier(creer({ taux, graine, force: 1 }), taux);
  }
});

test('pneus mouillés : déterminisme, variantes et indépendance des tableaux', () => {
  const a = charger(), b = charger();
  const o = Object.freeze({ taux: 16000, graine: 'averse', variante: 2, force: .7 });
  const son = a(o), attendu = empreinte(son);
  assert.notEqual(empreinte(a({ ...o, graine: 44 })), attendu);
  assert.notEqual(empreinte(a({ ...o, variante: 3 })), attendu);
  assert.equal(empreinte(a(o)), attendu);
  assert.equal(empreinte(b(o)), attendu);
  son.gauche[0] = 123; son.droite[3] = 123;
  assert.equal(empreinte(a(o)), attendu);
});

test('pneus mouillés : force proportionnelle, silence et limites', () => {
  const creer = charger();
  const o = { taux: 16000, graine: 443 };
  const fort = creer({ ...o, force: 1 }), faible = creer({ ...o, force: .25 });
  verifier(faible, 16000, .25);
  for (const k of ['gauche', 'droite']) for (let i = 0; i < fort[k].length; i++) {
    assert.ok(Math.abs(fort[k][i] * .25 - faible[k][i]) < 1e-7);
  }
  verifier(creer({ ...o, force: 0 }), 16000, 0);
  assert.equal(empreinte(fort), empreinte(creer({ ...o, force: 100 })));
  assert.equal(creer({ taux: -1, force: 0 }).gauche.length, 40000);
  assert.equal(creer({ taux: 1e12, force: 0 }).gauche.length, 960000);
});

test('pneus mouillés : coût de synthèse inférieur à 60 ms/s', () => {
  const creer = charger();
  creer({ taux: 48000 });
  for (const taux of [48000, 192000]) {
    let meilleur = Infinity;
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      creer({ taux, graine: 443 + i, force: 1 });
      meilleur = Math.min(meilleur, (performance.now() - t) / 5);
    }
    console.log(`${taux} Hz : ${meilleur.toFixed(2)} ms/s de son`);
    assert.ok(meilleur < 60, 'budget CPU : ' + meilleur);
  }
});
