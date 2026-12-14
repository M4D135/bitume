import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'derive-avant-e';
const source = readFileSync(new URL('../src/poste/' + nom + '.js', import.meta.url), 'utf8');
const script = new vm.Script(source);
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const graines = [0, 1, 46, -17, 0xffffffff, 20261214, 'ferro', '', NaN, Infinity, null];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const proche = (a, b) => assert.ok(Math.abs(a-b) < 1e-8, a + ' != ' + b);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const c = vm.createContext({ BITUME: { poste: { temoin } }, Math: Object.freeze(math), Date: interdit,
    fetch: interdit, require: interdit, Image: interdit, XMLHttpRequest: interdit, WebSocket: interdit,
    setTimeout: interdit, setInterval: interdit }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(c, { timeout: 1000 });
  assert.equal(c.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(c.BITUME), ['poste']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(), [nom, 'temoin']);
  return c.BITUME.poste[nom];
}
function verifierVolume(p) {
  const aretes = new Map(), parents = p.tri.map((_, i) => i);
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  p.tri.forEach((t, i) => {
    const v = t.slice(0, 3).map(a => JSON.stringify(a));
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k+1)%3], cle = [a,b].sort().join(';'), sens = a < b ? 1 : -1;
      if (!aretes.has(cle)) aretes.set(cle, []);
      const liste = aretes.get(cle);
      if (liste.length) parents[racine(i)] = racine(liste[0][0]);
      liste.push([i, sens]);
    }
  });
  for (const a of aretes.values()) { assert.equal(a.length, 2, p.nom); assert.equal(a[0][1]+a[1][1], 0, p.nom); }
  const vol = new Map();
  p.tri.forEach((t, i) => {
    const id = racine(i);
    if (!vol.has(id)) vol.set(id, { origine: t[0], v: 0 });
    const o = vol.get(id), [a,b,c] = t.slice(0,3).map(a => sub(a,o.origine));
    o.v += dot(a,cross(b,c))/6;
  });
  for (const o of vol.values()) assert.ok(o.v > 0, p.nom + ': volume extérieur');
  return vol.size;
}
function verifier(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length <= 14);
  const noms = new Set(), limites = [[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  let count = 0, lisses = 0;
  for (const p of pieces) {
    assert.ok(p.nom.startsWith('poste-' + nom + '-')); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe, nom); assert.ok([16,17,1.125,18.125].includes(p.mat));
    assert.equal(p.couleur.length, 3); assert.ok(p.couleur.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
    assert.ok(p.tri.length); count += p.tri.length;
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (const a of t) assert.ok(a.length === 3 && a.every(Number.isFinite));
      const f = cross(sub(t[1],t[0]),sub(t[2],t[0])), h = Math.hypot(...f);
      assert.ok(h > 1e-12, p.nom + ': triangle dégénéré');
      for (const n of t.slice(3)) { proche(Math.hypot(...n), 1); assert.ok(dot(f,n)/h > 1e-8, p.nom + ': normale intérieure'); }
      if (t[3].some((v,i) => Math.abs(v-t[4][i]) > 1e-5)) lisses++;
      for (const a of t.slice(0,3)) for (let k=0;k<3;k++) {
        assert.ok(a[0] >= -.26000001 && a[0] <= .26000001 && a[1] >= -1e-8 && a[1] <= .32000001);
        assert.ok(a[2] >= -.00720001 && a[2] <= .01050001);
        if (p.mat === 16) { limites[0][k] = Math.min(limites[0][k],a[k]); limites[1][k] = Math.max(limites[1][k],a[k]); }
      }
    }
    const volumes = verifierVolume(p);
    if (p.nom.endsWith('-vis')) assert.equal(volumes, 4, 'deux fixations traversantes, deux têtes et deux queues');
    if (p.mat === 16) assert.equal(volumes, 1);
  }
  assert.ok(lisses > 0); assert.equal(count, niveau ? 128 : 872);
  assert.ok(count <= (niveau ? 150 : 900));
  proche(limites[0][0], -.26); proche(limites[1][0], .26); proche(limites[0][1], 0); proche(limites[1][1], .32);
  proche(limites[0][2], -.006); proche(limites[1][2], .006);
}
test('registre autonome, taille et placement', () => {
  const p = charger(); assert.ok(Buffer.byteLength(source) <= 14000);
  assert.ok(p.placement.recul.every(Number.isFinite)); assert.equal(p.placement.souplesse,0); assert.equal(p.placement.raccord,0);
  assert.ok(p.placement.pas > 0 && p.placement.rayon >= .26);
  verifier(p.creer(),0);
});
for (const niveau of [0,1]) test('cotes, volumes, normales, budget et graines LOD '+niveau, () => {
  const p = charger(); for (const graine of graines) verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), options invalides et isolation', () => {
  const p = charger(), q = charger();
  assert.equal(hash(p.creer()), hash(p.creer({})));
  for (const graine of graines) for (const niveau of [0,1]) {
    const o = Object.freeze({graine,niveau}); const h = hash(p.creer(o));
    p.creer({graine: 345,niveau:1-niveau});
    assert.equal(hash(q.creer(o)),h); assert.equal(hash(p.creer(o)),h);
    for (const saison of saisons) assert.equal(hash(p.creer({...o,saison,vent:1})),h);
    const m = p.creer(o); m[0].tri[0][0][0] = 100; m[0].couleur[0] = 100;
    assert.equal(hash(p.creer(o)),h);
  }
  for (const o of [null,false,2,'1',undefined]) assert.equal(hash(p.creer(o)),hash(p.creer()));
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));
});
