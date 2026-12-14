import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='enrobe-relief-d';
const source=readFileSync(new URL('../src/poste/enrobe-relief-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/enrobe-relief-d.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,570,20261214,-17,0x7fffffff,0xffffffff,'route humide',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['enrobe-relief-d'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
// Vérifie la fermeture de l'enveloppe tous matériaux réunis, et de chaque granulat.
function volumes(tris,granulats){
  const ids=new Map(),edges=new Map(),parents=tris.map((_,i)=>i),points=[];
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,points.length);points.push(p);}return ids.get(k);}
  tris.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,'arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,'orientation arête '+k);}
  const groups=new Map();
  tris.forEach((t,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,{origine:t[0],v:0,p:new Map()});const g=groups.get(r);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,g.origine));g.v+=dot(a,cross(b,c))/6;
    if(granulats)for(const p of t.slice(0,3))g.p.set(JSON.stringify(p),p);
  });
  for(const g of groups.values()){
    assert.ok(g.v>1e-14,'volume extérieur non nul');
    if(granulats){const pts=[...g.p.values()];let d=0;for(const a of pts)for(const b of pts)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));
      assert.ok(d>=.008-1e-9&&d<=.014+1e-9,'granulat 8–14 mm : '+d);}
  }
  return groups.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set(),sol=[],pierres=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-enrobe-relief-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;(p.mat===7?sol:pierres).push(...p.tri);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,'triangle dégénéré');
      for(let j=0;j<3;j++){
        const v=t[j],n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
        for(let a=0;a<3;a++){min[a]=Math.min(min[a],v[a]);max[a]=Math.max(max[a],v[a]);}
        if(p.mat===7&&f[1]>0&&(Math.abs(v[0])>1-1e-10||Math.abs(v[2])>1-1e-10)){
          assert.ok(Math.abs(v[1]-.010)<1e-10);assert.ok(Math.abs(n[1]-1)<1e-10);}
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.equal(min[0],-1);assert.equal(max[0],1);assert.equal(min[2],-1);assert.equal(max[2],1);assert.equal(min[1],0);
  assert.ok(max[1]>.010&&max[1]<.016);assert.ok(lisses>0);
  assert.ok(total<=(niveau===0?5000:700),'budget '+total);
  assert.equal(volumes(sol,false),1);const nb=volumes(pierres,true);assert.ok(niveau===0?nb===864:nb>=86&&nb<=87);
  const fiss=pieces.find(p=>p.nom.endsWith('-fissure'));assert.ok(fiss?.tri.length>8);
  assert.ok(fiss.tri.some(t=>t.slice(0,3).some(v=>v[1]<.0075)),'fissures creusées');
  return total;
}
test('module autonome, taille et placement raccordable',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b/);
  assert.equal(placement.raccord,2);assert.equal(placement.pas,2);assert.equal(placement.souplesse,0);assert.equal(placement.rayon,Math.SQRT2);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, granulométrie, budget et bords LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons minérales, options invalides et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(variantes.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const niveau of [null,undefined,NaN,2,-1,'1'])assert.equal(hash(a.creer({niveau})),h);
  const x=a.creer(),y=a.creer();x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
});
