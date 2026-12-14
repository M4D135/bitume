import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pedalier-reglable';
const source=readFileSync(new URL('../src/poste/pedalier-reglable.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
const {creer,placement}=charger();
const saisons=['printemps','ete','automne','hiver'];
const cle=p=>p.map(x=>Math.round(x*1e10)).join(',');
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14 && pieces.length>=6);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pedalier-reglable-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map(),vertices=new Set();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom);volume+=dot(a,cross(b,c))/6;
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      for(let j=0;j<3;j++){
        const v=t[j],a=cle(v),b=cle(t[(j+1)%3]),k=[a,b].sort().join('|');
        vertices.add(a);const [count,sens]=edges.get(k)||[0,0];edges.set(k,[count+1,sens+(a<b?1:-1)]);
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      }
    }
    for(const [count,sens] of edges.values()){assert.equal(count,2,p.nom+' arête fermée');assert.equal(sens,0,p.nom+' arête orientée');}
    if(p.nom.endsWith('-plateau'))assert.equal(vertices.size-edges.size+p.tri.length,niveau===1?0:-6,'perforations traversantes');
    assert.ok(volume>0,p.nom+' volume positif');total+=p.tri.length;
  }
  assert.equal(total,niveau===1?180:1400);assert.ok(lisses>0);
  assert.ok(min[1]===0&&max[1]>.22&&max[1]<.34);
  assert.ok(min[0]>=-.164001&&max[0]<=.180001&&min[2]>=-.179001&&max[2]<=.179001);
  for(const n of ['embrayage','frein','accelerateur'])assert.ok(noms.has('poste-'+nom+'-'+n+'-plateau'));
}
test('enveloppe, placement et taille',()=>{assert.ok(Buffer.byteLength(source)<=14000);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.247);assert.equal(hash(creer()),hash(creer(null)));});
for(const niveau of [0,1])test('maillage fermé, normales, cotes et budget LOD '+niveau,()=>{
  for(const graine of [0,46,-17,'course',NaN])for(const angles of [undefined,[-8,-8,-8],[35,35,35],[-8,35,0],[NaN,Infinity,-Infinity]])verifier(creer({niveau,graine,angles}),niveau);
});
test('angles indépendants, limites et repli',()=>{
  for(const niveau of [0,1]){
    const o={niveau,angles:{embrayage:0,frein:0,accelerateur:0}}, a=creer(o);
    for(const n of Object.keys(o.angles)){
      const b=creer({niveau,angles:{...o.angles,[n]:25}});
      for(const p of a.filter(x=>x.nom.endsWith('-plateau'))){const q=b.find(x=>x.nom===p.nom);if(p.nom.includes(n))assert.notEqual(hash(p),hash(q));else assert.equal(hash(p),hash(q));}
      assert.notEqual(hash(a.find(p=>p.nom.endsWith('tiges-inox'))),hash(b.find(p=>p.nom.endsWith('tiges-inox'))));
    }
    assert.equal(hash(creer({niveau,angles:[100,100,100]})),hash(creer({niveau,angles:[35,35,35]})));
    assert.equal(hash(creer({niveau,angles:[NaN,Infinity,null]})),hash(creer({niveau})));
  }
});
test('déterminisme, saisons neutres, indépendance des sorties',()=>{
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'course',niveau});const a=creer(o),b=creer(o),h=hash(b);
    for(const saison of saisons)assert.equal(hash(creer({...o,saison})),h);
    assert.notEqual(hash(creer({...o,graine:'autre'})),h);assert.equal(hash(charger().creer(o)),h);
    a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);
  }
});
