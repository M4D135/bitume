import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/bouton-poussoir.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/bouton-poussoir.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const proche = (a, b, tol = 1e-10) => assert.ok(Math.abs(a-b) <= tol, `${a} != ${b}`);
const matieres = new Set([1.125, 16, 17]);
const total = p => p.reduce((n, v) => n + v.tri.length, 0);
const points = p => p.tri.flatMap(t => t.slice(0, 3));
const sommet = p => Math.max(...points(p).map(v => v[1]));
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin }, temoin }, Math: Object.freeze(math),
    Date: interdit, fetch: interdit, XMLHttpRequest: interdit, Image: interdit, require: interdit,
    performance: Object.freeze({ now: interdit }) }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['bouton-poussoir', 'temoin']);
  return contexte.BITUME.poste['bouton-poussoir'];
}

function verifier(pieces, niveau, course) {
  assert.ok(pieces.length >= 3 && pieces.length <= 14);
  assert.equal(new Set(pieces.map(p => p.nom)).size, pieces.length);
  assert.equal(total(pieces), niveau === 0 ? 1344 : 180);
  const tous = pieces.flatMap(points);
  proche(Math.max(...tous.map(p => Math.hypot(p[0], p[2]))), .009);
  proche(Math.min(...tous.map(p => p[1])), 0);
  proche(Math.max(...tous.map(p => p[1])), .0076-course);
  let lisses = 0;
  for (const p of pieces) {
    assert.match(p.nom, /^poste-bouton-poussoir-/);
    assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length === 3 && p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.match(p.groupe, /^bouton-poussoir-(fixe|mobile)$/);
    let volume = 0;
    const aretes = new Map();
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (const v of t) assert.ok(v.length === 3 && v.every(Number.isFinite));
      const [a,b,c,na,nb,nc] = t;
      const face = cross(sub(b,a), sub(c,a)), aire = Math.hypot(...face);
      assert.ok(aire > 1e-12, 'triangle dégénéré');
      for (const n of [na,nb,nc]) {
        proche(Math.hypot(...n), 1, 1e-8);
        assert.ok(dot(face,n)/aire > 1e-8, 'normale externe');
      }
      if (Math.hypot(...sub(na,nb)) > 1e-5) lisses++;
      volume += dot(a,cross(b,c))/6;
      for (let j=0;j<3;j++) {
        const u=JSON.stringify(t[j]), v=JSON.stringify(t[(j+1)%3]);
        const k=u<v?u+'|'+v:v+'|'+u;
        const compte=aretes.get(k)||[0,0];
        compte[0]++; compte[1]+=u<v?1:-1; aretes.set(k,compte);
      }
    }
    assert.ok(volume > 0, 'volume extérieur positif');
    for (const [n,sens] of aretes.values()) { assert.equal(n,2); assert.equal(sens,0); }
    if (p.groupe.endsWith('mobile')) {
      assert.ok(points(p).every(v=>Math.hypot(v[0],v[2]) < .0076 && v[1] > .00025));
    }
  }
  assert.ok(lisses > 0);
}

test('bouton : registre autonome, placement et taille du source', () => {
  const b = charger();
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  assert.equal(b.placement.rayon,.009); assert.equal(b.placement.raccord,0);
  assert.equal(b.placement.souplesse,0); assert.ok(b.placement.pas >= .018);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for (const niveau of [0,1]) {
  test(`bouton : géométrie fermée, normales, cotes et budget LOD ${niveau}`, () => {
    const b=charger();
    for(const pression of [0,.5,1]) verifier(b.creer({niveau,pression}),niveau,.002*pression);
  });
}
test('bouton : course 2 mm, parties fixes immobiles, retour critique monotone', () => {
  const b=charger(); proche(b.course({pression:1}),.002); proche(b.course({pression:-1}),0);
  proche(b.course({pression:2}),.002);
  let prev=.002;
  for(let i=0;i<=200;i++) {
    const d=b.course({pression:1,tempsRetour:i/1000});
    assert.ok(d>=0 && d<=prev+1e-12); prev=d;
  }
  assert.ok(b.course({pression:1,tempsRetour:.25}) < .000005);
  for(const niveau of [0,1]) {
    const repos=b.creer({niveau}), presse=b.creer({niveau,pression:1});
    for(let i=0;i<repos.length;i++) {
      if(repos[i].groupe.endsWith('fixe')) assert.equal(empreinte(repos[i]),empreinte(presse[i]));
      else {
        proche(sommet(repos[i])-sommet(presse[i]),.002);
        for(let j=0;j<repos[i].tri.length;j++) {
          const a=repos[i].tri[j],c=presse[i].tri[j];
          for(let k=0;k<3;k++){ proche(a[k][0],c[k][0]); proche(a[k][1]-c[k][1],.002); proche(a[k][2],c[k][2]); }
          assert.equal(empreinte(a.slice(3)),empreinte(c.slice(3)));
        }
      }
    }
  }
});
test('bouton : lueur modulable, ni NaN ni changement de géométrie', () => {
  const b=charger();
  for(const niveau of [0,1]) {
    const a=b.creer({niveau,lueur:0}),c=b.creer({niveau,lueur:1});
    assert.equal(empreinte(a.map(p=>p.tri)),empreinte(c.map(p=>p.tri)));
    assert.ok(c[2].couleur[0] > a[2].couleur[0]);
    for(const lueur of [NaN,Infinity,-2,2,null,'1']) verifier(b.creer({niveau,lueur}),niveau,0);
  }
});
test('bouton : déterminisme, saisons sans effet (pièce industrielle), options invalides', () => {
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const attendu=empreinte(a.creer({niveau}));
    for(const saison of saisons) for(const graine of [0,46,-17,'ambre',NaN]) {
      const o=Object.freeze({niveau,saison,graine});
      assert.equal(empreinte(a.creer(o)),attendu);
      assert.equal(empreinte(b.creer(o)),attendu);
    }
    for(const pression of [NaN,Infinity,null,'1']) assert.equal(empreinte(a.creer({niveau,pression})),attendu);
  }
  assert.equal(empreinte(a.creer()),empreinte(a.creer(null)));
  const p=a.creer(), q=a.creer(), h=empreinte(q); p[0].tri[0][0][0]=42; p[0].couleur[0]=42;
  assert.equal(empreinte(q),h); assert.equal(empreinte(a.creer()),h);
});
