import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/key-bind.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/key-bind.js' });
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const matieres = new Set([1.125, 1.25, 7, 7.125, 7.25, 7.375, 16, 17, 18.125, 23, 26, 27, 28, 29.125]);
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const graines = [0, 1, -17, 0xffffffff, 'clavier', NaN, Infinity, null];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const ctx = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'), Image: interdit('Image'), require: interdit('require'),
    performance: { now: interdit('performance.now') }, crypto: { getRandomValues: interdit('crypto') }
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(ctx, { timeout: 1000 });
  assert.equal(ctx.BITUME.temoin, temoin);
  assert.equal(ctx.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(), ['key-bind', 'temoin']);
  const poste = ctx.BITUME.poste['key-bind'];
  return { poste, creer(o) {
    ctx.options = o;
    try { return vm.runInContext("BITUME.poste['key-bind'].creer(options)", ctx, { timeout: 1000 }); }
    finally { delete ctx.options; }
  } };
}

// Chaque arête doit avoir deux faces opposées ; le volume signé est positif.
function verifierVolume(piece) {
  const aretes = new Map(), parents = piece.tri.map((_, i) => i);
  const root = i => { while (parents[i] !== i) i = parents[i]; return i; };
  for (const [i, t] of piece.tri.entries()) {
    for (let j = 0; j < 3; j++) {
      const a = JSON.stringify(t[j]), b = JSON.stringify(t[(j + 1) % 3]);
      const key = a < b ? a + '|' + b : b + '|' + a;
      const sign = a < b ? 1 : -1;
      const list = aretes.get(key) || [];
      if (list.length) parents[root(i)] = root(list[0][0]);
      list.push([i, sign]); aretes.set(key, list);
    }
  }
  for (const a of aretes.values()) {
    assert.equal(a.length, 2, piece.nom + ' : arête non fermée');
    assert.equal(a[0][1] + a[1][1], 0, piece.nom + ' : orientation');
  }
  const volumes = new Map();
  piece.tri.forEach(([a, b, c], i) => {
    const k = root(i), v = volumes.get(k) || { p: a, volume: 0 };
    v.volume += dot(sub(a, v.p), cross(sub(b, v.p), sub(c, v.p))) / 6;
    volumes.set(k, v);
  });
  for (const v of volumes.values()) assert.ok(v.volume > 0, piece.nom + ' : volume positif');
}

function verifier(pieces, niveau) {
  assert.ok(pieces.length >= 2 && pieces.length <= 14);
  const noms = new Set(), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0, lisses = 0;
  for (const p of pieces) {
    assert.match(p.nom, /^poste-key-bind-.+$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe, 'key-bind'); assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length, 3);
    assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(p.tri.length > 0); triangles += p.tri.length;
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (let j = 0; j < 6; j++) {
        const v = t[j]; assert.equal(v.length, 3); assert.ok(v.every(Number.isFinite));
        if (j < 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
        else proche(Math.hypot(...v), 1);
      }
      const f = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      const aire = Math.hypot(...f);
      assert.ok(aire > 1e-12, p.nom + ' : face non dégénérée');
      for (const n of t.slice(3)) assert.ok(dot(f, n) / aire > 1e-8, p.nom + ' : normale extérieure');
      if (t[3].some((v, i) => Math.abs(v - t[4][i]) > 1e-6)) lisses++;
    }
    verifierVolume(p);
  }
  assert.ok(lisses > 0);
  assert.ok(triangles <= (niveau === 1 ? 80 : 600));
  assert.equal(triangles, niveau === 1 ? 72 : 568);
  proche(min[0], 0); proche(max[0], .00305);
  proche(min[1], 0); proche(max[1], .015);
  proche(min[2], -.015); proche(max[2], .015);
  const touche = pieces.find(p => p.nom.endsWith('-touche'));
  assert.ok(touche.tri.some(t => t.slice(0, 3).some(v => v[0] > .00235)), 'relief devant le corps');
}

test('key-bind : enveloppe, autonomie, taille et placement', () => {
  const { poste, creer } = charger();
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require|import|export)\b|\bMath\s*\.\s*random\b/);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)), { recul: [0, 0], pas: .034, souplesse: 0, rayon: .016, raccord: 0 });
  verifier(creer(), 0);
});
for (const niveau of [0, 1]) {
  test('key-bind : cotes, normales, volumes, budget et saisons LOD ' + niveau, () => {
    const { creer } = charger();
    for (const graine of graines) for (const saison of saisons) {
      const options = { graine, saison, niveau, vent: NaN, etat: 'ecoute', temps: .5 };
      const p = creer(options); verifier(p, niveau);
      assert.equal(empreinte(p), empreinte(creer({ ...options, saison: 'automne', graine: 0 })));
    }
  });
}
test('key-bind : écoute périodique, assignation fixe, libre atténué, géométrie stable', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    const fab = (etat, temps) => creer({ niveau, etat, temps });
    const touche = p => p.find(x => x.nom.endsWith('-touche')).couleur[0];
    const bas = fab('ecoute', 0), haut = fab('écoute', .5), fixe = fab('assigne', 0);
    assert.ok(touche(haut) > touche(fixe) && touche(fixe) > touche(bas) && touche(bas) > touche(fab('libre', 0)));
    proche(touche(bas), touche(fab('ecoute', 1)));
    proche(touche(haut), touche(fab('ecoute', -.5)));
    assert.equal(empreinte(fixe), empreinte(fab('assigné', 12345)));
    assert.equal(empreinte(bas.map(p => p.tri)), empreinte(haut.map(p => p.tri)));
    assert.equal(empreinte(bas.map(p => p.tri)), empreinte(fixe.map(p => p.tri)));
    for (const temps of [NaN, Infinity, -Infinity, undefined, '0.5']) assert.equal(empreinte(fab('ecoute', temps)), empreinte(bas));
  }
});
test('key-bind : déterminisme inter-VM, options invalides et aucune mutation partagée', () => {
  const a = charger(), b = charger();
  const defaut = empreinte(a.creer());
  for (const o of [undefined, null, false, 0, 'clavier', {}, { niveau: '1' }, { niveau: NaN }]) assert.equal(empreinte(a.creer(o)), defaut);
  for (const niveau of [0, 1]) {
    const o = Object.freeze({ niveau, etat: 'ecoute', temps: .37, graine: 'clavier' });
    const p = a.creer(o), attendu = empreinte(p);
    a.creer({ niveau: 1 - niveau, temps: 4 });
    assert.equal(empreinte(a.creer(o)), attendu); assert.equal(empreinte(b.creer(o)), attendu);
    p[0].couleur[0] = 123; p[0].tri[0][0][0] = 123; p[0].tri[0][3][0] = 123;
    assert.equal(empreinte(a.creer(o)), attendu);
  }
});
