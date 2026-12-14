import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='camera-bord-c';
const source=readFileSync(new URL('../src/poste/camera-bord-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/camera-bord-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,522,20261214,-17,0xffffffff,'bord-piste','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;return vm.runInContext('BITUME.poste["camera-bord-c"].creer(options)',ctx,{timeout:2000});}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}
  }
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const groupes=new Map();
  for(const [i,t] of piece.tri.entries()){const k=root(i);if(!groupes.has(k))groupes.set(k,{o:t[0],v:0});
    const g=groupes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,g.o));g.v+=dot(a,cross(b,c))/6;}
  for(const g of groupes.values())assert.ok(g.v>0,piece.nom+' : volume extérieur');
  return groupes.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=9);
  const noms=new Set(),mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
  let count=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-camera-bord-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);assert.ok(Math.hypot(v[0],v[2])<.79);}
    }
    const n=volumes(p);if(p.nom.endsWith('-pieds'))assert.ok(n>=3);if(p.nom.endsWith('-capot'))assert.equal(n,1);
  }
  for(const k of ['tubes','metal','pieds','corps','housse','objectif','capot','verre','cable'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(count<=(niveau===0?3500:500));assert.equal(count,niveau===0?3414:344);
  assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-1.7)<1e-8);
  assert.ok(max[0]>.50&&min[0]<-.35);assert.ok(max[2]-min[2]>.75);
  // Ouverture du capot : aucun triangle ne bouche le centre du plan frontal.
  const capot=pieces.find(p=>p.nom.endsWith('-capot'));
  assert.ok(capot.tri.every(t=>!t.slice(0,3).every(v=>v[0]>.50)||t.slice(0,3).every(v=>Math.abs(v[1]-1.49)>.075||Math.abs(v[2])>.085)));
  return count;
}
test('module autonome, placement et taille',()=>{const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import)\b/);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon===.79&&p.souplesse===0&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : équipement inerte ; graines et VM déterministes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const base=Object.freeze({graine:522,niveau});const h=hash(a.creer(base));
  for(const saison of ['printemps','ete','automne','hiver',null])assert.equal(hash(a.creer({...base,saison,vent:1})),h);
  assert.notEqual(hash(a.creer({graine:523,niveau})),h);assert.equal(hash(a.creer(base)),h);assert.equal(hash(b.creer(base)),h);
  for(const graine of [NaN,Infinity,null,{},undefined])assert.equal(hash(a.creer({graine,niveau})),h);
}});
test('aucun partage mutable entre créations',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
