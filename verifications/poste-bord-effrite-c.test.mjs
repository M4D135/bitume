import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-effrite-c';
const source=readFileSync(new URL('../src/poste/bord-effrite-c.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,479,20261214,-17,0x7fffffff,0xffffffff,'bord',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const components=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!components.has(k))components.set(k,{o:t[0],v:0});const c=components.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of components.values())assert.ok(c.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisse=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-bord-effrite-c-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
    }volumes(p);
  }
  assert.equal(total,niveau===0?2394:314);assert.ok(total<=(niveau===0?2400:350));assert.ok(lisse>0);
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>.048&&max[1]<.12);assert.equal(min[2],-.32);assert.equal(max[2],.64);
  assert.ok(pieces.some(p=>p.mat===27));assert.ok(pieces.some(p=>p.mat===23));
}
function coupe(p,x){return [...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify([v[1],v[2]])))].sort();}
test('registre autonome, taille et placement',()=>{const p=charger();assert.equal(p.placement.raccord,4);assert.equal(p.placement.pas,4);assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\bfetch\s*\(|\bdocument\b/);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie, normales, budget, saisons LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.7}),niveau);});
test('raccord exact, toutes graines et les deux LOD',()=>{const p=charger(),ref=p.creer({graine:0});for(const graine of graines)for(const niveau of [0,1]){const a=p.creer({graine,niveau});for(const k of ['enrobe','terre']){const q=a.find(p=>p.nom.endsWith('-'+k)),r=ref.find(p=>p.nom.endsWith('-'+k));assert.deepEqual(coupe(q,-2),coupe(r,2));assert.deepEqual(coupe(q,2),coupe(r,2));}}});
test('déterminisme, diversité, saisons, vent et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:'bord',niveau,saison:'automne',vent:.5}),h=hash(a.creer(o));a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);const ss=saisons.map(saison=>a.creer({niveau,saison}));assert.equal(new Set(ss.map(ps=>hash(ps.filter(p=>p.mat===27)))).size,4);assert.equal(new Set(ss.map(ps=>hash(ps.filter(p=>p.mat!==27)))).size,1);assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));}const h=hash(a.creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);assert.equal(hash(a.creer({saison:'invalide',vent:NaN})),h);const p=a.creer(),q=a.creer();p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);});
