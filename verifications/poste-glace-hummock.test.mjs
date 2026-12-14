import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/glace-hummock.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/glace-hummock.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,147,20261214,-17,0x7fffffff,0xffffffff,'baikal','glace bleue','',...Array.from({length:20},(_,i)=>i+300)];
function charger(){const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['glace-hummock','temoin']);
  return c.BITUME.poste['glace-hummock'];}
function volumes(piece){const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-glace-hummock-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'glace-hummock');assert.ok([1.125,17,7].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const a=t[j];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);for(const a of t.slice(3))assert.ok(dot(a,n)/aire>1e-8);if(Math.hypot(...sub(t[3],t[4]))>1e-6)lisses++;}
    volumes(p);}
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?6400:700),'budget '+total);assert.ok(Math.abs(min[0]+2.5)<1e-8&&Math.abs(max[0]-2.5)<1e-8,'longueur 5 m');assert.ok(Math.abs(min[1])<1e-8,'sol');assert.ok(max[1]>1.35&&max[1]<2.2,'hauteur');assert.ok(min[2]>=-1.8&&max[2]<=1.8,'largeur');assert.ok(noms.has('poste-glace-hummock-neige')&&noms.has('poste-glace-hummock-bleu'));return total;}
test('enveloppe, taille, registre et placement',()=>{const p=charger(),q=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(q.recul[0]>=0&&q.recul[1]>=q.recul[0]&&q.pas>=2*q.rayon);assert.equal(q.souplesse,0);assert.equal(q.raccord,0);assert.ok(q.rayon>=2.5);assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:Math\.random|Date|document|window|fetch|require|Image|import)\b/);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const p=charger(),counts=graines.map(graine=>verifier(p.creer({graine,niveau}),niveau));console.log('LOD',niveau,'min/max',Math.min(...counts),Math.max(...counts));});
test('déterminisme, diversité, indépendance et LOD',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines.slice(0,10)){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);hs.add(h);a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hs.size,10);}assert.ok(a.creer({niveau:1}).reduce((s,p)=>s+p.tri.length,0)<a.creer().reduce((s,p)=>s+p.tri.length,0));});
test('options invalides et saisons : glace permanente sans feuillage',()=>{const p=charger(),h=hash(p.creer());for(const o of [null,false,{},NaN,undefined,{graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:NaN}])assert.equal(hash(p.creer(o)),h);for(const niveau of [0,1])for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({niveau,saison})),hash(p.creer({niveau})));});
