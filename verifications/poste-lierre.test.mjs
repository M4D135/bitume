import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/lierre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/lierre.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,56,-17,20261214,0xffffffff,'mur','',NaN];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer:o=>{ctx.o=o;return vm.runInContext('BITUME.poste.lierre.creer(o)',ctx,{timeout:2000});}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const sums=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!sums.has(k))sums.set(k,{o:t[0],v:0});const q=sums.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of sums.values())assert.ok(q.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,smooth=0;
  for(const p of pieces){assert.match(p.nom,/^poste-lierre-/);assert.equal(p.groupe,'lierre');assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([17,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...face);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(v,face)/a>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))smooth++;
    }volumes(p);
  }
  assert.ok(smooth>0);assert.ok(n<= (niveau===1?400:3600));assert.ok(Math.abs(min[0]+1)<1e-8&&Math.abs(max[0]-1)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-1.5)<1e-8);assert.ok(min[2]>=-1e-8&&max[2]<.65);assert.ok(noms.has('poste-lierre-sarments'));assert.ok([...noms].some(x=>x.startsWith('poste-lierre-limbe-')));
  assert.equal(noms.has('poste-lierre-baies-noires'),saison!=='ete');assert.equal(noms.has('poste-lierre-ombelles'),saison==='automne');return n;
}
test('registre, taille et placement',()=>{const {ctx,creer}=charger();assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),'lierre,temoin');assert.ok(Buffer.byteLength(source)<=14000);const p=ctx.BITUME.poste.lierre.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=1);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));});
for(const niveau of [0,1])test('géométrie, cotes, saisons, volumes et budget LOD '+niveau,()=>{const {creer}=charger();for(const saison of saisons)for(const graine of graines)verifier(creer({graine,niveau,saison}),niveau,saison);});
test('déterminisme, indépendance et diversité',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const saison of saisons){const o=Object.freeze({graine:56,niveau,saison});const p=a.creer(o),h=hash(p);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:57})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
  assert.equal(new Set(saisons.map(saison=>hash(a.creer({saison})))).size,4);for(const o of [null,false,{}, {graine:Infinity,saison:'inconnue',niveau:2}])assert.equal(hash(a.creer(o)),hash(a.creer()));});
