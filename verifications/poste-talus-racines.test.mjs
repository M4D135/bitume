import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='talus-racines';
const source=readFileSync(new URL('../src/poste/talus-racines.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,97,20261214,-17,0xffffffff,'talus','été',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['talus-racines'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(tri){
  const aretes=new Map(),parents=tri.map((_,i)=>i),ids=new Map();
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),s=x<y?1:-1;let v=aretes.get(k);if(!v){v=[i,0,0];aretes.set(k,v);}else parents[racine(i)]=racine(v[0]);v[1]++;v[2]+=s;}});
  for(const [k,v] of aretes){assert.equal(v[1],2,'arête fermée '+k);assert.equal(v[2],0,'arête orientée '+k);}
  const vol=new Map();tri.forEach((t,i)=>{const k=racine(i);if(!vol.has(k))vol.set(k,[t[0],0]);const v=vol.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,v[0]));v[1]+=dot(a,cross(b,c))/6;});
  for(const [,v] of vol)assert.ok(v[1]>0,'volume orienté '+v[1]);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),mats=new Set(),mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-talus-racines-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([7,23,26,27].includes(p.mat));mats.add(p.mat);assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){mins[i]=Math.min(mins[i],v[i]);maxs[i]=Math.max(maxs[i],v[i]);}
    }
  }
  volumes(pieces.flatMap(p=>p.tri));
  assert.equal(mats.size,4);assert.ok(lisses>0);assert.ok(n<=(niveau?600:5600));assert.equal(mins[0],-3);assert.equal(maxs[0],3);assert.equal(mins[1],0);assert.ok(maxs[1]>=1.55&&maxs[1]<=1.605);assert.ok(mins[2]>=-.24&&maxs[2]<=1.24);return n;
}
const section=(p,x)=>[...new Set(p.flatMap(q=>q.tri.flatMap(t=>t.slice(0,3).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))))].sort();
test('module autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|importScripts)\b/);assert.equal(placement.raccord,6);assert.equal(placement.pas,6);assert.ok(placement.recul[0]>=0&&placement.recul[0]<=placement.recul[1]);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.ok(placement.rayon>=3);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:.6}),niveau);});
test('raccord indépendant du LOD et de la graine',()=>{const {creer}=charger(),ref=section(creer(),3);assert.ok(ref.length>=11);for(const niveau of [0,1])for(const graine of graines){const p=creer({graine,niveau});assert.deepEqual(section(p,-3),ref);assert.deepEqual(section(p,3),ref);}});
test('saisons et déterminisme inter-VM, options immuables',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const saison of saisons){const o=Object.freeze({graine:'talus',niveau,saison});const p=a.creer(o),h=hash(p);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hs.add(h);}assert.equal(hs.size,4);assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));}assert.equal(hash(a.creer({saison:'inconnue'})),hash(a.creer({saison:'automne'})));assert.equal(hash(a.creer({graine:NaN,vent:Infinity})),hash(a.creer()));});
