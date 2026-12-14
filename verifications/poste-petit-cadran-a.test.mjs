import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='petit-cadran-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((tri,i)=>{
    assert.equal(tri.length,6);
    for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
    assert.ok(area>1e-12,piece.nom+' : triangle dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/area>1e-8,piece.nom+' : normale inversée');}
    const ids=[a,b,c].map(id);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : volume ouvert');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  return volumes.size;
}

test('module autonome et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=charger().placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0);assert.equal(p.souplesse,0);assert.equal(p.rayon,.0275);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('LOD '+niveau+' : cotes, budget, topologie, normales et vingt index',()=>{
  const pieces=charger().creer({niveau}),noms=new Set();let nb=0,index=0,lisses=0;
  assert.ok(pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;const comps=verifier(p);
    if(p.nom.includes('graduations'))index+=comps;
    for(const t of p.tri){for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-7))lisses++;}
  }
  assert.equal(index,20);assert.ok(lisses>0);assert.ok(nb<=(niveau===0?3000:450));
  assert.equal(nb,niveau===0?2596:444);
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.055)<1e-10);assert.ok(Math.abs(max[2]-min[2]-.055)<1e-10);
  assert.ok(min[0]>=0&&max[0]<=.023+1e-10);
  for(const s of ['boitier','lunette','fond','graduations','graduations-longues','aiguille','moyeu'])assert.ok(noms.has('poste-'+nom+'-'+s));
});
test('déterminisme, saisons sans effet mécanique, options invalides et isolation',()=>{
  const a=charger(),b=charger();
  assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer()),hash(a.creer({niveau:NaN,graine:Infinity})));
  for(const niveau of [0,1]){
    const attendu=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,46,-17,'atelier',NaN]){
      const o=Object.freeze({niveau,saison,graine,vent:.9});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    }
    const p=a.creer({niveau});p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer({niveau})),attendu);
  }
});
