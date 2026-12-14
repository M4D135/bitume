import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='degaagement-sol';
const source=readFileSync(new URL('../src/poste/degaagement-sol.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/degaagement-sol.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,'bitume','',NaN,Infinity,null];
const materiaux=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
      if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);
    }
  });
  for(const es of edges.values()){
    assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' orientation');
  }
  const vol=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const q=vol.get(k);
    const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vol.values())assert.ok(q.v>0,piece.nom+' volume extérieur');
  return vol.size;
}
function verifier(p,n){
  assert.ok(p.length<=14&&p.length>=6);
  assert.equal(new Set(p.map(v=>v.nom)).size,p.length);
  assert.equal(compter(p),n===1?220:1748);
  assert.ok(compter(p)<=(n===1?220:1800));
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lisses=0;
  for(const a of p){
    assert.ok(a.nom.startsWith('poste-'+nom+'-'));assert.equal(a.groupe,nom);
    assert.ok(materiaux.has(a.mat));assert.equal(a.couleur.length,3);
    assert.ok(a.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(a.tri.length);
    for(const t of a.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,a.nom+' triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)/aire>1e-8,a.nom+' normale sortante');}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }
    const nb=volumes(a);
    if(/loquets-(embases|leviers)$/.test(a.nom))assert.equal(nb,4);
    if(a.nom.endsWith('levre-carbone')){
      assert.equal(a.mat,7.125);assert.equal(nb,1);
      const pts=a.tri.flatMap(t=>t.slice(0,3));
      assert.equal(Math.max(...pts.map(v=>v[0]))-Math.min(...pts.map(v=>v[0])),2);
      for(const x of [-1,1])assert.ok(Math.abs(Math.min(...pts.filter(v=>v[0]===x).map(v=>v[1]))-.04)<1e-9);
    }
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min[1]-.04)<1e-9);
  assert.equal(min[0],-1);assert.equal(max[0],1);
  assert.ok(max[1]<=.208&&max[1]>=.16);assert.ok(min[2]>=-.105&&max[2]<=.175);
}
test('registre, placement et source autonome',()=>{
  const p=charger(),pl=p.placement;
  assert.equal(Buffer.byteLength(source)<=14000,true);
  assert.equal(typeof p.creer,'function');assert.equal(pl.souplesse,0);assert.equal(pl.raccord,0);
  assert.ok(pl.pas>=2&&pl.rayon>=1);assert.equal(pl.recul.length,2);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random\b|\bDate\b/);
});
for(const n of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+n,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau:n}),n);
});
test('déterminisme, saisons neutres et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
    a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('options invalides et tableaux indépendants',()=>{
  const p=charger(),h=hash(p.creer());for(const o of [null,false,NaN,'',{}, {graine:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
