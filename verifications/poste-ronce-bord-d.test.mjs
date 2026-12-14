import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='ronce-bord-d', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,557,20261214,-17,0x7fffffff,0xffffffff,'ronce','lisière',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const count=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){const interdit=()=>{throw Error('API interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
 const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
 return {c,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};}
// Vérifier fermeture, orientation et volume signé pour chaque composante.
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
 p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),dir=x<y?1:-1;const list=edges.get(k)||[];if(list.length)parent[root(i)]=root(list[0][0]);list.push([i,dir]);edges.set(k,list);}});
 for(const a of edges.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0][1]+a[1][1],0,'arête orientée');}
 const vv=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vv.has(k))vv.set(k,{o:t[0],v:0});const q=vv.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const q of vv.values())assert.ok(q.v>0,'volume orienté vers extérieur');}
function verifier(p,n,s){assert.ok(p.length>0&&p.length<=14);assert.ok(count(p)<=(n?400:2600));const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let smooth=0;
 for(const q of p){assert.match(q.nom,/^poste-ronce-bord-d-/);assert.equal(q.groupe,nom);assert.ok(!noms.has(q.nom));noms.add(q.nom);assert.ok([7,26,27].includes(q.mat));assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(q.tri.length>0);
  for(const t of q.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],t[i][j]);hi[j]=Math.max(hi[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
   const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(f,v)/a>0,'normale extérieure');if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))smooth++;}
  volumes(q);}
 assert.ok(smooth>0);assert.ok(Math.abs(hi[2]-lo[2]-1.4)<1e-8);assert.ok(Math.abs(hi[0]-lo[0]-1.15)<1e-8);assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>.22&&hi[1]<.9);assert.ok(noms.has('poste-'+nom+'-epines'));assert.equal(noms.has('poste-'+nom+'-fruit'),s==='ete'||s==='automne');assert.equal(noms.has('poste-'+nom+'-fleur'),s==='printemps');}
test('enveloppe, placement et autonomie',()=>{const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source)<=14000);const p=c.BITUME.poste[nom].placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.7&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);assert.equal(hash(creer()),hash(creer({})));});
for(const n of [0,1])test('géométrie, saisons, cotes et budget LOD '+n,()=>{const {creer}=charger();for(const g of graines)for(const s of saisons)verifier(creer({graine:g,niveau:n,saison:s,vent:typeof g==='number'?g%2:0}),n,s);});
test('déterminisme, variantes et absence de partage mutable',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=hash(p);a.creer({graine:557,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);}assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);}});
test('saisons, vent et options invalides',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau});assert.equal(hash(a),hash(creer({niveau,saison:'automne',vent:0})));assert.equal(hash(a),hash(creer({niveau,graine:NaN,saison:'inconnue',vent:Infinity})));assert.equal(new Set(saisons.map(saison=>hash(creer({niveau,saison})))).size,4);assert.notEqual(hash(a),hash(creer({niveau,vent:1})));assert.ok(count(creer({niveau,saison:'hiver'}))<count(a));}assert.ok(count(creer({niveau:1}))<count(creer({niveau:0})));});
