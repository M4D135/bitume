import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-droit-a';
const source=readFileSync(new URL('../src/poste/gant-droit-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-droit-a.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,313,-17,0xffffffff,20261214,'cuir',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["gant-droit-a"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume extérieur');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-gant-droit-a-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      for(let j=0;j<6;j++){
        const v=tr[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else{
          for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
          if(/-(cuir|doigts|pouce|renfort)$/.test(p.nom))assert.ok(Math.hypot(v[0],v[2])>=.0125,'passage de jante Ø26 mm');
        }
      }
      const face=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of tr.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale extérieure');
      if(tr[3].some((v,i)=>Math.abs(v-tr[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-doigts'))assert.equal(n,4,'quatre doigts distincts');
  }
  for(const p of ['cuir','doigts','pouce','renfort','poignet','rouge','couture'])assert.ok(noms.has('poste-'+nom+'-'+p));
  assert.ok(total<=(niveau===1?1100:7000));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.145&&max[1]<.165);
  const dim=max.map((v,i)=>v-min[i]);assert.ok(dim[0]>.08&&dim[0]<.10);assert.ok(dim[2]>.155&&dim[2]<.175);
  assert.ok(max[2]>.12&&min[2]<-.025,'poignet à droite, pouce vers intérieur');
  return total;
}
test('module autonome, placement et limite de 14 Ko',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const {placement,creer}=charger();
  assert.ok(placement.recul.length===2&&placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.rayon>0&&placement.raccord===0&&placement.souplesse===0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer(null)));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons invariantes, graines et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));hs.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);}
    // Les graines entières proches peuvent donner des différences submillimétriques.
    assert.ok(hs.size>3);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
  }
  assert.ok(a.creer({niveau:1}).reduce((s,p)=>s+p.tri.length,0)<a.creer({niveau:0}).reduce((s,p)=>s+p.tri.length,0));
});
test('créations indépendantes et niveau numérique strict',()=>{
  const {creer}=charger();const p=creer(),q=creer(),h=hash(q);p[0].couleur[0]=0;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;
  assert.equal(hash(q),h);assert.equal(hash(creer()),h);for(const niveau of [null,2,-1,'1',NaN])assert.equal(hash(creer({niveau})),h);
});
