import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tempo-huile';
const source=readFileSync(new URL('../src/poste/tempo-huile.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tempo-huile.js'});
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,0xffffffff,20261214,'huile',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,document:undefined,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const components=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!components.has(k))components.set(k,{origin:t[0],v:0});const c=components.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.origin));c.v+=dot(a,cross(b,d))/6;});
  for(const c of components.values())assert.ok(c.v>0,p.nom+' volume extérieur');
}
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
function verifier(p,niveau){
  assert.ok(p.length>0&&p.length<=14);assert.equal(new Set(p.map(v=>v.nom)).size,p.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const v of p){
    assert.match(v.nom,/^poste-tempo-huile-/);assert.equal(v.groupe,nom);assert.ok(matieres.has(v.mat));
    assert.equal(v.couleur.length,3);assert.ok(v.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(v.tri.length);
    for(const t of v.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){
      assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
      if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
      else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);
    }const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,v.nom+' aire');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,v.nom+' normale sortante');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }volumes(v);
  }
  assert.ok(lisses>0);assert.ok(count(p)<=(niveau?500:4500));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.06)<1e-9);
  assert.ok(Math.abs(min[2]+.03)<1e-9&&Math.abs(max[2]-.03)<1e-9);
  assert.ok(min[0]>=-.018-1e-9&&max[0]<=.005+1e-9);
  for(const k of ['cadre','fond','vert','rouge','traits','aiguille','pivot'])assert.ok(p.some(v=>v.nom.endsWith('-'+k)));
}
function valeur(p){const a=p.find(v=>v.nom.endsWith('-aiguille'));const v=a.tri.flatMap(t=>t.slice(0,3)).reduce((a,b)=>Math.hypot(b[1]-.03,b[2])>Math.hypot(a[1]-.03,a[2])?b:a);return (Math.atan2(v[2],v[1]-.03)*180/Math.PI+135)/27;}
function secteur(p,k,lo,hi){const a=p.find(v=>v.nom.endsWith('-'+k));const v=a.tri.flatMap(t=>t.slice(0,3)).map(v=>(Math.atan2(v[2],v[1]-.03)*180/Math.PI+135)/27);assert.ok(Math.abs(Math.min(...v)-lo)<1e-8);assert.ok(Math.abs(Math.max(...v)-hi)<1e-8);}
test('module autonome, placement et taille',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.deepEqual(Array.from(p.placement.recul),[0,0]);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.pas>=.06&&p.placement.rayon>=.03);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, budget, normales et zones LOD '+niveau,()=>{const p=charger();for(const graine of graines){const a=p.creer({graine,niveau});verifier(a,niveau);secteur(a,'vert',3,5);secteur(a,'rouge',7,10);}});
test('pression bornée et position exacte à la largeur de la pointe près',()=>{const p=charger();for(const niveau of [0,1])for(const v of [-10,0,3,5,7,10,20]){const a=p.creer({niveau,pression:v});verifier(a,niveau);assert.ok(Math.abs(valeur(a)-Math.max(0,Math.min(10,v)))<.03);}});
test('déterminisme, saisons neutres, repli et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,pression:NaN})),hash(a.creer()));assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));assert.ok(count(a.creer({niveau:1}))<count(a.creer()));});
