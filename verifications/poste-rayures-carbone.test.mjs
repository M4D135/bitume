import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rayures-carbone';
const source=readFileSync(new URL('../src/poste/rayures-carbone.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rayures-carbone.js'});
const graines=[0,1,148,20261214,-17,0x7fffffff,0xffffffff,'carbone','',...Array.from({length:32},(_,i)=>i*7919+71)];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:Object.freeze({now:interdit}),crypto:Object.freeze({getRandomValues:interdit})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["rayures-carbone"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie les volumes fermés par composante, y compris les couronnes creuses.
function volumes(piece){
  const aretes=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const cle=JSON.stringify(p);if(!vertices.has(cle))vertices.set(cle,vertices.size);return vertices.get(cle);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const list=aretes.get(cle);if(list.length)parent[root(i)]=root(list[0][0]);list.push([i,a<b?1:-1]);
    }
  }
  for(const list of aretes.values()){assert.equal(list.length,2,piece.nom+' : arête fermée');assert.equal(list[0][1]+list[1][1],0);}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!comp.has(r))comp.set(r,{origine:t[0],v:0,pts:new Map()});
    const c=comp.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
    for(const p of t.slice(0,3))c.pts.set(JSON.stringify(p),p);
  }
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume orienté vers extérieur');
  return [...comp.values()].map(c=>[...c.pts.values()]);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>0);
  const noms=new Set();let total=0,lisses=0,griffes=0,impacts=0,bruts=0,ymax=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-rayures-carbone-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-14,'triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(n,v)/aire>1e-8,'normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5||Math.abs(v-ns[2][i])>1e-5))lisses++;
      for(const [x,y,z] of [a,b,c]){assert.ok(Math.hypot(x,z)<=.22);assert.ok(y>=0&&y<.00015);ymax=Math.max(ymax,y);}
    }
    const comp=volumes(p);
    if(/-(fin|voile|blanc)$/.test(p.nom))for(const pts of comp){
      let d=0;for(const a of pts)for(const b of pts)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));
      assert.ok(d>=.05-1e-9&&d<=.15+1e-9,'longueur de griffe 5-15 cm');
      assert.ok(pts.some(v=>v[1]===0));griffes++;
    }
    if(p.nom.endsWith('-bord'))impacts+=comp.length;
    if(p.nom.endsWith('-brut')){assert.equal(p.mat,7.125);bruts+=comp.length;}
  }
  assert.equal(total,niveau===1?132:1362);assert.ok(total<=(niveau===1?160:1400));
  assert.equal(griffes,niveau===1?6:15);assert.equal(impacts,3);assert.equal(bruts,3);assert.ok(lisses>0&&ymax>0);
  return total;
}
test('registre autonome, placement et taille du fichier',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.35,souplesse:0,rayon:.22,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|XMLHttpRequest|WebSocket|require|importScripts)\b|\bMath\s*\.\s*random\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité, indépendance entre VM et entre appels',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines.slice(0,9)){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);empreintes.add(h);
      a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(empreintes.size,9);
  }
});
test('saisons et vent neutres sur matériau inerte, entrées invalides sûres',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const h=hash(creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({niveau,saison,vent:.9})),h);
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({niveau,graine})),h);
  }
  const h=hash(creer());for(const o of [null,false,0,'',{}])assert.equal(hash(creer(o)),h);
  for(const niveau of [null,NaN,-1,2,'1'])assert.equal(hash(creer({niveau})),h);
});
