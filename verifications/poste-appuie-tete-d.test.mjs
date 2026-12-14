import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='appuie-tete-d';
const source=readFileSync(new URL('../src/poste/appuie-tete-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/appuie-tete-d.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,581,-17,0xffffffff,20261214,'cockpit','',null,NaN];
const saisons=['printemps','ete','automne','hiver'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.o=options;return vm.runInContext('BITUME.poste["appuie-tete-d"].creer(o)',ctx,{timeout:2000});}};}
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);}});
  for(const es of edges.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' arête orientée');}
  const components=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!components.has(k))components.set(k,{o:t[0],v:0});const c=components.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of components.values())assert.ok(c.v>0,p.nom+' volume extérieur');
  return components.size;}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=4);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-appuie-tete-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([7,7.375,28,29.125,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/a>0,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}}
    const nb=volumes(p);if(p.nom.endsWith('-tiges'))assert.equal(nb,2,'deux fixations distinctes');}
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?350:2400));assert.equal(total,niveau===1?316:2392);
  for(const suffixe of ['coque','cuir','fil','tiges'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(Math.abs(lo[1])<1e-9);assert.ok(hi[1]>=.23&&hi[1]<=.265);assert.ok(hi[2]-lo[2]>=.30&&hi[2]-lo[2]<=.325);assert.ok(hi[0]-lo[0]>=.11&&hi[0]-lo[0]<=.16);
  return total;}
test('enveloppe autonome, taille et placement',()=>{const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.17&&p.souplesse===0&&p.raccord===0);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, graines, saisons sans effet sur la sellerie',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const variantes=new Set();for(const graine of graines.slice(0,8)){const o=Object.freeze({graine,niveau}),ref=hash(a.creer(o));variantes.add(ref);a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
  assert.equal(variantes.size,8);}});
test('aucun partage mutable et options invalides',()=>{const {creer}=charger();for(const niveau of [0,1]){const o={graine:581,niveau},a=creer(o),b=creer(o),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);}
  for(const o of [null,0,false,'',undefined])assert.equal(hash(creer(o)),hash(creer()));});
