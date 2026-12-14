import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-hetre-b';
const source=readFileSync(new URL('../src/poste/tronc-hetre-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tronc-hetre-b.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,363,20261214,-17,0x7fffffff,0xffffffff,'hêtre','nord','',...Array.from({length:24},(_,i)=>Math.imul(i+1,0x9e3779b1))];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  return {poste,contexte,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["tronc-hetre-b"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau,graine){
  const label=`LOD ${niveau}, graine ${graine}`;assert.ok(pieces.length>0&&pieces.length<=14,label);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],edges=new Map(),vertices=new Map(),triangles=[];
  let total=0,lisses=0,volume=0,mousse=0,diametre=[];
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const p of pieces){
    assert.match(p.nom,/^poste-tronc-hetre-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);total++;const ids=t.slice(0,3).map(id);triangles.push(ids);
      for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),label);if(j>=3){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,label);}else{for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}if(p.mat===27){assert.ok(v[1]<.90&&v[2]<.03,label+' mousse nord');mousse++;}if(p.mat===26&&v[1]>.99&&v[1]<1.60)diametre.push(v);}}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,label+' triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,label+' normale tournée');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);const e=edges.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e);}
    }
  }
  // Les pièces de pigmentation partagent le même maillage : contrôle global des coutures.
  for(const [k,e] of edges){assert.equal(e[0],2,label+' arête fermée '+k);assert.equal(e[1],0,label+' orientation '+k);}
  assert.ok(volume>.7&&volume<1.6,label+' volume positif');assert.ok(lisses>0&&mousse>0);assert.ok(noms.has('poste-'+nom+'-tronc-cicatrice'));
  assert.ok(total<=(niveau===1?400:2500),label+' budget');assert.equal(min[1],0);assert.equal(max[1],5);
  assert.ok(min[0]>=-.57&&max[0]<=.57&&min[2]>=-.57&&max[2]<=.57,label+' emprise');
  for(const axe of [0,2]){const v=diametre.map(p=>p[axe]),d=Math.max(...v)-Math.min(...v);assert.ok(d>.46&&d<.62,label+' diamètre nominal '+d);}
  return total;
}
test('module autonome et placement',()=>{const {poste,contexte,creer}=charger();assert.equal(Object.keys(contexte.BITUME.poste).sort().join(','),'temoin,tronc-hetre-b');assert.ok(poste.placement.recul[0]>0);assert.ok(poste.placement.pas>0&&poste.placement.rayon>=.5);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.souplesse,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|require|Date)\b/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, budget et coutures LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,graine);});
test('déterminisme, diversité, LOD et saisons de la mousse',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=new Set();for(const graine of graines.slice(0,11)){const o=Object.freeze({graine,niveau}),p=a.creer(o),attendu=hash(p);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);h.add(hash(p.map(x=>x.tri)));}assert.equal(h.size,11);const saisons=['printemps','ete','automne','hiver'].map(saison=>a.creer({graine:363,niveau,saison}));assert.equal(new Set(saisons.map(hash)).size,4);assert.equal(new Set(saisons.map(p=>hash(p.map(x=>x.tri)))).size,1);assert.equal(hash(a.creer({graine:363,niveau})),hash(saisons[2]));assert.equal(hash(a.creer({graine:363,niveau,saison:'inconnue'})),hash(saisons[2]));}assert.equal(hash(a.creer({graine:NaN})),hash(a.creer()));assert.equal(hash(a.creer({graine:Infinity})),hash(a.creer()));assert.ok(verifier(a.creer({niveau:1}),1,363)<verifier(a.creer({niveau:0}),0,363));});
test('aucun tableau mutable partagé entre créations',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
