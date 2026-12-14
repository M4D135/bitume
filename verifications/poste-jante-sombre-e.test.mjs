import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='jante-sombre-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'jante',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["jante-sombre-e"].creer(o)',c,{timeout:1500});}finally{delete c.o;}}};
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,5);const noms=new Set();let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-jante-sombre-e-(fut|branches|moyeu|ecrou|valve)$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
    const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)/area>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,k)=>Math.abs(v-ns[1][k])>1e-5))lisses++;
      const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;const e=edges.get(k);if(e){e.push([i,s]);parent[root(i)]=root(e[0][0]);}else edges.set(k,[[i,s]]);}
    }
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : volume fermé');assert.equal(e[0][1]+e[1][1],0,p.nom+' : orientation cohérente');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const q=volumes.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume orienté vers extérieur');
    assert.equal(volumes.size,p.nom.endsWith('-branches')?10:1);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?2500:400));assert.equal(total,niveau===0?2444:400);
  assert.ok(Math.abs(max[0]-min[0]-.36)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.36)<1e-8);
  assert.ok(Math.abs(max[2]-min[2]-.26)<1e-8);
  const hub=pieces.find(p=>p.nom.endsWith('-moyeu')),front=Math.max(...hub.tri.flatMap(t=>t.slice(0,3).map(v=>v[2])));assert.ok(max[2]-front>=.075);
}
test('enveloppe, placement et absence de dépendances',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|fetch|document|window|require|Image|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
  const {placement,creer}=charger();assert.equal(placement.rayon,.18);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, dix branches et demi-budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet mécanique, vent et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
  for(const niveau of [0,1]){assert.ok(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size>1);const ref=hash(a.creer({niveau}));for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),ref);}
});
test('aucun tableau mutable partagé entre deux créations',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=99;a[0].couleur[0]=99;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
