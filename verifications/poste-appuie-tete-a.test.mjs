import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='appuie-tete-a';
const source=readFileSync(new URL('../src/poste/appuie-tete-a.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,-17,0xffffffff,'cockpit',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){
    ctx.options=options;
    try{return vm.runInContext("BITUME.poste['appuie-tete-a'].creer(options)",ctx,{timeout:2000});}
    finally{delete ctx.options;}
  }};
}
function volumes(piece){
  const edges=new Map(), vertices=new Map(), parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0);}
  const composantes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});
    const c=composantes.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of composantes.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return composantes.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set([1.125,7,7.375,28,29.125]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-appuie-tete-a-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(mats.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)v.forEach((a,j)=>{min[j]=Math.min(min[j],a);max[j]=Math.max(max[j],a);});
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8);
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('deux-fixations'))assert.equal(n,2);
  }
  assert.ok(lisses>0);assert.ok(noms.has('poste-appuie-tete-a-cuir-matelasse'));
  assert.ok(noms.has('poste-appuie-tete-a-coque-rigide'));assert.ok(noms.has('poste-appuie-tete-a-deux-fixations'));
  if(niveau===0)assert.ok(noms.has('poste-appuie-tete-a-coutures'));
  assert.equal(total,niveau===0?2240:296);assert.ok(total<=(niveau===0?2400:350));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.31&&max[1]<.32);
  assert.ok(max[2]-min[2]>.30&&max[2]-min[2]<.32);
  assert.ok(max[0]-min[0]>.12&&max[0]-min[0]<.14);
  return total;
}
test('module autonome, registre et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(p.rayon>=.16&&p.pas>=2*p.rayon);assert.equal(p.recul.length,2);
  assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et patine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
  }
});
test('repli des options invalides, indépendance des créations',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,'1',2,-1])assert.equal(hash(creer({niveau})),h);
  const p=creer();p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(creer()),h);
});
