import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/cypres.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/cypres.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,85,20261214,-17,0xffffffff,'provence',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500], attendus=[13672,2814,496];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste.cypres.creer(options)',ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
// Vérifier fermeture et orientation par composante, indépendamment des normales.
function verifierVolumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,lod){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,minY=Infinity,maxY=-Infinity,radius=0,lisses=0;
  const noms=new Set();assert.ok(pieces.some(p=>p.nom.includes('tronc')&&p.mat===26));assert.ok(pieces.some(p=>p.mat===27));
  for(const p of pieces){assert.match(p.nom,/^poste-cypres-/);assert.equal(p.groupe,'cypres');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);radius=Math.max(radius,Math.hypot(v[0],v[2]));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.equal(total,attendus[lod]);assert.ok(total<=budgets[lod]);assert.ok(lisses>0);
  assert.ok(Math.abs(minY)<1e-8,'sol');assert.ok(Math.abs(maxY-12)<1e-8,'hauteur');assert.ok(radius>.7&&radius<=1.55,'encombrement : '+radius);
  return total;
}
test('cyprès : registre, autonomie, taille et placement',()=>{
  const {ctx,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['cypres','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=ctx.BITUME.poste.cypres.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|importScripts)\b/);verifier(creer(),0);
});
for(const lod of [0,1,2])test('cyprès : géométrie, budget, saisons, vent et cotes LOD '+lod,()=>{
  const {creer}=charger();for(let i=0;i<graines.length;i++)verifier(creer({graine:graines[i],niveau:lod,saison:saisons[i%4],vent:i%2?1:-1}),lod);
  for(const saison of saisons)verifier(creer({graine:85,niveau:lod,saison}),lod);
});
test('cyprès : saisons persistantes, galbules et pollen, défaut automne',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){
    const p=saisons.map(saison=>creer({graine:85,niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);
    assert.ok(p.every(ps=>ps.some(x=>x.mat===27)));assert.equal(hash(p[2]),hash(creer({graine:85,niveau})));assert.equal(hash(p[2]),hash(creer({graine:85,niveau,saison:'inconnue'})));
    if(niveau<2){assert.ok(p[0].some(x=>x.nom.endsWith('pollen')));assert.ok(p[1].some(x=>x.nom.endsWith('galbules')));}
  }
});
test('cyprès : déterminisme, variété, options invalides et vent',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const opts=Object.freeze({graine:'provence',niveau,saison:'hiver',vent:.5}),h=hash(a.creer(opts));a.creer({graine:17,niveau:0});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
    assert.equal(hash(a.creer({niveau,vent:NaN,graine:Infinity})),hash(a.creer({niveau})));
    const p=a.creer(opts),q=a.creer(opts);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(opts)),h);
  }
  for(const o of [null,false,{},'cypres',{niveau:99},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
