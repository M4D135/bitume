import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const NOM='charniere-inox';
const source=readFileSync(new URL('../src/poste/charniere-inox.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/charniere-inox.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proches=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} ≠ ${b}`);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,-17,216,0xffffffff,'inox','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,Image:interdit,require:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[NOM,'temoin']);
  const poste=ctx.BITUME.poste[NOM];
  return {poste,creer(options){ctx.options=options;try{return vm.runInContext(`BITUME.poste['${NOM}'].creer(options)`,ctx,{timeout:1000});}finally{delete ctx.options;}}};
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function volumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i)i=parents[i];return i;};
  for(const [i,t] of piece.tri.entries())for(let j=0;j<3;j++){
    const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
    if(!aretes.has(cle))aretes.set(cle,[]);
    const voisines=aretes.get(cle);if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);
    voisines.push([i,a<b?1:-1]);
  }
  for(const v of aretes.values()){assert.equal(v.length,2,piece.nom+' : arête fermée');assert.equal(v[0][1]+v[1][1],0,piece.nom+' : arête orientée');}
  const v=new Map();
  piece.tri.forEach((t,i)=>{const r=racine(i);if(!v.has(r))v.set(r,{origine:t[0],volume:0});const q=v.get(r);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.origine));q.volume+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.volume>0,piece.nom+' : volume extérieur positif');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-charniere-inox-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,NOM);assert.ok([1.125,1.25,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){proches(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.equal(total,niveau===1?40:300);
  const {min,max}=bornes(pieces);proches(min[0],-.03);proches(max[0],.03);proches(min[1],0);
  proches(min[2],-.024);proches(max[2],.024);assert.ok(max[1]>.008&&max[1]<.011);
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(poste.placement.recul),[0,0]);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.pas>0&&poste.placement.rayon>=Math.hypot(.03,.024));
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer(null)));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('axe traversant, quatre fixations et jeu axial de 0,25 mm',()=>{
  const {creer}=charger(),p=creer({graine:216});const find=s=>p.find(v=>v.nom.endsWith('-'+s));
  const axe=find('axe'),b=bornes([axe]);proches(b.min[0],-.03);proches(b.max[0],.03);proches(b.max[2]-b.min[2],.004);
  assert.equal(volumes(find('charnons')),3);assert.equal(volumes(find('boulons')),4);assert.equal(volumes(find('graisse-seche')),2);assert.equal(volumes(find('palettes')),5);
  const x=[...new Set(find('charnons').tri.flatMap(t=>t.slice(0,3).map(v=>v[0])))].sort((a,b)=>a-b);
  assert.equal(x.length,6);proches(x[2]-x[1],.00025);proches(x[4]-x[3],.00025);
  const metal=find('palettes'),grease=find('graisse-seche');assert.equal(metal.mat,1.125);assert.equal(grease.mat,18.125);assert.ok(grease.couleur.every(v=>v>.7));
});
test('déterminisme, variantes et saisons sans effet sur la pièce mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const opt=Object.freeze({graine,niveau});const ref=hash(a.creer(opt));a.creer({graine:317,niveau:1-niveau});assert.equal(hash(a.creer(opt)),ref);assert.equal(hash(b.creer(opt)),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...opt,saison,vent:.9})),ref);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));assert.notEqual(hash(a.creer()),hash(a.creer({niveau:1})));
});
test('créations indépendantes et niveau hors domaine',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
  for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau})),h);
});
