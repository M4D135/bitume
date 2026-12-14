import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='camera-bord-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];}
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),s=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const v=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{o:t[0],n:0});const q=v.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.n+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.n>0,p.nom+' volume extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let count=0,smooth=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' triangle dégénéré');for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,p.nom+' normale extérieure');if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))smooth++;}
    volumes(p);}
  assert.ok(smooth>0);assert.ok(count<=(niveau===1?500:3500));assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-1.7)<.005);
  assert.ok(min[0]>=-.8&&max[0]<=.8&&min[2]>=-.8&&max[2]<=.8);
  for(const k of ['capot','lentille','toile','cable','gomme','alu'])assert.ok(noms.has('poste-'+nom+'-'+k));return count;}
test('registre, placement et source autonome',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.7);assert.ok(p.placement.recul[0]<p.placement.recul[1]);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:fetch|require|document|window)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const p=charger();for(const graine of [0,1,46,-17,0xffffffff,'bitume','',NaN,Infinity,null])verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur la caméra et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:46,niveau});const x=a.creer(o),h=hash(x);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:47})),h);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}});
test('défauts et LOD réduit',()=>{const p=charger(),h=hash(p.creer());for(const o of [null,undefined,{},false,0,'x',{graine:NaN},{niveau:'1'}])assert.equal(hash(p.creer(o)),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer({niveau:0}),0));});
