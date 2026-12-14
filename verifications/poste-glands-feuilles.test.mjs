import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glands-feuilles';
const source=readFileSync(new URL('../src/poste/glands-feuilles.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/glands-feuilles.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,77,20261214,-17,0xffffffff,'chênaie',''];
const saisons=['printemps','ete','automne','hiver'];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["glands-feuilles"].creer(options)',c,{timeout:3000});}finally{delete c.options;}}};
}
// Vérifie chaque arête orientée et le volume signé de chaque composante fermée.
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const comp=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,p.nom+' volume extérieur');
}
function verifier(p,niveau){
  assert.ok(p.length>=6&&p.length<=14);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const q of p){assert.match(q.nom,/^poste-glands-feuilles-/);assert.ok(!noms.has(q.nom));noms.add(q.nom);assert.equal(q.groupe,nom);assert.ok([7,17,26,27].includes(q.mat));
    assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(q.tri.length>0);
    for(const t of q.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,q.nom+' triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)/aire>1e-8,q.nom+' normale extérieure');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }volumes(q);
  }
  assert.ok(lisses>0);assert.ok(compter(p)<=(niveau?400:3800));
  assert.ok(Math.abs(lo[0]+1.5)<1e-9&&Math.abs(hi[0]-1.5)<1e-9);
  assert.ok(Math.abs(lo[2]+.6)<1e-9&&Math.abs(hi[2]-.6)<1e-9);
  assert.ok(Math.abs(lo[1])<1e-9&&hi[1]>.025&&hi[1]<.14);
  for(const k of ['humus','glands','cupules','brindilles'])assert.ok(noms.has('poste-'+nom+'-'+k));
}
function bord(p,x){const v=new Set();for(const t of p.find(q=>q.nom.endsWith('-humus')).tri)for(const a of t.slice(0,3))if(Math.abs(a[0]-x)<1e-9)v.add(JSON.stringify([a[1],a[2]]));return [...v].sort();}
test('registre autonome, taille et placement raccordable',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.raccord,3);assert.equal(poste.placement.pas,3);
  assert.ok(poste.placement.rayon>=Math.hypot(1.5,.6));assert.ok(poste.placement.souplesse>=0&&poste.placement.souplesse<=1);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);
});
test('raccord aux deux extrémités, indépendamment du LOD et de la graine',()=>{
  const {creer}=charger(),ref=bord(creer(),-1.5);for(const niveau of [0,1])for(const graine of graines){const p=creer({graine,niveau});assert.deepEqual(bord(p,-1.5),ref);assert.deepEqual(bord(p,1.5),ref);}
});
test('déterminisme, diversité, saisons, budgets et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);empreintes.add(h);}
    assert.equal(empreintes.size,graines.length);const p=saisons.map(saison=>a.creer({graine:77,niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);assert.ok(compter(p[2])>compter(p[1]));
  }assert.equal(compter(a.creer()),3800);assert.equal(compter(a.creer({niveau:1})),362);
});
test('replis hors domaine et absence de partage mutable',()=>{
  const {creer}=charger(),h=hash(creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const saison of [null,'inconnue','constructor','__proto__'])assert.equal(hash(creer({saison})),h);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
