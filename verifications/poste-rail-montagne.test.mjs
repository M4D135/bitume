import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/rail-montagne.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rail-montagne.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,42,20261214,-17,0x7fffffff,0xffffffff,'montagne','été','',...Array.from({length:20},(_,i)=>i*7919+71)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['rail-montagne','temoin']);
  return {placement:ctx.BITUME.poste['rail-montagne'].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['rail-montagne'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();
  piece.tri.forEach((tr,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{origin:tr[0],v:0});const c=comps.get(k),[a,b,d]=tr.slice(0,3).map(p=>sub(p,c.origin));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-rail-montagne-.+$/);assert.equal(p.groupe,'rail-montagne');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,1.125,7,18.125,7.375,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      for(let j=0;j<6;j++){const v=tr[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);}
      const [a,b,c,...ns]=tr,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns)assert.ok(dot(v,n)/area>1e-8,p.nom+' : normale extérieure');
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(Math.abs(max[1]-.805)<1e-8);assert.ok(min[2]>=-.18&&max[2]<=.23);
  assert.ok(lisses>0);assert.equal(total,niveau===0?3384:304);assert.ok(total<=(niveau===0?3400:350));
  for(const nom of ['bois','acier','boulon','support','ambre'])assert.ok(noms.has('poste-rail-montagne-'+nom));
  const amber=pieces.find(p=>p.nom.endsWith('-ambre'));assert.ok(amber.tri.some(t=>t[0][0]<0)&&amber.tri.some(t=>t[0][0]>0));
  return total;
}
function profil(pieces,ext){
  const pts=new Set();for(const p of pieces)if(p.nom.endsWith('-bois')||p.nom.endsWith('-acier'))for(const tr of p.tri)for(const v of tr.slice(0,3))if(v[0]===ext)pts.add(p.nom+':'+JSON.stringify(v.slice(1)));
  return [...pts].sort();
}
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=2&&placement.recul[0]>=.18&&placement.recul[1]>=placement.recul[0]);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('raccord de 4 m identique entre graines, extrémités et LOD',()=>{
  const {creer}=charger(),ref=profil(creer({graine:0,niveau:0}),-2);assert.ok(ref.length>20);
  for(const niveau of [0,1])for(const graine of graines.slice(0,8)){const p=creer({graine,niveau});assert.deepEqual(profil(p,-2),ref);assert.deepEqual(profil(p,2),ref);}
});
test('déterminisme, saisons neutres, indépendance du vent',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines.slice(0,10)){
    const o=Object.freeze({niveau,graine}),ref=hash(a.creer(o));a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);
  }
  for(const niveau of [0,1])assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
});
test('options invalides et tableaux indépendants',()=>{
  const {creer}=charger(),ref=hash(creer());for(const o of [null,undefined,false,0,'rail',{}, {graine:NaN,niveau:Infinity},{graine:{},niveau:'1'}])assert.equal(hash(creer(o)),ref);
  const a=creer(),b=creer();a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
