import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='panneau-demontable';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,214,20261214,-17,0xffffffff,'panneau','',NaN,Infinity,null,{}];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const creer=o=>{ctx.options=o;try{return vm.runInContext('BITUME.poste["panneau-demontable"].creer(options)',ctx,{timeout:1000});}finally{delete ctx.options;}};
  return {ctx,creer};}
function volumes(piece){const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(key)||[];
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(key,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vol=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{origin:t[0],v:0});const q=vol.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.origin));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vol.values())assert.ok(q.v>0,piece.nom+' volume positif');return vol.size;}
function bounds(pieces){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}return{min,max};}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length<=14);let total=0,lisse=0;const noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-panneau-demontable-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([17,7.25,7.375,1.25,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/a>0);}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;}
    const count=volumes(p);if(p.nom.endsWith('vis-captives-inox')||p.nom.endsWith('retenues-inox-brosse'))assert.equal(count,8);else assert.equal(count,1);
  }
  assert.ok(total<=(niveau===1?150:1200));assert.equal(total,niveau===1?144:1176);if(!niveau)assert.ok(lisse>0);
  const {min,max}=bounds(pieces);assert.ok(Math.abs(min[0]+.4)<1e-8&&Math.abs(max[0]-.4)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.5)<1e-8);assert.ok(max[2]-min[2]<.06);
  const get=n=>pieces.find(p=>p.nom.endsWith(n));const grip=bounds([get('poignee-encastree')]),panel=bounds([get('tole-satinee')]);assert.ok(grip.max[2]<panel.max[2]-.01);assert.ok(bounds([get('joint-mousse-comprime')]).min[2]<panel.min[2]);
  assert.equal(get('vis-captives-inox').mat,1.25);assert.equal(get('joint-mousse-comprime').mat,7.25);}

test('module autonome et placement',()=>{const {ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);const p=ctx.BITUME.poste[nom].placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.4&&p.souplesse===0&&p.raccord===0);assert.ok(Buffer.byteLength(source)<=14000);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons inertes, options invalides, indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.7})),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));for(const o of [null,false,3,'x'])assert.equal(hash(a.creer(o)),hash(a.creer()));});
