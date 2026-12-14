import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='enrobe-relief-c';
const source=readFileSync(new URL('../src/poste/enrobe-relief-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/enrobe-relief-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,477,-17,0x7fffffff,0xffffffff,20261214,'enrobé','', 'bitume'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,contexte,{timeout:3000});}finally{delete contexte.options;}}};}
// Vérifie chaque composante fermée, le sens de toutes ses arêtes et son volume.
function volumes(piece){const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=v[j],b=v[(j+1)%3],k=[Math.min(a,b),Math.max(a,b)].join(','),s=a<b?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);}}
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!comp.has(k))comp.set(k,{origine:t[0],v:0,p:new Map()});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
    for(const p of t.slice(0,3))c.p.set(JSON.stringify(p),p);}
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume sortant');return [...comp.values()];}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,grains=0,creux=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-enrobe-relief-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,p.nom+' : normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    const comp=volumes(p);
    if(p.nom.endsWith('-dalle')){assert.equal(comp.length,1);for(const v of comp[0].p.values()){
      if(v[1]>0&&v[1]<.011)creux++;if(Math.abs(v[0])===1||Math.abs(v[2])===1)assert.ok(v[1]===0||Math.abs(v[1]-.012)<1e-10,'raccord plat');}}
    if(p.nom.endsWith('-fond-fissures'))assert.equal(comp.length,2,'deux fissures');
    if(p.mat===23){grains+=comp.length;for(const c of comp){const pts=[...c.p.values()];let diam=0;for(const a of pts)for(const b of pts)diam=Math.max(diam,Math.hypot(a[0]-b[0],a[2]-b[2]));
      assert.ok(diam>=.008-1e-9&&diam<=.014+1e-9,'granulat de 8 à 14 mm : '+diam);}}
  }
  assert.ok(total<=(niveau===0?5000:700),'budget '+total);assert.ok(lisses>0&&creux>0);
  assert.equal(grains,niveau===0?390:24);assert.ok(noms.has('poste-'+nom+'-fond-fissures'));
  assert.ok(Math.abs(min[0]+1)<1e-9&&Math.abs(max[0]-1)<1e-9&&Math.abs(min[2]+1)<1e-9&&Math.abs(max[2]-1)<1e-9);
  assert.equal(min[1],0);assert.ok(max[1]>.012&&max[1]<.02);return total;}

test('enrobé : contrat, registre, placement et source autonome',()=>{const {poste,creer}=charger();
  assert.equal(poste.placement.pas,2);assert.equal(poste.placement.raccord,2);assert.equal(poste.placement.souplesse,0);
  assert.ok(poste.placement.rayon>=Math.SQRT2);assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|WebSocket|XMLHttpRequest)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('enrobé : géométrie, cotes, raccords, volumes et budget LOD '+niveau,()=>{
  const {creer}=charger();const mesures=graines.map(graine=>verifier(creer({graine,niveau}),niveau));
  console.log('LOD',niveau,'min/max',Math.min(...mesures),Math.max(...mesures));});
test('enrobé : déterminisme, saisons invariantes, graines et LOD',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.equal(hashes.size,graines.length);}
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.notEqual(hash(a.creer({niveau:1})),hash(a.creer()));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));});
test('enrobé : aucune donnée mutable partagée entre générations',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);
  a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
