import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/viorne.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/viorne.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,41,20261214,-17,0x7fffffff,0xffffffff,'viorne',''];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin','viorne']);return c.BITUME.poste.viorne;}
function volumes(p){const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;const list=edges.get(k)||[];if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,sens]);edges.set(k,list);}});
  for(const [k,list] of edges){assert.equal(list.length,2,p.nom+' arête fermée '+k);assert.equal(list[0][1]+list[1][1],0,p.nom+' arête orientée '+k);}
  const comp=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const {v} of comp.values())assert.ok(v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau,saison,placement){assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);let total=0,minY=Infinity,maxY=-Infinity,maxR=0,lisses=0;const noms=new Set();for(const p of pieces){assert.match(p.nom,/^poste-viorne-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'viorne');assert.ok([26,27,16].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
  for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t;const f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8);}if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);maxR=Math.max(maxR,Math.hypot(v[0],v[2]));}}volumes(p);}
  assert.ok(total<=(niveau===0?4000:450));assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=2.85&&maxY<=3.15);assert.ok(maxR<=placement.rayon);assert.ok(lisses>0);const has=key=>[...noms].some(n=>n.includes(key));assert.equal(has('feuille'),saison!=='hiver');assert.equal(has('fleur'),saison==='printemps');assert.equal(has('baie'),saison==='automne');return total;}

test('viorne : module autonome, contrat de placement et taille',()=>{const p=charger().placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);});
for(const niveau of [0,1])test('viorne : saisons, normales, volumes, cotes et budget LOD '+niveau,()=>{const p=charger();for(const saison of saisons)for(const graine of graines)verifier(p.creer({graine,niveau,saison,vent:graine===1?1:-.5}),niveau,saison,p.placement);});
test('viorne : déterminisme, repli et absence de partage mutable',()=>{const p=charger(),q=charger();assert.equal(hash(p.creer()),hash(p.creer({saison:'automne'})));for(const graine of [null,NaN,Infinity,{}])assert.equal(hash(p.creer({graine})),hash(p.creer()));for(const niveau of [0,1])for(const saison of saisons){const o=Object.freeze({graine:41,niveau,saison,vent:.4});const a=p.creer(o),b=p.creer(o),h=hash(b);p.creer({graine:92});assert.equal(hash(q.creer(o)),h);assert.equal(hash(p.creer(o)),h);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;assert.equal(hash(b),h);assert.notEqual(hash(p.creer({...o,graine:42})),h);assert.notEqual(hash(p.creer({...o,vent:-.4})),h);}});
test('viorne : palette saisonnière et réduction effective',()=>{const p=charger();for(const graine of graines){for(const saison of saisons){const n=i=>p.creer({graine,saison,niveau:i}).reduce((a,p)=>a+p.tri.length,0);assert.ok(n(1)<n(0));}assert.equal(new Set(saisons.map(saison=>hash(p.creer({graine,saison})))).size,4);}});
