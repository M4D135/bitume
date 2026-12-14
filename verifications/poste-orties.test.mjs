import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/orties.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/orties.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const seasons=['printemps','ete','automne','hiver'];
const seeds=[0,1,68,20261214,-17,0x7fffffff,0xffffffff,'orties',''];
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
function load(){
  const forbidden=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:forbidden});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:forbidden,fetch:forbidden,Image:forbidden,require:forbidden},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste.orties.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const sums=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!sums.has(k))sums.set(k,{origin:t[0],v:0});const s=sums.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,s.origin));s.v+=dot(a,cross(b,c))/6;});
  for(const s of sums.values())assert.ok(s.v>0,'volume orienté vers extérieur');
}
function verify(pieces,level,season){
  assert.ok(pieces.length>0&&pieces.length<=14);const names=new Set();let smooth=0;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-orties-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'orties');assert.ok([7,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[j][k]);hi[k]=Math.max(hi[k],t[j][k]);}}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,'triangle non dégénéré');for(let j=3;j<6;j++)assert.ok(dot(n,t[j])/a>1e-8,'normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-5)smooth++;
    }volumes(p);
  }
  assert.ok(smooth>0);assert.ok(count(pieces)<=(level===0?3200:320));
  assert.ok(lo[0]>=-1-1e-9&&hi[0]<=1+1e-9&&lo[2]>=-.5-1e-9&&hi[2]<=.5+1e-9);
  assert.ok(hi[0]-lo[0]>=1.45&&hi[2]-lo[2]>=.55,'emprise minimale');
  assert.ok(Math.abs(lo[1])<1e-9&&hi[1]>=1.04&&hi[1]<=1.1+1e-9,'sol et hauteur');
  assert.ok(names.has('poste-orties-tiges')&&pieces.some(p=>p.mat===27));
  if(season!=='hiver'&&level===0)assert.ok(count(pieces)>=3000);
}
test('registre autonome, placement et limite de taille',()=>{
  const {ctx,creer}=load();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['orties','temoin']);
  const p=ctx.BITUME.poste.orties.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=1&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\s*\(|\b(?:document|window|fetch|require|importScripts)\b/);
  assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes, saisons : LOD '+niveau,()=>{
  const {creer}=load();for(const saison of seasons)for(const graine of seeds)verify(creer({graine,niveau,saison,vent:graine===1?1:graine===-17?-1:0}),niveau,saison);
});
test('saisons : couleurs et feuillage hivernal raréfié, grappes estivales',()=>{
  const {creer}=load();for(const niveau of [0,1]){
    const p=seasons.map(saison=>creer({graine:68,niveau,saison}));assert.equal(new Set(p.map(v=>hash(v.map(x=>x.couleur)))).size,4);
    assert.ok(count(p[3])<count(p[1])*.5);if(niveau===0){assert.ok(p[1].some(v=>v.nom.endsWith('grappes')));assert.ok(!p[0].some(v=>v.nom.endsWith('grappes')));}
  }
});
test('déterminisme, vent, indépendance entre créations',()=>{
  const a=load(),b=load();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of seeds){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);hashes.add(h);a.creer({graine:2,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);}assert.equal(hashes.size,seeds.length);
  }
});
test('options invalides et graine non finie : repli déterministe',()=>{
  const {creer}=load(),h=hash(creer());for(const o of [null,false,{},'x',{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{saison:'invalide'},{saison:'__proto__'},{vent:NaN},{vent:Infinity}])assert.equal(hash(creer(o)),h);
});
