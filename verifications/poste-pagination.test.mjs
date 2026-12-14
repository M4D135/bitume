import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pagination.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pagination.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a.reduce((s, v, i) => s + v*b[i], 0);
const proche = (a, b, tol = 1e-9) => assert.ok(Math.abs(a-b) <= tol, `${a} ≠ ${b}`);
const saisons = ['printemps', 'ete', 'automne', 'hiver'];
const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
function charger() {
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    WebSocket: interdit('WebSocket'), require: interdit('require') },
    { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pagination', 'temoin']);
  return contexte.BITUME.poste.pagination;
}
function bornes(piece) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const tri of piece.tri) for (const p of tri.slice(0, 3)) for (let k=0; k<3; k++) {
    min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
  }
  return { min, max };
}
function verifier(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length >= 5 && pieces.length <= 7);
  const noms = new Set(); let total = 0, lisse = false;
  for (const p of pieces) {
    assert.match(p.nom, /^poste-pagination-(point|insert)-[1-5]$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe, 'pagination'); assert.ok([16,17].includes(p.mat));
    assert.ok(p.couleur.length === 3 && p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    assert.ok(p.tri.length > 0); total += p.tri.length;
    const aretes = new Map(); let volume = 0;
    const origine = p.tri[0][0];
    for (const tri of p.tri) {
      assert.equal(tri.length, 6);
      assert.ok(tri.every(v => v.length === 3 && v.every(Number.isFinite)));
      const [a,b,c,na,nb,nc] = tri;
      const face = cross(sub(b,a), sub(c,a)), aire = Math.hypot(...face);
      assert.ok(aire > 1e-12, 'triangle non dégénéré');
      for (const n of [na,nb,nc]) {
        proche(Math.hypot(...n), 1, 1e-6);
        assert.ok(dot(face,n)/aire > 1e-8, 'normale extérieure');
      }
      if (Math.hypot(...sub(na,nb)) > 1e-5) lisse = true;
      volume += dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
      for (const [u,v] of [[a,b],[b,c],[c,a]]) {
        const x=JSON.stringify(u), y=JSON.stringify(v), cle=x<y?x+'|'+y:y+'|'+x;
        const e=aretes.get(cle)||[0,0]; e[0]++; e[1]+=x<y?1:-1; aretes.set(cle,e);
      }
    }
    assert.ok(volume > 0, 'volume extérieur positif');
    for (const e of aretes.values()) assert.deepEqual(e,[2,0], 'volume fermé, arête orientée');
    const {min,max} = bornes(p);
    assert.ok(min[0] >= 0 && max[0] <= .00183+1e-10 && min[1] >= -1e-10 && max[1] <= .006+1e-10);
    assert.ok(min[2] >= -.038-1e-10 && max[2] <= .038+1e-10);
    if (p.nom.includes('-point-')) {
      proche(min[1],0); proche(max[1],.006);
      const page = Number(p.nom.at(-1)); proche((min[2]+max[2])/2,(page-3)*.015);
      assert.ok(max[2]-min[2] >= .006-1e-9 && max[2]-min[2] <= .016+1e-9);
    }
  }
  assert.ok(lisse); assert.ok(total <= (niveau === 1 ? 80 : 600), 'budget : '+total);
  for (let i=1;i<=5;i++) assert.ok(noms.has('poste-pagination-point-'+i));
  return total;
}
function largeur(pieces, page) {
  const {min,max}=bornes(pieces.find(p=>p.nom==='poste-pagination-point-'+page));
  return max[2]-min[2];
}

test('module autonome, format, placement et limite de taille', () => {
  const p=charger(); assert.equal(typeof p.creer,'function'); assert.equal(p.dureeMs,150);
  assert.equal(p.placement.souplesse,0); assert.ok(p.placement.rayon >= .038);
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date|WebSocket)\b|\bMath\s*\.\s*random\b/);
});
for (const niveau of [0,1]) {
  test('maillages fermés, normales, cotes et budget LOD '+niveau, () => {
    const p=charger(); let max=0;
    for(let page=1;page<=5;page++) for(let precedente=1;precedente<=5;precedente++) {
      for(const tempsMs of [0,1,7,37.5,75,112.5,149,150]) {
        max=Math.max(max,verifier(p.creer({page,precedente,tempsMs,niveau}),niveau));
      }
    }
    assert.equal(max,niveau===1?76:596);
  });
  test('cinq points, pilule 16 mm et transition 150 ms LOD '+niveau, () => {
    const p=charger(); let avant=0;
    for(const tempsMs of [0,15,37.5,75,112.5,135,150]) {
      const a=p.creer({page:5,precedente:1,tempsMs,niveau});
      const t=tempsMs/150, s=t*t*(3-2*t);
      proche(largeur(a,5),.006+.010*s); proche(largeur(a,1),.016-.010*s);
      assert.ok(largeur(a,5)>avant); avant=largeur(a,5);
      for(const i of [2,3,4]) proche(largeur(a,i),.006);
    }
    const a=p.creer({page:5,niveau});
    assert.ok(a.find(v=>v.nom.endsWith('point-5')).couleur[0] > a.find(v=>v.nom.endsWith('point-1')).couleur[0]);
  });
}
test('clic direct sur cinq zones fixes, marges et refus hors panneau', () => {
  const p=charger();
  for(let i=1;i<=5;i++) for(const dz of [-.0069,0,.0069]) for(const y of [-.002,.003,.008]) {
    assert.equal(p.pageAuClic({y,z:(i-3)*.015+dz}),i);
  }
  assert.equal(p.pageAuClic({y:.003,z:-.038}),1);
  assert.equal(p.pageAuClic({y:.003,z:.038}),5);
  for(const v of [undefined,null,{}, {y:NaN,z:0},{y:0,z:Infinity},{y:.01,z:0},{y:0,z:.04}]) {
    assert.equal(p.pageAuClic(v),null);
  }
});
test('déterminisme, saisons neutres, repli sûr et indépendance', () => {
  const p=charger(), q=charger();
  const defaut=empreinte(p.creer());
  for(const v of [null,undefined,false,0,'page',{}, {page:NaN,precedente:Infinity,tempsMs:NaN}, {page:0,precedente:7}]) {
    assert.equal(empreinte(p.creer(v)),defaut);
  }
  for(const niveau of [0,1]) {
    const o=Object.freeze({page:4,precedente:2,tempsMs:75,niveau});
    const a=p.creer(o), e=empreinte(a);
    for(const saison of saisons) for(const graine of [0,1,-17,'pagination',NaN,Infinity]) {
      assert.equal(empreinte(p.creer({...o,saison,graine,vent:1})),e);
    }
    assert.equal(empreinte(q.creer(o)),e);
    a[0].tri[0][0][0]=42; a[0].couleur[0]=42;
    assert.equal(empreinte(p.creer(o)),e);
    assert.equal(empreinte(p.creer({...o,tempsMs:-1})),empreinte(p.creer({...o,tempsMs:0})));
    assert.equal(empreinte(p.creer({...o,tempsMs:500})),empreinte(p.creer({...o,tempsMs:150})));
  }
});
