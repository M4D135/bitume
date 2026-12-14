import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='coiffe-allumage';
const source=readFileSync(new URL('../src/poste/coiffe-allumage.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,193,-17,0xffffffff,'allumage','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:MathLocal,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function composantes(tri){
  const parents=tri.map((_,i)=>i),edges=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const [i,t] of tri.entries())for(let j=0;j<3;j++){
    const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation arête');}
  const volumes=new Map();
  for(const [i,[a,b,c]] of tri.entries()){
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:a,v:0});const q=volumes.get(k);
    q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;
  }
  for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  return volumes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-coiffe-allumage-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,7.25,7.375,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));
    const count=composantes(p.tri);if(p.nom.endsWith('-cables')||p.nom.endsWith('-manchons'))assert.equal(count,8);else if(p.nom.endsWith('-vis'))assert.equal(count,2);else assert.equal(count,1);
    for(const t of p.tri){
      total++;assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const u of ns){assert.ok(Math.abs(Math.hypot(...u)-1)<1e-6);assert.ok(dot(n,u)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
  }
  assert.equal(total,niveau===1?92:796);assert.ok(total<=(niveau===1?100:800));assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-.2)<1e-8);assert.ok(Math.abs(max[2]-min[2]-.12)<1e-8);
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-.171)<1e-8);
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=Math.hypot(.1,.06));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import|export)\b/);
  verifier(p.creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
  for(const o of [undefined,null,0,'',{}, {graine:NaN},{niveau:NaN}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  const c=a.creer(),d=a.creer();c[0].couleur[0]=99;c[0].tri[0][0][0]=99;assert.equal(hash(d),hash(a.creer()));
});
