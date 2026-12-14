import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/batterie.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/batterie.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'paddock',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['batterie','temoin']);
  return {poste:contexte.BITUME.poste.batterie,creer(options){contexte.options=options;return vm.runInContext('BITUME.poste.batterie.creer(options)',contexte,{timeout:2000});}};
}
function verifierVolume(p){
  const aretes=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((t,i)=>{for(let k=0;k<3;k++){
    const a=JSON.stringify(t[k]),b=JSON.stringify(t[(k+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
    if(!aretes.has(cle))aretes.set(cle,[]);
    const v=aretes.get(cle);if(v.length)parents[racine(i)]=racine(v[0].i);v.push({i,s:a<b?1:-1});
  }});
  for(const v of aretes.values()){assert.equal(v.length,2,p.nom+' arête fermée');assert.equal(v[0].s+v[1].s,0,p.nom+' orientation');}
  p.tri.forEach((t,i)=>{const r=racine(i);volumes.set(r,(volumes.get(r)||0)+dot(t[0],cross(t[1],t[2]))/6);});
  for(const v of volumes.values())assert.ok(v>1e-12,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-batterie-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'batterie');assert.ok([7.375,7.25,1.125,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(const t of p.tri){
      n++;assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((c,k)=>{min[k]=Math.min(min[k],c);max[k]=Math.max(max[k],c);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const normale of t.slice(3))assert.ok(dot(face,normale)/aire>1e-8,p.nom+' normale orientée');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
    }
    verifierVolume(p);
  }
  assert.equal(n,niveau===1?80:588);assert.ok(n<=(niveau===1?80:600));if(!niveau)assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-.2)<1e-8);assert.ok(Math.abs(max[2]-min[2]-.15)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.141)<1e-8);
  for(const nom of ['cuve','couvercle','rouge','noir','sangle'])assert.ok(noms.has('poste-batterie-'+nom));
  const p=nom=>pieces.find(v=>v.nom==='poste-batterie-'+nom);
  assert.ok(p('cuve').couleur[2]>p('cuve').couleur[0]*3);assert.ok(p('rouge').couleur[0]>.25);assert.ok(p('noir').couleur.every(v=>v<.04));assert.equal(p('sangle').mat,29.125);
  if(!niveau){assert.ok(noms.has('poste-batterie-velcro'));assert.ok(noms.has('poste-batterie-metal'));}
}
test('batterie : registre autonome, placement et source bornée',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.125);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"])/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('batterie : géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('batterie : déterminisme, saisons sans effet, options extrêmes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
  }
  for(const graine of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [null,NaN,Infinity,'1',2,-1])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
test('batterie : aucune donnée mutable partagée',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),ref=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer({niveau})),ref);}
});
