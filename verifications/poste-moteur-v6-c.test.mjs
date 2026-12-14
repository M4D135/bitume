import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='moteur-v6-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["moteur-v6-c"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);}});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' sens');}
  const composants=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!composants.has(r))composants.set(r,{p:t[0],v:0});const c=composants.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.p));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return composants.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set();let nb=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of ps){assert.match(p.nom,/^poste-moteur-v6-c-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let k=0;k<6;k++){assert.equal(t[k].length,3);assert.ok(t[k].every(Number.isFinite));if(k<3){for(let a=0;a<3;a++){min[a]=Math.min(min[a],t[k][a]);max[a]=Math.max(max[a],t[k][a]);}}else assert.ok(Math.abs(Math.hypot(...t[k])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-admission'))assert.equal(n,6,'six trompettes creuses');if(p.nom.endsWith('-turbos'))assert.ok(n>=2,'deux turbos');
  }
  for(const k of ['carter','culasses','couvercles','admission','collecteurs','turbos','durites','faisceau'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisses>0);assert.ok(nb<=(niveau===0?9000:1400));assert.ok(Math.abs(max[0]-min[0]-.75)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.43&&max[1]<.53);assert.ok(max[2]-min[2]>.55&&max[2]-min[2]<.75);return nb;
}
test('enveloppe autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=Math.hypot(.375,.34)-.04);assert.ok(placement.pas>2*placement.rayon);assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'bitume',NaN])verifier(creer({graine,niveau}),niveau);});
test('déterminisme, LOD, saisons et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:46,niveau});const ref=hash(a.creer(o));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),ref,'mécanique insensible au vent et aux saisons');assert.notEqual(hash(a.creer({graine:47,niveau})),ref);assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);}assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));});
