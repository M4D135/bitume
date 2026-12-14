import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='herbe-haute-seche-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,556,20261214,-17,0x7fffffff,0xffffffff,'lisière','', 'paille'];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
function volumes(piece){
  const points=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      const e=edges.get(k)||[];if(e.length)parent[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);edges.set(k,e);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arêtes opposées');}
  const comp=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=root(i);if(!comp.has(r))comp.set(r,{o:tri[0],v:0});
    const c=comp.get(r),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();
  let tris=0,min=Infinity,max=-Infinity,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-herbe-haute-seche-d-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);tris+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=.82+1e-8,'rayon');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(tris<=(niveau===1?300:2400),'budget '+tris);
  assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(max>=.87&&max<=.901,'hauteur 0,9 m : '+max);
  assert.ok(lisses>0);assert.ok(noms.has('poste-'+nom+'-glumes-claires'));
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-ruptures'));
  return tris;
}
test('module autonome, placement et taille',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===.82&&p.raccord===0);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, saisons, vent et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau);
});
test('déterminisme, diversité et absence de mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const attendu=hash(a.creer(o));empreintes.add(attendu);
      a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
      const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);
    }assert.equal(empreintes.size,graines.length);
  }
});
test('phénologie, valeurs invalides et simplification',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const def=hash(creer({niveau}));assert.equal(hash(creer({niveau,saison:'automne'})),def);
    for(const saison of [null,undefined,'inconnu','__proto__',{}])assert.equal(hash(creer({niveau,saison})),def);
    for(const graine of [null,undefined,NaN,Infinity,{}])assert.equal(hash(creer({niveau,graine})),def);
    for(const vent of [null,undefined,NaN,Infinity,{}])assert.equal(hash(creer({niveau,vent})),def);
    assert.equal(new Set(saisons.map(saison=>hash(creer({niveau,saison})))).size,4);
    assert.notEqual(hash(creer({niveau,vent:-1})),hash(creer({niveau,vent:1})));
  }assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
