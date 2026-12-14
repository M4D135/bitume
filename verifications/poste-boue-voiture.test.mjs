import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/boue-voiture.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/boue-voiture.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines = [0, 1, 46, 166, -17, 0x7fffffff, 0xffffffff, 'boue', ''];
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const budgets = [[852, 1608, 2364, 3120], [168, 224, 308, 364]];
const compter = p => p.reduce((n, a) => n + a.tri.length, 0);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const c = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit, fetch: interdit, require: interdit, Image: interdit, WebSocket: interdit,
    XMLHttpRequest: interdit, performance: { now: interdit }, crypto: { getRandomValues: interdit } },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(c, { timeout: 1000 });
  assert.equal(c.BITUME.temoin, temoin);
  assert.equal(c.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(), ['boue-voiture', 'temoin']);
  return { placement: c.BITUME.poste['boue-voiture'].placement, creer(o) {
    c.options = o;
    try { return vm.runInContext("BITUME.poste['boue-voiture'].creer(options)", c, { timeout: 2000 }); }
    finally { delete c.options; }
  } };
}
function verifier(pieces, niveau, usure) {
  assert.ok(pieces.length >= 4 && pieces.length <= 14);
  assert.equal(compter(pieces), budgets[niveau][usure]);
  assert.ok(compter(pieces) <= (niveau ? 400 : 3600));
  const noms = new Set(), zones = new Set(), teintes = new Set();
  for (const p of pieces) {
    assert.match(p.nom, /^poste-boue-voiture-.+$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe, 'boue-voiture');
    assert.ok([7, 17, 18.125].includes(p.mat)); teintes.add(p.mat);
    assert.equal(p.couleur.length, 3);
    assert.ok(p.couleur.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
    assert.ok(p.tri.length > 0);
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (const v of t) assert.ok(v.length === 3 && v.every(Number.isFinite));
      const [a,b,c,...ns] = t;
      const signe = Math.sign(a[2]);
      const arriere = a[0] < -1.3;
      zones.add(signe + ':' + arriere);
      for (const v of [a,b,c]) {
        assert.equal(v[2], a[2], 'plaque parfaitement plane');
        assert.ok(Math.abs(v[2]) >= .862 && Math.abs(v[2]) < .865);
        assert.ok(v[0] >= (arriere ? -2.055 : -.22) - 1e-10 && v[0] <= (arriere ? -1.47 : .99) + 1e-10);
        assert.ok(v[1] >= .241 - 1e-10 && v[1] <= (arriere ? .665 : .80) + 1e-10);
        assert.ok(v[0]**2 + v[2]**2 < 2.3**2, 'rayon de placement');
      }
      const face = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
      assert.ok(face*signe > 1e-12, 'aire et orientation extérieure');
      for (const n of ns) {
        assert.ok(Math.abs(Math.hypot(...n)-1) < 1e-9);
        assert.equal(n[0], 0); assert.equal(n[1], 0); assert.equal(n[2], signe);
      }
    }
  }
  assert.equal(zones.size, 4, 'les quatre éventails sont présents');
  assert.equal(teintes.size, 3, 'boue humide, sèche et eau sale');
}

test('boue-voiture : registre autonome, placement et limite de taille', () => {
  const { placement, creer } = charger();
  assert.deepEqual(JSON.parse(JSON.stringify(placement)), { recul: [0,0], pas: 4.2, souplesse: 0, rayon: 2.3, raccord: 0 });
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.equal(empreinte(creer()), empreinte(creer({})));
  assert.equal(empreinte(creer()), empreinte(creer({usure:1})));
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export|Date)\b|Math\s*\.\s*random/);
});
for (const niveau of [0,1]) for (const usure of [0,1,2,3]) {
  test(`boue-voiture : LOD ${niveau}, usure ${usure}, cotes et normales`, () => {
    const { creer } = charger();
    for (const graine of graines) verifier(creer({graine,niveau,usure}),niveau,usure);
  });
}
test('boue-voiture : usure cumulative, LOD et diversité des graines', () => {
  const { creer } = charger();
  for (const niveau of [0,1]) {
    const liste = p => new Set(p.flatMap(a => a.tri.map(t => a.nom+JSON.stringify(t))));
    for (const graine of graines) for (let u = 0; u < 3; u++) {
      const a = liste(creer({graine,niveau,usure:u})), b = liste(creer({graine,niveau,usure:u+1}));
      assert.ok(b.size > a.size);
      for (const t of a) assert.ok(b.has(t), 'les marques existantes ne bougent pas');
      assert.ok(compter(creer({graine,niveau:1,usure:u})) < compter(creer({graine,niveau:0,usure:u})));
    }
    assert.equal(new Set(graines.map(graine => empreinte(creer({graine,niveau,usure:3})))).size, graines.length);
  }
});
test('boue-voiture : reproductibilité, saisons et paramètres hors domaine', () => {
  const a = charger(), b = charger();
  for (const niveau of [0,1]) for (const usure of [0,1,2,3]) {
    const o = Object.freeze({graine:166,niveau,usure});
    const h = empreinte(a.creer(o));
    a.creer({graine:42});
    assert.equal(empreinte(a.creer(o)), h);
    assert.equal(empreinte(b.creer(o)), h);
    for (const saison of saisons) assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);
  }
  const defaut = empreinte(a.creer());
  for (const o of [null, false, {}, {graine:NaN}, {graine:Infinity}, {usure:NaN}, {niveau:'1'}, {usure:Infinity}]) assert.equal(empreinte(a.creer(o)),defaut);
  assert.equal(empreinte(a.creer({usure:-1})),empreinte(a.creer({usure:0})));
  assert.equal(empreinte(a.creer({usure:99})),empreinte(a.creer({usure:3})));
  const p = a.creer(), q = a.creer(); p[0].tri[0][0][0] = 100; p[0].couleur[0] = 100;
  assert.equal(empreinte(q),defaut); assert.equal(empreinte(a.creer()),defaut);
});
