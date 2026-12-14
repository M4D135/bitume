import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='portique-depart-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'ferro',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function volumes(p){
  const ar=new Map(),parents=p.tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const [i,t] of p.tri.entries())for(let j=0;j<3;j++){
    const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),k=a<b?a+'|'+b:b+'|'+a,dir=a<b?1:-1;
    if(!ar.has(k))ar.set(k,[]);const v=ar.get(k);if(v.length)parents[racine(i)]=racine(v[0][0]);v.push([i,dir]);
  }
  for(const v of ar.values()){assert.equal(v.length,2,p.nom+' arête fermée');assert.equal(v[0][1]+v[1][1],0,p.nom+' orientation');}
  const vols=new Map();for(const [i,t] of p.tri.entries()){
    const id=racine(i);if(!vols.has(id))vols.set(id,{o:t[0],v:0});const q=vols.get(id);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of vols.values())assert.ok(v>0,p.nom+' volume positif');return vols.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  for(const p of ps){assert.match(p.nom,/^poste-portique-depart-a-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([1.125,1.25,7,7.25,7.375,17,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
    }const face=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...face)>1e-12);for(const n of t.slice(3))assert.ok(dot(face,n)>0);if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-7))lisses++;}
    const nb=volumes(p);if(p.nom.endsWith('-lentilles'))assert.equal(nb,5,'cinq optiques indépendantes');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?800:5500));assert.equal(total,niveau===1?792:5344);assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[2]-min[2]-14)<1e-9);assert.ok(max[1]>6.3&&max[1]<6.5);assert.ok(max[0]-min[0]<1.3);
  const haut=ps.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3))).filter(v=>Math.abs(v[2])<5.7);assert.ok(haut.every(v=>v[1]>=4.7),'passage central libre');
  for(const k of ['acier','contrevent','boitier','visieres','lentilles','cables'])assert.ok(names.has('poste-'+nom+'-'+k));
}
test('registre, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=7);assert.equal(p.placement.recul.length,2);assert.ok(p.placement.pas>0);});
for(const niveau of [0,1])test('géométrie, budget, cotes et volumes LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur acier et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:83,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}for(const graine of [null,NaN,Infinity,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));assert.equal(hash(a.creer(null)),hash(a.creer()));});
test('patine déterministe et absence de partage mutable',()=>{const p=charger();assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));const a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
