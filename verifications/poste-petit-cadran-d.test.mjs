import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='petit-cadran-d', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines=[0,1,46,-17,0xffffffff,20261214,'cadran',''], saisons=['printemps','ete','automne','hiver'];
const mats=new Set([1.125,1.25,7,7.25,7.375,17,18.125]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const l=edges.get(k);if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,u<v?1:-1]);
  }});
  for(const [k,l] of edges){assert.equal(l.length,2,piece.nom+' arête '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' sens '+k);}
  const comps=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});const q=comps.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' volume positif');return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=5);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0,traits=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' aire');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const nb=volumes(p);if(p.nom.includes('-traits'))traits+=nb;
  }
  assert.equal(traits,20);assert.ok(lisses>0);assert.ok(total<=(niveau===1?450:3000));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.055)<1e-9);assert.ok(Math.abs(max[2]-min[2]-.055)<1e-9);
  assert.ok(min[0]>=-.005&&max[0]<=.018);return total;
}
test('module autonome et placement',()=>{
  const p=charger(),r=p.placement;assert.equal(r.rayon,.0275);assert.equal(r.souplesse,0);assert.equal(r.raccord,0);assert.ok(r.pas>=.055);assert.equal(r.recul.length,2);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:fetch|document|window|require|import)\b/);
});
for(const niveau of [0,1])test('cotes, 20 traits, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent sans effet sur la pièce rigide',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));hs.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(empreinte(b.creer(o)),h);for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);}
    assert.equal(hs.size,graines.length);
  }
  assert.equal(empreinte(a.creer()),empreinte(a.creer({graine:NaN,niveau:NaN})));assert.equal(empreinte(a.creer(null)),empreinte(a.creer()));
});
test('créations indépendantes et LOD réduit',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),h=empreinte(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(p.creer()),h);
  assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));
});
