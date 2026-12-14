import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/wagonnets.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/wagonnets.js'});
const graines=[0,1,151,20261214,-17,0x7fffffff,0xffffffff,'mine','scories',''];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {poste:contexte.BITUME.poste.wagonnets,contexte,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste.wagonnets.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};}
function volumes(p){const e=new Map(),parents=p.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!e.has(k))e.set(k,[]);const l=e.get(k);if(l.length)parents[root(i)]=root(l[0][0]);l.push([i,u<v?1:-1]);}});
  for(const l of e.values()){assert.equal(l.length,2,p.nom+' arête fermée');assert.equal(l[0][1]+l[1][1],0,p.nom+' arête orientée');}
  const m=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!m.has(k))m.set(k,{o:t[0],v:0});const q=m.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of m.values())assert.ok(q.v>0,p.nom+' volume extérieur');return m.size;}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-wagonnets-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'wagonnets');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],t[i][j]);hi[j]=Math.max(hi[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');if(Math.hypot(...sub(na,nb))>1e-5)lisses++;}
    const n=volumes(p);if(p.nom.endsWith('-caisse'))assert.equal(n,3);if(p.nom.endsWith('-roues'))assert.equal(n,12);if(p.nom.endsWith('-rail-tete'))assert.equal(n,2);}
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?6400:700));assert.equal(lo[0],-5.5);assert.equal(hi[0],5.5);assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>=1.70&&hi[1]<2);assert.ok(lo[2]>=-.85&&hi[2]<=3.25);
  for(const n of ['charbon','scories','minerai-sombre','caisse','rail-tete','traverses','roues'])assert.ok(noms.has('poste-wagonnets-'+n));
  const roues=pieces.find(p=>p.nom.endsWith('-roues')),rail=pieces.find(p=>p.nom.endsWith('-rail-tete'));
  const minR=Math.min(...roues.tri.flatMap(t=>t.slice(0,3).filter(v=>Math.abs(Math.abs(v[2])-.48)<.047).map(v=>v[1]))),maxRail=Math.max(...rail.tri.flatMap(t=>t.slice(0,3).map(v=>v[1])));
  assert.ok(Math.abs(minR-maxRail)<1e-8,'contact de la bande de roulement et du rail');return total;}

test('module autonome, taille et placement',()=>{const {poste,contexte}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','wagonnets']);assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>=2*p.rayon&&p.souplesse===0&&p.raccord===0);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, volumes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, graines, saisons et vent (objet inerte)',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=empreinte(a.creer(o));hashes.add(h);a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);}assert.equal(hashes.size,graines.length);}});
test('replis hors domaine, NaN et indépendance',()=>{const {creer}=charger(),h=empreinte(creer());for(const o of [null,undefined,false,0,'mine',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:NaN},{niveau:'1'}])assert.equal(empreinte(creer(o)),h);const a=creer(),b=creer();a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(empreinte(b),h);assert.equal(empreinte(creer()),h);assert.ok(verifier(creer({niveau:1}),1)<verifier(creer(),0));});
