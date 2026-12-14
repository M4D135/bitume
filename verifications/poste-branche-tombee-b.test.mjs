import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='branche-tombee-b', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('Dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};}
function volumes(piece){const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,s]);}});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{origin:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.origin));q.v+=dot(a,cross(b,c))/6;});for(const q of vs.values())assert.ok(q.v>0,piece.nom+' volume positif');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let nb=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-branche-tombee-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(noms.has('poste-'+nom+'-aubier'));assert.ok(pieces.some(p=>p.mat===27));assert.ok(lisses>0);assert.ok(nb<=(niveau===1?300:1800),String(nb));
  assert.ok(Math.abs(max[0]-min[0]-2.4)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.19&&max[1]<.9);assert.ok(max[2]-min[2]>.5&&max[2]-min[2]<1.9);return nb;}
test('module autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|importScripts)\b/);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.souplesse>=0&&placement.souplesse<=1&&placement.rayon>1.2&&placement.raccord===0);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, cotes, saisons, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.6}),niveau);});
test('déterminisme, variabilité, saison et valeurs invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:'intermédiaire',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(h,hash(a.creer({graine:'autre',niveau})));assert.equal(new Set(saisons.map(saison=>hash(a.creer({graine,niveau,saison})))).size,4);assert.ok(verifier(a.creer({graine,niveau:1}),1)<verifier(a.creer({graine,niveau:0}),0));}const h=hash(a.creer());for(const o of [null,{}, {graine:NaN},{niveau:NaN},{vent:Infinity},{saison:'inconnue'}])assert.equal(hash(a.creer(o)),h);});
test('créations indépendantes et vent borné',()=>{const {creer}=charger(),o={graine:46},a=creer(o),b=creer(o),h=hash(b);a[0].couleur[0]=10;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);assert.equal(hash(creer({vent:9})),hash(creer({vent:1})));assert.notEqual(hash(creer({vent:1})),hash(creer({vent:-1})));});
