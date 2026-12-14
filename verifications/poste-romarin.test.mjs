import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/romarin.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/romarin.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'],graines=[0,1,47,20261214,-17,0xffffffff,'garrigue',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true}),ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste.romarin;
  return {poste,ctx,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.romarin.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};}
function volumes(piece){const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const sums=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!sums.has(r))sums.set(r,{p:t[0],v:0});const q=sums.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.p));q.v+=dot(a,cross(b,c))/6;});for(const q of sums.values())assert.ok(q.v>0,'volume extérieur');}
function verifier(pieces,niveau,rayon){let count=0,ymin=Infinity,ymax=-Infinity,lisses=0;const noms=new Set();assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-romarin-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'romarin');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);}
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8);}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(count<=(niveau===0?3200:350));assert.ok(Math.abs(ymin)<1e-8);assert.ok(ymax>=1.12&&ymax<=1.22);assert.ok(lisses>0);return count;}
test('romarin : module autonome, placement, taille et registre',()=>{const {poste,ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['romarin','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b|\b(?:fetch|document|window|Image|require)\b/);});
for(const niveau of [0,1])test('romarin : normales, volumes, cotes, saisons, budgets niveau '+niveau,()=>{const {creer,poste}=charger();let max=0;for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])max=Math.max(max,verifier(creer({graine,niveau,saison,vent}),niveau,poste.placement.rayon));assert.equal(max,niveau===0?3192:324);});
test('romarin : feuillage persistant, bleu printanier et thym en été',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:47,niveau,saison}));const n=x=>x.filter(m=>m.nom.includes('fleur')).reduce((a,m)=>a+m.tri.length,0);assert.ok(n(p[0])>n(p[1])&&n(p[0])>n(p[2])&&n(p[3])===0);for(const x of p){assert.ok(x.some(m=>m.nom.includes('romarin0')));assert.ok(x.some(m=>m.nom.includes('thym0')));}assert.equal(new Set(p.map(hash)).size,4);}});
test('romarin : déterminisme, graines, vent et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=graines.map(graine=>{const o=Object.freeze({graine,niveau,saison:'printemps',vent:.4});const h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);return h;});assert.equal(new Set(hashes).size,graines.length);assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));}const h=hash(a.creer());for(const o of [null,undefined,false,{}, {graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'}])assert.equal(hash(a.creer(o)),h);});
test('romarin : tableaux indépendants',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=999;a[0].tri[0][0][0]=999;a[0].tri[0][3][0]=999;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
