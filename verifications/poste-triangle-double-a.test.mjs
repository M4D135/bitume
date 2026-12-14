import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='triangle-double-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(p){
  const edges=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  p.tri.forEach((t,i)=>{for(let j=0;j<3;j++){
    const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const comps=new Map();p.tri.forEach((t,i)=>{
    const r=root(i);if(!comps.has(r))comps.set(r,{o:t[0],v:0});const c=comps.get(r);
    const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let count=0,smooth=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-triangle-double-a-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7,7.25,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' normale sortante');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)smooth++;
    }
    volumes(p);
  }
  assert.ok(smooth>0);assert.ok(count<=(niveau===1?600:3800));
  for(const n of ['triangle-superieur','triangle-inferieur','biellette-poussee','rotules-acier','porte-moyeu','douilles-ancrage','moyeu','boulonnerie'])assert.ok(names.has('poste-'+nom+'-'+n));
  assert.ok(Math.abs(max[2]-min[2]-.75)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.30&&max[1]<.33);assert.ok(max[0]-min[0]>.47&&max[0]-min[0]<.52);
  return count;
}
test('enveloppe, placement et autonomie',()=>{
  const a=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(a.placement.souplesse,0);assert.equal(a.placement.raccord,0);assert.ok(a.placement.rayon>=.375);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s/);
  assert.equal(hash(a.creer()),hash(a.creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const a=charger();for(const graine of [0,46,-17,0xffffffff,'ferro',NaN,Infinity])assert.equal(verifier(a.creer({niveau,graine}),niveau),niveau?508:3756);
});
test('déterminisme, saisons inertes et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,'ferro',NaN]){
    const o=Object.freeze({graine,niveau}),ref=hash(a.creer(o));
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
});
test('pas de partage mutable entre créations',()=>{
  const a=charger(),p=a.creer(),q=a.creer(),h=hash(q);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
