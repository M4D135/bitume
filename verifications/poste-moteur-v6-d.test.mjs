import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='moteur-v6-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mats=new Set([1.125,1.25,7,7.25,7.375,17,18.125]);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());return ctx.BITUME.poste[nom];}
function verifier(ps,niveau){let nb=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();assert.ok(ps.length>0&&ps.length<=14);
  for(const p of ps){assert.match(p.nom,/^poste-moteur-v6-d-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);nb+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    p.tri.forEach((t,index)=>{assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : triangle dégénéré');for(let i=3;i<6;i++)assert.ok(dot(f,t[i])/a>0,p.nom+' : normale inversée');if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
      const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;const list=edges.get(k)||[];if(list.length)parent[root(index)]=root(list[0][0]);list.push([index,sens]);edges.set(k,list);}});
    for(const list of edges.values()){assert.equal(list.length,2,p.nom+' : arête ouverte');assert.equal(list[0][1]+list[1][1],0,p.nom+' : orientation');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const {v} of volumes.values())assert.ok(v>0,p.nom+' : volume négatif');
  }
  assert.ok(lisses>0);assert.ok(nb<=(niveau===1?1400:9000),'budget '+nb);assert.ok(Math.abs(max[0]-min[0]-.75)<1e-8);assert.ok(min[1]>=0&&min[1]<1e-8);assert.ok(max[1]>.45&&max[1]<.65);assert.ok(max[2]-min[2]>.5&&max[2]-min[2]<.8);return nb;
}
test('module autonome, placement et limite de fichier',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);assert.ok(p.placement.pas>0&&p.placement.rayon>0);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(Buffer.byteLength(source)<=14000);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of [0,46,-17,0xffffffff,'v6','',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons neutres, repli et indépendance',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:46,niveau});const a=p.creer(opts),h=hash(a);assert.notEqual(h,hash(p.creer({graine:47,niveau})));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...opts,saison,vent:.9})),h);assert.equal(hash(q.creer(opts)),h);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(p.creer(opts)),h);}assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,niveau:'1'})));assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));});
