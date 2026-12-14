import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='spectateurs-pluie';
const source=readFileSync(new URL('../src/poste/spectateurs-pluie.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/spectateurs-pluie.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,123,20261214,-17,0xffffffff,'pluie',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};}
// Vérifie chaque composante fermée par arêtes et son volume signé.
function volumes(piece){const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(vertex);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],key=Math.min(v,w)+','+Math.max(v,w),sign=v<w?1:-1;
    if(!edges.has(key))edges.set(key,[]);const es=edges.get(key);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sign]);}});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const p=vs.get(k),[a,b,c]=t.slice(0,3).map(q=>sub(q,p.o));p.v+=dot(a,cross(b,c))/6;});
  for(const p of vs.values())assert.ok(p.v>0,piece.nom+' volume extérieur positif');return vs.size;}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);let total=0,lisses=0,skin=0,umbrellas=0,min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
  const noms=new Set(),mats=new Set([1.125,7,7.25,17,18.125,29.125]);
  for(const p of pieces){assert.match(p.nom,/^poste-spectateurs-pluie-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let k=0;k<6;k++){assert.equal(t[k].length,3);assert.ok(t[k].every(Number.isFinite));if(k<3){t[k].forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);});assert.ok(Math.hypot(t[k][0],t[k][2])<=2.65);}
      else assert.ok(Math.abs(Math.hypot(...t[k])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8);
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    const n=volumes(p);if(p.mat===18.125)skin+=n;if(/-(bordeaux|ardoise|sauge)$/.test(p.nom)){assert.equal(n,1);umbrellas++;}}
  assert.equal(umbrellas,3);assert.equal(skin,niveau===0?24:18);assert.ok(lisses>0);
  assert.ok(total<=(niveau===0?14000:1500),'budget '+niveau+': '+total);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>2.1&&max[1]<2.5);assert.ok(max[0]-min[0]>4.4&&max[0]-min[0]<5.2);assert.ok(max[2]-min[2]<2.1);
  return total;}
test('module autonome, placement et source bornée',()=>{const {placement,creer}=charger();assert.equal(placement.raccord,0);assert.ok(placement.recul[0]>=placement.rayon-.1&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>2*placement.rayon);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau,vent:graine===1?1:-1}),niveau);});
test('déterminisme, graines, saisons non végétales et options hors domaine',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'pluie',niveau,vent:.4});const ref=hash(a.creer(opts));a.creer({graine:-17,niveau:1-niveau});assert.equal(hash(a.creer(opts)),ref);assert.equal(hash(b.creer(opts)),ref);
  for(const saison of saisons)assert.equal(hash(a.creer({...opts,saison})),ref);
  assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));}
  assert.notEqual(hash(a.creer({vent:1})),hash(a.creer({vent:-1})));assert.equal(hash(a.creer({vent:NaN})),hash(a.creer()));});
test('LOD réduit, tableaux indépendants',()=>{const {creer}=charger(),n=p=>p.reduce((s,x)=>s+x.tri.length,0);const a=creer({graine:123}),b=creer({graine:123});const ref=hash(b);assert.ok(n(creer({niveau:1}))<n(a)/8);a[0].couleur[0]=5;a[0].tri[0][0][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer({graine:123})),ref);});
