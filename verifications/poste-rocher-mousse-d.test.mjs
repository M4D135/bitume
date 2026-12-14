import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rocher-mousse-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,563,20261214,0xffffffff,0x7fffffff,'grès','',...Array.from({length:24},(_,i)=>i*7919+67)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["rocher-mousse-d"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(piece){
  const aretes=new Map(),sommets=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  let lisses=0;
  for(const [index,t] of piece.tri.entries()){
    assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),piece.nom+' : NaN');}
    const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,piece.nom+' : dégénérée '+index);
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,piece.nom+' : normale '+index);}
    if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
    const ids=[a,b,c].map(sommet);
    for(let i=0;i<3;i++){
      const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
      if(voisines.length)parents[racine(index)]=racine(voisines[0][0]);voisines.push([index,sens]);
    }
  }
  for(const voisins of aretes.values()){assert.equal(voisins.length,2,piece.nom+' : arête ouverte');assert.equal(voisins[0][1]+voisins[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume '+v);
  return lisses;
}
function controles(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-rocher-mousse-d-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;lisses+=verifier(p);
    for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  }
  assert.ok(total<=(niveau===1?400:2600),'budget '+total);assert.ok(lisses>0);
  assert.ok(pieces.some(p=>p.mat===27));assert.ok(pieces.some(p=>p.nom.endsWith('fissures')));
  assert.ok(Math.abs(max[0]-min[0]-1.4)<.005);assert.ok(Math.abs(max[2]-min[2]-1.02)<.005);
  assert.ok(min[1]<=-.40&&min[1]>=-.48&&max[1]>=.44&&max[1]<=.51);
  for(const p of pieces.filter(p=>p.mat===27))for(const t of p.tri)assert.ok(t.slice(0,3).every(v=>v[1]>=0),'mousse enterrée');
  return total;
}
test('module autonome et placement',()=>{
  const {poste,creer}=charger(),p=poste.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul[0]>=0&&p.recul[1]>p.recul[0]);assert.ok(p.pas>2*p.rayon&&p.rayon>=.7);assert.equal(p.raccord,0);assert.equal(p.souplesse,0);
  controles(creer(),0);assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({graine:NaN,saison:'inconnue',niveau:'1'})));
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie fermée, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)controles(creer({graine,niveau}),niveau);
});
test('saisons : mousse pérenne, teintes distinctes, roche identique',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const sorties=saisons.map(saison=>creer({graine:563,niveau,saison}));
    assert.equal(new Set(sorties.map(p=>hash(p.filter(x=>x.mat===27).map(x=>x.couleur)))).size,4);
    assert.equal(new Set(sorties.map(p=>hash(p.filter(x=>x.mat===23)))).size,1);
    assert.equal(hash(sorties[2]),hash(creer({graine:563,niveau})));
  }
});
test('déterminisme, diversité, indépendance des tableaux et baisse du coût',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const valeurs=[];for(const graine of [0,1,563,-17,'grès','']){
      const o=Object.freeze({graine,niveau}),x=a.creer(o),h=hash(x);valeurs.push(h);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
    }assert.equal(new Set(valeurs).size,valeurs.length);
  }
  const compte=p=>p.reduce((s,x)=>s+x.tri.length,0);assert.ok(compte(a.creer({niveau:1}))<compte(a.creer({niveau:0})));
});
