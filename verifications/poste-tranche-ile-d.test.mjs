import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tranche-ile-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,609,20261214,-17,0x7fffffff,0xffffffff,'ile','tranche',''];
const matieres=new Set([7,23,26,27,1.125,1.25]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[ 'temoin',nom].sort());
  return {placement:contexte.BITUME.poste[nom].placement,creer(o){contexte.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',contexte,{timeout:2000});}finally{delete contexte.o;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),par=p.tri.map((_,i)=>i);
  function root(i){while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;}
  function vertex(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);
    const e=edges.get(k);if(e.length)par[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comp=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=11);const names=new Set(),mats=new Set();let nb=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-tranche-ile-d-[a-z]+$/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok(matieres.has(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){v.forEach((q,k)=>{min[k]=Math.min(min[k],q);max[k]=Math.max(max[k],q);});assert.ok(Math.hypot(v[0],v[2])<=2.74+1e-8);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(face,n)/aire>0,p.nom+' normale sortante');if(dot(t[3],t[4])<.99999)lisses++;}
    volumes(p);
  }
  assert.equal(nb,niveau===0?3484:500);assert.ok(lisses>0);for(const mat of matieres)assert.ok(mats.has(mat));
  assert.equal(min[0],-2.5);assert.equal(max[0],2.5);assert.equal(min[1],0);assert.ok(max[1]>=1.355&&max[1]<1.5);assert.ok(min[2]>=-1.22&&max[2]<=1.22);
}
function coupe(pieces,x){return pieces.filter(p=>p.tri.some(t=>t.slice(0,3).every(v=>v[0]===x))).map(p=>[p.nom,[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort()]).sort((a,b)=>a[0].localeCompare(b[0]));}
test('module autonome, placement et taille',()=>{const {placement,creer}=charger();assert.equal(placement.raccord,5);assert.equal(placement.pas,5);assert.equal(placement.souplesse,0);assert.equal(placement.rayon,2.74);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('raccord : coupes invariantes entre graines, niveaux et extrémités',()=>{const {creer}=charger(),ref=hash(coupe(creer(),-2.5));for(const niveau of [0,1])for(const graine of graines){const p=creer({graine,niveau});assert.equal(hash(coupe(p,-2.5)),ref);assert.equal(hash(coupe(p,2.5)),ref);}});
test('déterminisme, diversité, indépendance des tableaux',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);hashes.push(h);}assert.equal(new Set(hashes).size,graines.length);}});
test('saisons de la mousse, géologie inchangée et options invalides',()=>{const {creer}=charger();for(const niveau of [0,1]){const def=creer({niveau}),h=hash(def),couleurs=[];for(const saison of ['printemps','ete','automne','hiver']){const p=creer({niveau,saison});assert.equal(hash(p.map(q=>q.tri)),hash(def.map(q=>q.tri)));couleurs.push(hash(p.find(q=>q.mat===27).couleur));if(saison==='automne')assert.equal(hash(p),h);}assert.equal(new Set(couleurs).size,4);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine,niveau,saison:'__proto__'})),h);}for(const niveau of [null,-1,2,NaN,'1'])assert.equal(hash(creer({niveau})),hash(creer()));});
