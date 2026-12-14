import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='about-glissiere-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,476,20261214,-17,0xffffffff,'about','acier',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const vs=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:tr[0],v:0});const q=vs.get(k),[a,b,c]=tr.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>1e-12,piece.nom+' volume sortant '+v);
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([1.125,17,7.375,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tr,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' aire');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/area>1e-8,p.nom+' normale sortante');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])v.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});
    }volumes(p);
  }
  assert.ok(total<=(niveau===0?2500:400));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.95&&max[1]<1.02);
  assert.ok(max[2]-min[2]>.25&&max[2]-min[2]<.45);
  const acier=pieces.find(p=>p.nom.endsWith('-acier')).tri.flatMap(t=>t.slice(0,3));
  assert.ok(acier.some(v=>v[0]>1.9&&v[1]<.002),'about haut au sol');
  assert.ok(acier.some(v=>v[0]>.25&&v[0]<.39&&v[1]<.002),'about bas au sol');
  assert.ok(names.has('poste-'+nom+'-reflecteur'));
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  const {placement:p,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=2&&p.raccord===0&&p.souplesse===0);
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\bimport\s/);
});
for(const niveau of [0,1])test('volumes, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons invariables pour acier, niveau de détail et graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
      assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    }assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
  }assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('options invalides et créations indépendantes',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [undefined,null,0,false,'x',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [NaN,Infinity,-Infinity,undefined,null,{}])assert.equal(hash(creer({graine})),h);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
