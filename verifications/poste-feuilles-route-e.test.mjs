import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='feuilles-route-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'érable','',...Array.from({length:64},(_,i)=>i*7919)];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.equal(Object.keys(c.BITUME.poste).length,2);return c.BITUME.poste[nom];}
function composantes(piece,ferme){const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i)i=parents[i];return i;}
  for(const [i,t] of piece.tri.entries()){const ids=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);});for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);}}
  for(const es of edges.values()){assert.ok(es.length<=2);if(ferme)assert.equal(es.length,2);if(es.length===2)assert.equal(es[0][1]+es[1][1],0);}
  const groupes=new Map();for(const [i,t] of piece.tri.entries()){const id=root(i);if(!groupes.has(id))groupes.set(id,[]);groupes.get(id).push(t);}
  for(const ts of groupes.values()){if(ferme){let vol=0;const origine=ts[0][0];for(const t of ts){const [a,b,c]=t.slice(0,3).map(p=>sub(p,origine));vol+=dot(a,cross(b,c))/6;}assert.ok(vol>0,'volume orienté vers extérieur');}}
  return [...groupes.values()];
}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>0);let total=0,feuilles=0,petioles=0,lisses=0;const noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-feuilles-route-e-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12);for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,f)>0,'normale extérieure');}for(const [x,y,z] of t.slice(0,3)){assert.ok(Math.hypot(x,z)<1.2&&y>=0&&y<.045);}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    for(const ts of composantes(p,!niveau)){if(p.mat===26){petioles++;continue;}feuilles++;const pts=ts.flatMap(t=>t.slice(0,3));let d=0;for(const a of pts)for(const b of pts)d=Math.max(d,Math.hypot(...sub(a,b)));assert.ok(d>=.079&&d<=.14,'diamètre '+d);const ys=pts.map(p=>p[1]);assert.ok(Math.max(...ys)-Math.min(...ys)>.001,'limbe recourbé');}
  }
  assert.equal(feuilles,14);assert.equal(petioles,niveau?0:14);assert.equal(total,niveau?75:448);assert.ok(lisses>0);
}
test('registre isolé, placement, taille et interdictions',()=>{const p=charger();assert.equal(p.placement.raccord,0);assert.ok(p.placement.recul[1]<0&&p.placement.pas>=2*p.placement.rayon);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('saisons et déterminisme entre VM',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines.slice(0,9)){const signatures=new Set();for(const saison of saisons){const o=Object.freeze({graine,niveau,saison});const v=a.creer(o);verifier(v,niveau);signatures.add(hash(v));a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),hash(v));assert.equal(hash(b.creer(o)),hash(v));}assert.equal(signatures.size,4);assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({graine,niveau,saison:'automne'})));}});
test('repli des options invalides et indépendance',()=>{const p=charger(),h=hash(p.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{saison:'toString'},{niveau:'1'}])assert.equal(hash(p.creer(o)),h);const a=p.creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(p.creer()),h);assert.notEqual(hash(p.creer({graine:1})),h);});
