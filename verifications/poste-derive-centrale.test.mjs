import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='derive-centrale';
const source=readFileSync(new URL('../src/poste/derive-centrale.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/derive-centrale.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proches=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const module=ctx.BITUME.poste[nom];
  return {module,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["derive-centrale"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Arêtes fermées et opposées, volume positif pour chaque composante connexe.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
      if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);
    }
  }
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom);assert.equal(es[0][1]+es[1][1],0,piece.nom);}
  const vs=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!vs.has(k))vs.set(k,0);
    vs.set(k,vs.get(k)+dot(t[0],cross(t[1],t[2]))/6);
  }
  for(const v of vs.values())assert.ok(v>1e-12,piece.nom+' : volume extérieur');
  return vs.size;
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);
  }
  return {min,max};
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,3);assert.ok(pieces.length<=14);
  const noms=new Set(),mats=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-derive-centrale-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,1.125,1.25].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' : aire');
      for(const n of t.slice(3)){proches(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    assert.equal(volumes(p),p.mat===7.125?1:p.mat===1.25?2:6);
  }
  assert.equal(mats.size,3);assert.ok(lisses>0);assert.ok(total<=(niveau===1?250:1800));
  const {min,max}=bornes(pieces);proches(min[1],0);proches(max[1],.9);proches(max[0]-min[0],.4);
  assert.ok(max[2]<=.043+1e-8&&min[2]>=-.043-1e-8);
  const carbone=pieces.find(p=>p.mat===7.125),b=bornes([carbone]);
  proches(b.min[2],-b.max[2]);assert.ok(b.max[2]-b.min[2]>.030&&b.max[2]-b.min[2]<.033);
  assert.ok(carbone.couleur[2]>carbone.couleur[0]);
  return total;
}
test('dérive : registre, contrat, placement et taille',()=>{
  const {module,creer}=charger();assert.equal(typeof module.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.2&&p.souplesse===0&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer(null)));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|import|export)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('dérive : géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();assert.equal(verifier(creer({niveau}),niveau),niveau===1?248:1704);
});
test('dérive : déterminisme, saisons invariantes, graines et valeurs invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const attendu=hash(a.creer({niveau}));
    for(const graine of [0,1,-17,0xffffffff,'carbone',NaN,Infinity,null])for(const saison of saisons){
      const options=Object.freeze({niveau,graine,saison,vent:NaN});
      assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    }
    assert.notEqual(hash(a.creer({niveau:1-niveau})),attendu);
    assert.equal(hash(a.creer({niveau})),attendu);
  }
  for(const niveau of [NaN,Infinity,-1,'1',2,null])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('dérive : pas de partage mutable entre créations',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);
  a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
