import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='derive-avant-c';
const source=readFileSync(new URL('../src/poste/derive-avant-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/derive-avant-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,484,20261214,-17,0xffffffff,0x7fffffff,'ferro','',NaN,Infinity];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const creer=o=>{c.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,c,{timeout:2000});}finally{delete c.o;}};
  return {c,creer,placement:c.BITUME.poste[nom].placement};
}
function volumes(piece){
  const pts=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});
    const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume positif');
  return comps.size;
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let lisses=0,nb=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-derive-avant-c-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([16,1.125,7,18.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const u of ns){proche(Math.hypot(...u),1);assert.ok(dot(u,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
    const count=volumes(p);
    if(p.nom.endsWith('-vis')||p.nom.endsWith('-rondelles'))assert.equal(count,2,'deux fixations distinctes');
    if(p.nom.endsWith('-laque-creme')){
      assert.equal(count,1);const {min,max}=bornes([p]);proche(max[0]-min[0],.52);proche(max[1]-min[1],.32);proche(max[2]-min[2],.012);proche(min[1],0);
      assert.ok(p.tri.some(t=>t.slice(0,3).some(v=>v[2]>.003&&v[2]<.006)),'chanfrein réellement modelé');
    }
  }
  assert.ok(lisses>0);assert.equal(nb,niveau===1?296:1774);assert.ok(nb<=(niveau===1?300:1800));
  for(const suffixe of ['-vis','-rondelles','-laque-creme','-eclats-de-bord'])assert.ok(noms.has('poste-'+nom+suffixe));
  const {min,max}=bornes(pieces);proche(min[1],0);proche(max[1],.32);proche(min[0],-.26);proche(max[0],.26);proche(min[2],-.006);assert.ok(max[2]<=.010);
}
test('registre, placement et source autonome',()=>{
  const {c,creer,placement}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  assert.ok(placement.rayon>=.26&&placement.pas>=.52&&placement.recul.length===2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, budget et volumes fermés LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent sans effet sur la pièce mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }
    assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
  }
  for(const o of [null,undefined,false,{}, {graine:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
