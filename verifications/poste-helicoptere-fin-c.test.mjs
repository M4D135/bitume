import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='helicoptere-fin-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
function volumes(piece){const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(const [i,t] of piece.tri.entries()){const ids=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);});for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;const list=edges.get(k)||[];if(list.length)parent[root(i)]=root(list[0][0]);list.push([i,sens]);edges.set(k,list);}}
  for(const l of edges.values()){assert.equal(l.length,2,piece.nom+' arête fermée');assert.equal(l[0][1]+l[1][1],0,piece.nom+' orientation');}
  const v=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k);q.s+=dot(sub(t[0],q.o),cross(sub(t[1],q.o),sub(t[2],q.o)))/6;}for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume positif');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],corpsMin=[Infinity,Infinity,Infinity],corpsMax=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);if(!p.nom.endsWith('-rotor')&&!p.nom.endsWith('-bouts')){corpsMin[j]=Math.min(corpsMin[j],a[j]);corpsMax[j]=Math.max(corpsMax[j],a[j]);}}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);for(const n of t.slice(3))assert.ok(dot(f,n)/aire>0,p.nom);if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;}
    volumes(p);}
  for(const k of ['rouge','blanc','bulle','treillis','patins','rotor','rotor-queue'])assert.ok(noms.has('poste-'+nom+'-'+k));assert.ok(lisses>0);assert.ok(total<=(niveau===0?7000:1100));assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>2.9&&max[1]<3.2);assert.ok(Math.abs(corpsMax[0]-corpsMin[0]-9)<1e-6);assert.ok(corpsMax[2]-corpsMin[2]>1.7&&corpsMax[2]-corpsMin[2]<2.1);return total;}
test('enveloppe et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const c=p.placement;assert.ok(c.recul[0]>c.rayon&&c.recul[1]>=c.recul[0]&&c.pas>2*c.rayon);assert.equal(c.souplesse,0);assert.equal(c.raccord,0);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of [0,90,521,-17,0xffffffff,'hélico','',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, options invalides et saison invariante pour un aéronef',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:'hélico',niveau}),h=hash(a.creer(o));a.creer({graine:15,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({graine:77,niveau})),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);const x=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}for(const o of [null,undefined,0,false,{}, {graine:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));});
