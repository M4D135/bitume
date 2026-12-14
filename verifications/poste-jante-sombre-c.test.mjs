import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='jante-sombre-c';
const source=readFileSync(new URL('../src/poste/jante-sombre-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jante-sombre-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,46,-17,0xffffffff,'jante','',20261214];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["jante-sombre-c"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Arêtes fermées, orientations opposées et volume signé positif par composante.
function verifierVolumes(tri){
  const sommets=new Map(),aretes=new Map(),parents=tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);
    if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);}});
  for(const e of aretes.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const volumes=new Map();tri.forEach((t,i)=>{const k=racine(i);volumes.set(k,(volumes.get(k)||0)+dot(t[0],cross(t[1],t[2]))/6);});
  for(const v of volumes.values())assert.ok(v>1e-10,'volume extérieur positif');return volumes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=6);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-jante-sombre-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7.375].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    assert.equal(verifierVolumes(p.tri),p.nom.endsWith('dix-branches')?10:1);
  }
  for(const suffixe of ['barillet','dix-branches','moyeu','ecrou-central','valve','bouchon-valve'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(total<=(niveau===0?5000:800));assert.equal(total,niveau===0?4928:800);assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.36)<1e-8);assert.ok(Math.abs(max[0]-min[0]-.36)<1e-8);
  assert.ok(max[2]-min[2]>=.23&&max[2]-min[2]<=.233);
  const voile=pieces.find(p=>p.nom.endsWith('dix-branches'));assert.ok(Math.max(...voile.tri.flatMap(t=>t.slice(0,3).map(v=>v[2])))<max[2]-.03,'voile en retrait');
  const ecrou=pieces.find(p=>p.nom.endsWith('ecrou-central'));assert.ok(ecrou.couleur[0]>ecrou.couleur[1]&&ecrou.couleur[1]>ecrou.couleur[2]);
}
test('registre isolé, placement, autonomie et taille',()=>{const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.rayon,.18);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.pas>0);assert.equal(poste.placement.recul.length,2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, dix branches, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons et vent sans effet sur une pièce rigide',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);}});
test('graine, repli sur options invalides, indépendance des tableaux',()=>{const {creer}=charger();const ref=hash(creer());for(const o of [undefined,null,{},false,[],{graine:NaN},{niveau:'1'},{graine:Infinity}])assert.equal(hash(creer(o)),ref);assert.notEqual(hash(creer({graine:0})),hash(creer({graine:1})));const a=creer(),b=creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);});
