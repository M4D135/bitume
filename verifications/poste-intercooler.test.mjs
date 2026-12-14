import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/intercooler.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/intercooler.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,186,-17,0xffffffff,'intercooler','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['intercooler','temoin']);
  const poste=c.BITUME.poste.intercooler;
  return {poste,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste.intercooler.creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-intercooler-.+$/);assert.equal(p.groupe,'intercooler');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),parent=p.tri.map((_,i)=>i),racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns.some(n=>Math.hypot(...sub(n,ns[0]))>1e-5))lisses++;
      for(const v of [a,b,c])for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const v=[a,b,c].map(x=>JSON.stringify(x));
      for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,sgn=a<b?1:-1;const list=aretes.get(k)||[];if(list.length)parent[racine(i)]=racine(list[0][0]);list.push([i,sgn]);aretes.set(k,list);}
    }
    for(const l of aretes.values()){assert.equal(l.length,2,p.nom+' : arête fermée');assert.equal(l[0][1]+l[1][1],0,p.nom+' : orientation');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const k=racine(i),v=volumes.get(k)||0;volumes.set(k,v+dot(t[0],cross(t[1],t[2]))/6);}
    for(const v of volumes.values())assert.ok(v>0,p.nom+' : volume orienté');
  }
  assert.equal(total,niveau===0?2396:284);assert.ok(total<=(niveau===0?2400:300));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9&&Math.abs(max[1]-.3)<1e-9);assert.ok(Math.abs(min[2]+.3)<1e-9&&Math.abs(max[2]-.3)<1e-9);assert.ok(Math.abs(min[0]+.151)<1e-9&&Math.abs(max[0]-.05)<1e-9);
  const durites=pieces.find(p=>p.nom.endsWith('silicone-rouge'));assert.ok(durites.couleur[0]>.4&&durites.couleur[1]<.04);
  for(const s of [-1,1]){
    const v=durites.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0]+.151)<1e-9&&s*p[2]>0);const ys=v.map(p=>p[1]);
    assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-.070)<1e-9);
    const rs=v.map(p=>Math.hypot(p[1]-(s===-1?.092:.208),p[2]-s*.242));assert.ok(rs.some(r=>Math.abs(r-.031)<1e-9));
  }
  if(niveau===0)assert.equal(pieces.find(p=>p.nom.endsWith('ailettes')).tri.length,90*12);
}
test('intercooler : autonomie, placement et limite de taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.32&&poste.placement.pas>0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('intercooler : géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('intercooler : déterminisme inter-VM, options invalides et saisons invariantes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine});const attendu=hash(a.creer(o));a.creer({niveau:1-niveau,graine:42});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);}
  for(const o of [null,false,0,'',undefined,{graine:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('intercooler : créations indépendantes',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
