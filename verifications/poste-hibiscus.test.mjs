import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/hibiscus.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,53,-17,0xffffffff,20261214,'hibiscus',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['hibiscus','temoin']);
  return c.BITUME.poste.hibiscus;
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of comps.values())assert.ok(v>0,piece.nom+' volume extérieur');
}
function verifier(p,n,s,r){
  assert.ok(p.length>0&&p.length<=14);let total=0,ymin=Infinity,ymax=-Infinity,rmax=0,smooth=0;const noms=new Set();
  for(const part of p){assert.match(part.nom,/^poste-hibiscus-/);assert.ok(!noms.has(part.nom));noms.add(part.nom);assert.equal(part.groupe,'hibiscus');assert.ok([26,27,18.125].includes(part.mat));assert.equal(part.couleur.length,3);assert.ok(part.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(part.tri.length);total+=part.tri.length;
    for(const t of part.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,f)/a>0);}if(dot(t[3],t[4])<.99999)smooth++;
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}}
    volumes(part);
  }
  assert.ok(total<=(n===0?3800:400));assert.ok(smooth>0);assert.ok(Math.abs(ymin)<1e-8);assert.ok(Math.abs(ymax-2.2)<1e-8);assert.ok(rmax<=r);
  assert.equal(noms.has('poste-hibiscus-feuille0'),s!=='hiver');assert.equal(noms.has('poste-hibiscus-rouge0'),s!=='hiver');assert.equal(noms.has('poste-hibiscus-pistil'),s!=='hiver');assert.equal(noms.has('poste-hibiscus-capsule'),s==='automne'||s==='hiver');return total;
}
test('hibiscus : registre, autonomie, taille et placement',()=>{const h=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(h.placement.recul[0]>=0&&h.placement.recul[1]>=h.placement.recul[0]);assert.ok(h.placement.pas>0&&h.placement.rayon>0&&h.placement.souplesse>=0&&h.placement.souplesse<=1);assert.equal(h.placement.raccord,0);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|importScripts)\b/);});
for(const n of [0,1])test('hibiscus : volumes, normales, cotes, saisons, budget LOD '+n,()=>{const h=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(h.creer({graine,niveau:n,saison,vent}),n,saison,h.placement.rayon);});
test('hibiscus : graines, saisons, vent et determinisme entre VM',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete',vent:.4});const x=hash(a.creer(o));a.creer({graine:'intercale',niveau:1-niveau});assert.equal(hash(a.creer(o)),x);assert.equal(hash(b.creer(o)),x);}assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);assert.equal(new Set(saisons.map(saison=>hash(a.creer({saison,niveau})))).size,4);assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));}});
test('hibiscus : replis et absence de partage mutable',()=>{const h=charger(),x=hash(h.creer());for(const o of [undefined,null,0,'',{}, {graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity}])assert.equal(hash(h.creer(o)),x);const a=h.creer(),b=h.creer();a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(b),x);assert.equal(hash(h.creer()),x);});
