import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='falaise-strates-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'schiste','falaise','',...Array.from({length:32},(_,i)=>i*137+87)];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+': fermeture '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+': sens '+k);}
  const v=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const {s} of v.values())assert.ok(s>0,p.nom+': volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-falaise-strates-a-/);assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>0);
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?3000:450));assert.equal(total,niveau===0?2954:404);
  assert.ok(Math.abs(min[0]+2)<1e-7&&Math.abs(max[0]-2)<1e-7);
  assert.ok(Math.abs(min[1])<1e-7&&Math.abs(max[1]-2)<1e-7);
  assert.ok(min[2]>=-1.6&&max[2]<=1.2);
  assert.ok(noms.has('poste-'+nom+'-eboulis'));assert.ok(noms.has('poste-'+nom+'-ocre'));
}
test('enveloppe, taille, autonomie, placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|Date|require|Image|XMLHttpRequest)\b/);
  assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);
  assert.ok(poste.placement.pas>=4&&poste.placement.rayon>=2&&poste.placement.souplesse===0&&poste.placement.raccord===0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('niveau '+niveau+' : normales, volumes, cotes et budget',()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité, saisons et vent sans effet sur la roche',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines.slice(0,10)){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:graine+1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(hashes.size,10);
  }
});
test('repli des options invalides et tableaux indépendants',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [null,false,0,'',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau})),h);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
