import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-effrite-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,665,20261214,-17,0x7fffffff,0xffffffff,'lisière','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
function volumes(p){const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i];return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),d=u<v?1:-1;const l=edges.get(k)||[];if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,d]);edges.set(k,l);}});
  for(const l of edges.values()){assert.equal(l.length,2,p.nom+' arête fermée');assert.equal(l[0][1]+l[1][1],0,p.nom+' sens');}
  const vs=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const q of vs.values())assert.ok(q.v>0,p.nom+' volume positif');}
function verifier(P,niveau){assert.ok(P.length>0&&P.length<=14);let total=0,lisse=false;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of P){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([7,23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));const a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/a>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisse=true;
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}}
    volumes(p);}
  assert.equal(total,niveau===0?1180:174);assert.ok(total<=(niveau===0?1200:175));assert.ok(lisse);assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>.038&&max[1]<.14);assert.equal(min[2],-.24);assert.equal(max[2],.72);for(const s of ['enrobe','terre','terre-herbeuse','eclats-sombres','granulats','graviers','herbe-ombre','herbe-seche'])assert.ok(noms.has('poste-'+nom+'-'+s));}
function raccord(P,x){return P.filter(p=>['enrobe','terre','terre-herbeuse'].some(s=>p.nom==='poste-'+nom+'-'+s)).map(p=>{const v=new Set();for(const t of p.tri)for(const a of t.slice(0,3))if(a[0]===x)v.add(JSON.stringify(a.slice(1)));return [...v].sort();});}
test('module autonome, placement et taille',()=>{const p=charger();assert.equal(p.placement.pas,4);assert.equal(p.placement.raccord,4);assert.equal(p.placement.souplesse,0);assert.ok(p.placement.rayon>=Math.hypot(2,.72));assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\b(?:document|window|require|import)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, saisons et demi-budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.7}),niveau);});
test('raccord exact entre graines et niveaux',()=>{const p=charger(),r=hash(raccord(p.creer({graine:0}),-2));for(const niveau of [0,1])for(const graine of graines){const a=p.creer({graine,niveau});assert.equal(hash(raccord(a,-2)),r);assert.equal(hash(raccord(a,2)),r);}});
test('déterminisme, valeurs par défaut, diversité et saisons',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:665,niveau,saison:'automne'});const h=hash(a.creer(opts));a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.equal(hash(a.creer({graine:665,niveau})),h);assert.equal(hash(a.creer({graine:NaN,niveau})),h);assert.equal(new Set(saisons.map(saison=>hash(a.creer({graine:665,niveau,saison})))).size,4);assert.equal(new Set([0,1,2,3].map(graine=>hash(a.creer({graine,niveau})))).size,4);const t=a.creer(opts);t[0].tri[0][0][0]=42;t[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),h);}});
