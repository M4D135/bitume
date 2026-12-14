import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='entree-air-nouse';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const seeds=[0,1,46,-17,0x7fffffff,0xffffffff,20261214,'capot',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const api=c.BITUME.poste[nom];
  return {api,c,creer:o=>{c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie chaque composante fermée par arêtes et volume signé.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sign=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sign]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const components=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!components.has(k))components.set(k,{origin:t[0],v:0});
    const c=components.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origin));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of components.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
  return components.size;
}
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
function verifier(pieces,niveau){
  assert.equal(pieces.length,3);assert.ok(count(pieces)<=(niveau?200:1600));
  const all=[],names=new Set();let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-entree-air-nouse-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      all.push(...t.slice(0,3));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12);
      for(const q of ns){close(Math.hypot(...q),1);assert.ok(dot(q,n)/area>1e-8,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
    const components=volumes(p);
    if(p.nom.endsWith('grille'))assert.ok(components>=(niveau?6:70));else assert.equal(components,2);
  }
  assert.ok(lisses>0);
  const min=i=>Math.min(...all.map(p=>p[i])),max=i=>Math.max(...all.map(p=>p[i]));
  close(min(1),0);close(max(1),.041);assert.ok(min(0)>=-.065&&max(0)<=.065&&min(2)>=-.285&&max(2)<=.285);
  assert.ok(all.every(([x,,z])=>Math.hypot(x,z)<=.30));
  const lip=pieces.find(p=>p.nom.endsWith('levres'));
  for(const z of [-.15,.15]){
    const pts=lip.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1]-.041)<1e-9&&Math.abs(p[2]-z)<.14);
    close(Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0])),.12);
    close(Math.max(...pts.map(p=>p[2]))-Math.min(...pts.map(p=>p[2])),.25);
    const waist=pts.filter(p=>Math.abs(p[2]-z)<1e-9);
    close(Math.max(...waist.map(p=>p[0]))-Math.min(...waist.map(p=>p[0])),.042);
  }
}
test('registre autonome, placement et source bornée',()=>{
  const {api,c}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(typeof api.creer,'function');assert.equal(api.placement.souplesse,0);assert.equal(api.placement.raccord,0);
  close(api.placement.rayon,.30);assert.ok(api.placement.pas>=.60);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of seeds)verifier(creer({graine,niveau}),niveau);
});
test('les 1009 phases restent sous les budgets',()=>{
  const {creer}=charger();let max=0;
  for(let graine=0;graine<1009;graine++){const n=count(creer({graine,niveau:0}));assert.ok(n<=1600&&n>=1400);max=Math.max(max,n);}
  assert.equal(max,1456);assert.equal(count(creer({niveau:1})),192);
});
test('déterminisme, saisons sans effet, repli NaN et appels intercalés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of seeds){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
  }
  const def=hash(a.creer());for(const o of [null,undefined,false,{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),def);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('deux créations ne partagent pas de tableaux mutables',()=>{
  const {creer}=charger(),a=creer(),b=creer(),ref=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);
});
