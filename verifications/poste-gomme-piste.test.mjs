import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gomme-piste.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gomme-piste.js'});
const nom='gomme-piste', graines=[0,1,100,20261214,-17,0x7fffffff,0xffffffff,'marbles','gomme',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;
    try{return vm.runInContext('BITUME.poste["gomme-piste"].creer(options)',ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=[Math.min(u,v),Math.max(u,v)].join(',');
    const e=edges.get(k)||[];if(e.length)parent[root(i)]=root(e[0][0]);
    e.push([i,u<v?1:-1]);edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!vs.has(r))vs.set(r,{o:t[0],v:0});
    const c=vs.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const {v} of vs.values())assert.ok(v>0,'faces extérieures');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,composantes=0;
  for(const p of pieces){assert.match(p.nom,/^poste-gomme-piste-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,7.25);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite),'ni NaN ni infini');
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6,'normale unitaire');
    }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(v,n)/a>0,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    composantes+=volumes(p);
  }
  assert.equal(total,niveau===1?248:2600);assert.ok(total<=(niveau===1?250:2600));
  assert.equal(composantes,niveau===1?22:171);assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+1.5)<1e-8&&Math.abs(max[0]-1.5)<1e-8,'longueur 3 m');
  assert.equal(min[1],0);assert.ok(max[1]>.005&&max[1]<.04,'gomme basse');
  assert.ok(min[2]>=-.45&&max[2]<=.45,'bande étroite');
}
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(placement.pas,3);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);
  assert.ok(placement.recul[0]<=placement.recul[1]&&placement.rayon>=1.5);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\.random|\bDate\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet, graines et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(empreintes.size,graines.length);
    for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),hash(a.creer({niveau})));
    const p=a.creer({niveau}),q=a.creer({niveau}),h=hash(q);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;
    assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);
  }for(const o of [undefined,null,{},false,0,'1',{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
