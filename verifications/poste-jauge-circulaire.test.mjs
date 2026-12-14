import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/jauge-circulaire.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/jauge-circulaire.js' });
const NOM = 'jauge-circulaire';
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 26, 28, 29.125]);
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const graines = [0, 1, 46, -17, 0xffffffff, 'jauge', ''];

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const c = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Math: Object.freeze(math),
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require'),
    WebSocket: interdit('WebSocket'), XMLHttpRequest: interdit('XMLHttpRequest'),
    performance: Object.freeze({ now: interdit('performance.now') }) }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(c, { timeout: 1000 });
  assert.equal(c.BITUME.temoin, temoin);
  assert.equal(c.BITUME.poste.temoin, temoin);
  const poste = c.BITUME.poste[NOM];
  assert.equal(typeof poste?.creer, 'function');
  return { c, poste, creer(o) {
    c.options = o;
    try { return vm.runInContext('BITUME.poste["jauge-circulaire"].creer(options)', c, { timeout: 2000 }); }
    finally { delete c.options; }
  } };
}

// Les solides peuvent partager une position sans partager une normale à un pli.
// On vérifie les arêtes orientées et le volume de CHAQUE composante fermée.
function verifierVolumes(piece) {
  const ids = new Map(), aretes = new Map(), parents = piece.tri.map((_, i) => i);
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  const id = p => { const k = JSON.stringify(p); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); };
  piece.tri.forEach((tri, index) => {
    const v = tri.slice(0, 3).map(id);
    for (let j = 0; j < 3; j++) {
      const a = v[j], b = v[(j + 1) % 3], k = Math.min(a, b) + ',' + Math.max(a, b);
      if (!aretes.has(k)) aretes.set(k, []);
      const l = aretes.get(k);
      if (l.length) parents[racine(index)] = racine(l[0].index);
      l.push({ index, sens: a < b ? 1 : -1 });
    }
  });
  for (const l of aretes.values()) {
    assert.equal(l.length, 2, piece.nom + ' : arête fermée');
    assert.equal(l[0].sens + l[1].sens, 0, piece.nom + ' : arête orientée');
  }
  const volumes = new Map();
  piece.tri.forEach((t, i) => {
    const k = racine(i);
    if (!volumes.has(k)) volumes.set(k, { p: t[0], v: 0 });
    const vol = volumes.get(k), [a, b, c] = t.slice(0, 3).map(p => sub(p, vol.p));
    vol.v += dot(a, cross(b, c)) / 6;
  });
  for (const { v } of volumes.values()) assert.ok(v > 0, piece.nom + ' : volume positif');
  return volumes.size;
}

function verifier(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0 && pieces.length <= 14);
  const noms = new Set(), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let compte = 0, lisses = 0;
  for (const p of pieces) {
    assert.match(p.nom, /^poste-jauge-circulaire-.+$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe, NOM); assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length, 3);
    assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(Array.isArray(p.tri) && p.tri.length > 0);
    compte += p.tri.length;
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (let i = 0; i < 6; i++) {
        assert.equal(t[i].length, 3); assert.ok(t[i].every(Number.isFinite));
        if (i < 3) {
          for (let j = 0; j < 3; j++) { min[j] = Math.min(min[j], t[i][j]); max[j] = Math.max(max[j], t[i][j]); }
          assert.ok(Math.hypot(t[i][1] - .04, t[i][2]) <= .040000001);
        } else assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-8);
      }
      const [a, b, c, na, nb, nc] = t, f = cross(sub(b, a), sub(c, a)), aire = Math.hypot(...f);
      assert.ok(aire > 1e-12, p.nom + ' : triangle non dégénéré');
      for (const n of [na, nb, nc]) assert.ok(dot(f, n) / aire > 1e-8, p.nom + ' : normale extérieure');
      if (Math.hypot(...sub(na, nb)) > 1e-5) lisses++;
    }
    const n = verifierVolumes(p);
    if (p.nom.endsWith('graduations-majeures')) assert.equal(n, 7);
    if (p.nom.endsWith('graduations-mineures')) assert.equal(n, 24);
    if (p.nom.endsWith('verre-bombe') || p.nom.endsWith('fond-graphite')) {
      assert.equal(p.fx, true); assert.ok(p.alpha > 0 && p.alpha < 1);
    }
  }
  assert.ok(lisses > 0);
  assert.ok(compte <= (niveau === 1 ? 300 : 2400));
  assert.equal(compte, niveau === 1 ? 296 : 2274);
  assert.ok(Math.abs(min[1]) < 1e-12 && Math.abs(max[1] - .08) < 1e-12);
  assert.ok(Math.abs(min[2] + .04) < 1e-12 && Math.abs(max[2] - .04) < 1e-12);
  assert.ok(min[0] >= -.005000001 && max[0] <= .006800001);
  for (const suffixe of ['cerclage', 'fond-graphite', 'graduations-majeures', 'aiguille', 'pivot', 'verre-bombe']) {
    assert.ok(noms.has('poste-' + NOM + '-' + suffixe));
  }
  const verre = pieces.find(p => p.nom.endsWith('verre-bombe'));
  const pts = verre.tri.flatMap(t => t.slice(0, 3));
  const centre = pts.filter(p => Math.hypot(p[1] - .04, p[2]) < 1e-10);
  const bord = pts.filter(p => Math.hypot(p[1] - .04, p[2]) > .034);
  assert.ok(Math.max(...centre.map(p => p[0])) - Math.max(...bord.map(p => p[0])) >= .0027);
  assert.ok(Math.min(...pts.map(p => p[0])) >= .00319999);
  const aiguille = pieces.find(p => p.nom.endsWith('aiguille'));
  assert.ok(aiguille.tri.every(t => t.slice(0, 3).every(p => p[0] < .0032)));
}

test('module autonome, placement et limite 14 Ko', () => {
  const { c, poste, creer } = charger();
  assert.deepEqual(Object.keys(c.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(), [NOM, 'temoin']);
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)), { recul: [0, 0], pas: .10, souplesse: 0, rayon: .04, raccord: 0 });
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random/);
  verifier(creer(), 0);
});
for (const niveau of [0, 1]) {
  test('volumes, cotes, normales et budget niveau ' + niveau, () => {
    const { creer } = charger();
    for (const graine of graines) for (const valeur of [0, .5, 1]) verifier(creer({ niveau, graine, valeur }), niveau);
  });
}
test('saisons et vent sans effet sur la mécanique', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    const base = empreinte(creer({ niveau }));
    for (const saison of saisons) assert.equal(empreinte(creer({ niveau, saison, vent: .75 })), base);
  }
});
test('déterminisme inter-VM, graine et absence de partage entre créations', () => {
  const a = charger(), b = charger();
  for (const niveau of [0, 1]) {
    const hashes = new Set();
    for (const graine of graines) {
      const o = Object.freeze({ niveau, graine, valeur: .73 }), p = a.creer(o), attendu = empreinte(p);
      hashes.add(attendu); a.creer({ niveau: 1 - niveau });
      assert.equal(empreinte(a.creer(o)), attendu); assert.equal(empreinte(b.creer(o)), attendu);
      p[0].couleur[0] = 9; p[0].tri[0][0][0] = 9;
      assert.equal(empreinte(a.creer(o)), attendu);
    }
    assert.equal(hashes.size, graines.length);
  }
});
test('valeurs invalides et bornage de la fraction ; seule l’aiguille pivote', () => {
  const { creer } = charger();
  for (const o of [null, false, 0, 'jauge', {}, { niveau: '1' }, { graine: NaN, valeur: Infinity }]) {
    assert.equal(empreinte(creer(o)), empreinte(creer()));
  }
  for (const niveau of [0, 1]) {
    const a = creer({ niveau, valeur: 0 }), b = creer({ niveau, valeur: 1 });
    assert.equal(empreinte(a), empreinte(creer({ niveau, valeur: -99 })));
    assert.equal(empreinte(b), empreinte(creer({ niveau, valeur: 99 })));
    assert.notEqual(empreinte(a), empreinte(b));
    assert.equal(empreinte(a.filter(p => !p.nom.endsWith('aiguille'))), empreinte(b.filter(p => !p.nom.endsWith('aiguille'))));
    for (const [pieces, signe] of [[a, -1], [b, 1]]) {
      const p = pieces.find(p => p.nom.endsWith('aiguille'));
      const pointe = p.tri.flatMap(t => t.slice(0, 3)).reduce((x, y) =>
        Math.hypot(x[1] - .04, x[2]) > Math.hypot(y[1] - .04, y[2]) ? x : y);
      assert.ok(pointe[1] < .04 && signe * pointe[2] > 0);
      assert.ok(Math.abs(Math.hypot(pointe[1] - .04, pointe[2]) - .029) < 1e-10);
    }
  }
});
