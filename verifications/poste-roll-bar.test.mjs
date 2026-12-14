import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/roll-bar.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/roll-bar.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+" ≠ "+String(b));
const graines=[0,1,46,20261214,-17,0xffffffff,'inox',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},setTimeout:interdit,setInterval:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin); assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['roll-bar','temoin']);
  const poste=contexte.BITUME.poste['roll-bar'];
  return {poste,creer(o){contexte.options=o;return vm.runInContext("BITUME.poste['roll-bar'].creer(options)",contexte,{timeout:2000});}};
}
function verifierVolume(p){
  const sommets=new Map(), aretes=new Map(), parents=p.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(v){const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  p.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' sens');}
  const volumes=new Map();
  p.tri.forEach((tri,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});
    const c=volumes.get(k),[a,b,d]=tri.slice(0,3).map(x=>sub(x,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const {v} of volumes.values())assert.ok(v>0,p.nom+' volume extérieur');
  return volumes.size;
}
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let compte=0,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>=4);
  for(const p of pieces){
    assert.match(p.nom,/^poste-roll-bar-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'roll-bar');assert.ok([1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    compte+=p.tri.length;assert.ok(p.tri.length>0);
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri;const f=cross(sub(b,a),sub(c,a));assert.ok(Math.hypot(...f)>1e-12);
      for(const n of ns){close(Math.hypot(...n),1);assert.ok(dot(f,n)>1e-12,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const composants=verifierVolume(p);
    if(p.nom.endsWith('tube-inox'))assert.equal(composants,1);
    if(p.nom.endsWith('platines')||p.nom.endsWith('cordons-tig'))assert.equal(composants,2);
    if(p.nom.endsWith('boulons'))assert.equal(composants,niveau?4:8);
  }
  assert.ok(compte<=(niveau?280:2200));assert.equal(compte,niveau?276:2156);assert.ok(lisses>0);
  close(min[1],0);close(max[1],.62);close(max[1]-.32,.30);close(max[2]-min[2],.574);
  assert.ok(min[0]>=-.041-1e-8&&max[0]<=.041+1e-8);
  const tube=pieces.find(p=>p.nom.endsWith('tube-inox'));
  const xs=tube.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]));close(Math.max(...xs)-Math.min(...xs),.025);
  return compte;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.287);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine}), h=hash(a.creer(o));
    a.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('replis et tableaux indépendants',()=>{
  const {creer}=charger(), def=hash(creer());
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),def);assert.equal(hash(creer()),def);
});
