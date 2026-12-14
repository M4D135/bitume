import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='souche-moussue-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,467,20261214,-17,0x7fffffff,0xffffffff,'souche humide','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];return {poste,creer:o=>{ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};}
function volumes(p){const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  p.tri.forEach((t,k)=>{const a=t.slice(0,3).map(id);for(let i=0;i<3;i++){const u=a[i],v=a[(i+1)%3],key=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(key)||[];if(e.length)parents[root(k)]=root(e[0][0]);e.push([k,u<v?1:-1]);edges.set(key,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const composantes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});const c=composantes.get(k);const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composantes.values())assert.ok(c.v>0,p.nom+' volume extérieur');}
function verifier(ps,n,rayon){let count=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lisse=0;
  assert.ok(ps.length>0&&ps.length<=14);assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
  assert.ok(ps.some(p=>p.nom.endsWith('-cerne'))&&ps.some(p=>p.nom.endsWith('-ecorce'))&&ps.some(p=>p.mat===27));
  for(const p of ps){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let k=0;k<6;k++){assert.equal(t[k].length,3);assert.ok(t[k].every(Number.isFinite));
      if(k<3){for(let i=0;i<3;i++){min[i]=Math.min(min[i],t[k][i]);max[i]=Math.max(max[i],t[k][i]);}assert.ok(Math.hypot(t[k][0],t[k][2])<=rayon+1e-8);}
      else assert.ok(Math.abs(Math.hypot(...t[k])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' aire');
      for(const v of t.slice(3))assert.ok(dot(v,face)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
    }volumes(p);}
  assert.ok(lisse>0);assert.ok(count<=(n===0?2200:350));assert.ok(Math.abs(min[1])<1e-8,'sol');
  assert.ok(max[1]>=.57&&max[1]<=.62,'hauteur 0,6 m');
  for(const i of [0,2])assert.ok(max[i]-min[i]>=.45&&max[i]-min[i]<=1.08,'largeur');
  return count;}
test('enveloppe autonome, placement et taille',()=>{const {poste,creer}=charger();const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(hash(creer()),hash(creer({})));});
for(const n of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+n,()=>{const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)assert.equal(verifier(creer({graine,niveau:n,saison}),n,poste.placement.rayon),n===0?2192:334);});
test('déterminisme, diversité, saisons, LOD et absence de mutation',()=>{const A=charger(),B=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines.slice(0,9)){const o=Object.freeze({graine,niveau,saison:'automne'});const a=A.creer(o),h=hash(a);hashes.add(h);A.creer({graine:12,niveau:1-niveau});assert.equal(hash(A.creer(o)),h);assert.equal(hash(B.creer(o)),h);a[0].tri[0][0][0]=999;assert.equal(hash(A.creer(o)),h);}assert.equal(hashes.size,9);
  const variantes=saisons.map(saison=>A.creer({graine:467,niveau,saison}));assert.equal(new Set(variantes.map(hash)).size,4);assert.equal(new Set(variantes.map(ps=>hash(ps.map(p=>p.tri)))).size,1);assert.equal(hash(A.creer({graine:467,niveau})),hash(variantes[2]));}
  assert.notEqual(hash(A.creer({niveau:0})),hash(A.creer({niveau:1})));});
