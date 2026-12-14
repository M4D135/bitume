import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='flaque-creux-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,388,20261214,-17,0x7fffffff,0xffffffff,'pluie',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifierVolume(p){
  const e=new Map();let volume=0;
  for(const [a,b,c] of p.tri){
    volume+=dot(a,cross(b,c))/6;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const x=JSON.stringify(u),y=JSON.stringify(v),k=x<y?x+'|'+y:y+'|'+x;
      const t=e.get(k)||[0,0];t[0]++;t[1]+=x<y?1:-1;e.set(k,t);
    }
  }
  assert.ok(volume>0,p.nom+' : volume extérieur');
  for(const [n,s] of e.values()){assert.equal(n,2,p.nom+' : arête fermée');assert.equal(s,0,p.nom+' : sens des arêtes');}
}
function verifier(pieces,niveau){
  const noms=new Set(),mats=new Set([7,16,17,23]);let nb=0,lisses=0,haut=-Infinity,bas=Infinity;
  assert.ok(pieces.length>=4&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>0,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c]){assert.ok(Math.hypot(v[0],v[2])<=1.12);haut=Math.max(haut,v[1]);bas=Math.min(bas,v[1]);}
    }
    verifierVolume(p);
  }
  assert.ok(nb<=(niveau===0?2000:300));assert.ok(lisses>0);assert.ok(haut>.010&&haut<.03&&bas>=-.005);
  const eau=pieces.find(p=>p.nom.endsWith('-eau'));assert.ok(eau&&eau.mat===16);
  const pts=eau.tri.filter(t=>t.slice(3).every(n=>n[1]===1)).flatMap(t=>t.slice(0,3));
  assert.ok(pts.length>0&&pts.every(v=>v[1]===.004));
  const xs=pts.map(v=>v[0]),zs=pts.map(v=>v[2]);
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-1.6)<1e-9);
  assert.ok(Math.max(...zs)-Math.min(...zs)>.55&&Math.max(...zs)-Math.min(...zs)<1.2);
  const granulats=pieces.filter(p=>p.mat===23).flatMap(p=>p.tri);
  assert.ok(granulats.length>0&&granulats.some(t=>t.slice(0,3).some(v=>v[1]>.004)));
  return nb;
}
test('enveloppe, placement et source autonome',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);assert.ok(p.placement.pas>0&&p.placement.rayon>0&&p.placement.recul[0]<=p.placement.recul[1]);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\b(?:Date|document|window|fetch|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)assert.equal(verifier(p.creer({graine,niveau}),niveau),niveau?296:1920);
});
test('déterminisme, diversité, indépendance et quatre saisons sans végétation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));hashes.add(ref);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),ref);
    }
    assert.equal(hashes.size,graines.length);
  }
  const x=a.creer(),ref=hash(b.creer());x[0].tri[0][0][0]=42;x[0].couleur[0]=42;x[0].tri[0][3][0]=42;assert.equal(hash(a.creer()),ref);
  for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),ref);
});
