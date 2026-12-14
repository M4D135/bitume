import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/nuage-orage.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/nuage-orage.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,505,20261214,-17,0xffffffff,'orage',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  vm.runInContext("Math.random=()=>{throw new Error('Math.random interdit')}",contexte);
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste['nuage-orage'];
  return {poste,creer(options){return poste.creer(options);}};
}
// Vérifier le volume global après réunion des zones de couleur, chacune étant
// une partition de la surface (pas un second volume superposé).
function ferme(tris){
  const sommets=new Map(), aretes=new Map();let volume=0;
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const [a,b,c] of tris){const ids=[a,b,c].map(id);volume+=dot(a,cross(b,c))/6;for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}}
  assert.ok(volume>0,'volume orienté vers extérieur');
  for(const [k,[n,s]] of aretes){assert.equal(n,2,'arête fermée '+k);assert.equal(s,0,'arête orientée '+k);}
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>=3&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-nuage-orage-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'nuage-orage');assert.equal(p.mat,7);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-8,'triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(n,v)/aire>0,'normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
  }
  assert.ok(total<=(niveau===1?1200:9000),'budget '+total);assert.ok(lisses>total/2,'normales lissées');
  assert.ok(Math.abs(max[2]-min[2]-900)<1e-6,'largeur 900 m');assert.equal(min[1],0);assert.ok(max[1]>800&&max[1]<1100);assert.ok(max[0]-min[0]<650);
  assert.ok(noms.has('poste-nuage-orage-base'));assert.ok(noms.has('poste-nuage-orage-tours-enclume'));
  const base=pieces.find(p=>p.nom.endsWith('-base')),tours=pieces.find(p=>p.nom.endsWith('-tours-enclume'));
  assert.ok(base.couleur.every((v,i)=>v<tours.couleur[i]));
  const pluie=pieces.filter(p=>p.nom.includes('-pluie-')).flatMap(p=>p.tri), nuage=pieces.filter(p=>!p.nom.includes('-pluie-')).flatMap(p=>p.tri);
  assert.ok(pluie.length>0);assert.ok(pluie.every(t=>t.slice(0,3).every(v=>v[1]<=309)));assert.ok(nuage.every(t=>t.slice(0,3).every(v=>v[1]>=250)));
  ferme(nuage);ferme(pluie);
  return total;
}
test('module autonome, placement à horizon et taille du fichier',()=>{
  const {poste}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=2000&&p.recul[1]>p.recul[0]);assert.ok(p.pas>900&&p.rayon>=450&&p.raccord===0&&p.souplesse>=0&&p.souplesse<=1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau,vent:graine===0?0:graine===1?1:.55}),niveau);
});
test('graine déterministe, saisons invariantes (non végétal), vent et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:505,niveau,vent:.55}),ref=hash(a.creer(o));assert.equal(ref,hash(b.creer(o)));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(ref,hash(a.creer({...o,saison})));
    assert.notEqual(ref,hash(a.creer({...o,graine:506})));assert.notEqual(hash(a.creer({...o,vent:0})),hash(a.creer({...o,vent:1})));assert.equal(ref,hash(a.creer(o)));
  }
});
test('options invalides et tableaux indépendants',()=>{
  const {creer}=charger(),ref=hash(creer());assert.equal(ref,hash(creer({graine:NaN,niveau:NaN,vent:NaN})));assert.equal(ref,hash(creer(null)));
  const a=creer({niveau:1}),b=creer({niveau:1}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau:1})),h);
});
