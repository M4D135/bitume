import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='portique-depart-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,document:undefined,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const module=ctx.BITUME.poste[nom];
  return {module,creer(options){ctx.o=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
// Arêtes orientées et volume signé de chaque primitive fermée, même avec plis.
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const groupes=new Map();
  piece.tri.forEach((t,i)=>{
    const k=racine(i);if(!groupes.has(k))groupes.set(k,{o:t[0],v:0});const g=groupes.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,g.o));g.v+=dot(a,cross(b,c))/6;
  });
  for(const g of groupes.values())assert.ok(g.v>1e-12,piece.nom+' volume extérieur positif');
  return groupes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>0);
  let total=0,lisses=0,feux=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('-lentilles')){feux=nb;for(const t of p.tri)for(const v of t.slice(0,3)){assert.ok(v[0]<-.8&&v[1]>4.9&&v[1]<5.4&&Math.abs(v[2])<1.71);}}
  }
  assert.equal(feux,5);assert.ok(lisses>0);
  assert.ok(Math.abs(min[2]+7)<1e-8&&Math.abs(max[2]-7)<1e-8,'largeur 14 m');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>6.4&&max[1]<6.6);
  assert.ok(min[0]>=-1.10&&max[0]<=.70);
  assert.equal(total,niveau===1?396:2660);assert.ok(total<=(niveau===1?400:2750));
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-cablage'));
}
test('module autonome, placement et taille',()=>{
  const {module,creer}=charger();assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);
  assert.ok(module.placement.rayon>=7&&module.placement.pas>14);assert.deepEqual(Array.from(module.placement.recul),[0,0]);
  assert.ok(Buffer.byteLength(source)<=14000);verifier(creer(),0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer({graine:NaN})),hash(creer()));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'ferro',NaN])verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet, options non modifiées et tableaux indépendants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:'acier',niveau}),attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),attendu);
    a.creer({graine:13,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
