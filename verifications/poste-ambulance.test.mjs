import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/ambulance.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ambulance.js'});
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,125,-17,0xffffffff,20261214,'circuit',''];
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste.ambulance,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste.ambulance.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,a<b?1:-1]);}
  }
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens opposés');}
  const comp=new Map();for(const [i,t] of piece.tri.entries()){const k=racine(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;}
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' : volume orienté vers l’extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=10&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-ambulance-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'ambulance');assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : non dégénéré');for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/a>1e-8,p.nom+' : normale extérieure');}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(n<=(niveau===0?10000:1200));assert.ok(lisses>0);
  for(const k of ['ivoire','rouge','pneu','vitre','bleu','phare','feu','chrome'])assert.ok(noms.has('poste-ambulance-'+k));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>2.5&&max[1]<2.65);assert.ok(max[0]-min[0]>5&&max[0]-min[0]<5.3);assert.ok(max[2]-min[2]>1.9&&max[2]-min[2]<2.2);assert.ok(min[0]<-2.5&&max[0]>2.5);
  return n;
}
test('module autonome, registre et placement',()=>{const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['ambulance','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/Math\s*\.\s*random|\b(?:document|window\s*\.|fetch|Date|require|importScripts|XMLHttpRequest)\b/);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau?1184:9020);});
test('déterminisme, graines et repli des entrées invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);}assert.equal(hashes.size,graines.length);const d=hash(a.creer({niveau}));for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),d);}assert.equal(hash(a.creer()),hash(a.creer(null)));assert.equal(hash(a.creer()),hash(a.creer({niveau:'1'})));});
test('saisons et vent : invariance de la carrosserie rigide',()=>{const {creer}=charger();for(const niveau of [0,1]){const h=hash(creer({graine:125,niveau}));for(const saison of saisons)assert.equal(hash(creer({graine:125,niveau,saison,vent:.9})),h);}});
test('aucun tableau mutable partagé entre deux créations',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
