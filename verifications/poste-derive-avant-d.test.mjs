import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='derive-avant-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','dérive',''];
const materiaux=new Set([16,17,1.125,7,18.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierVolume(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const vois=aretes.get(k);if(vois.length)parents[root(i)]=root(vois[0][0]);vois.push([i,sens]);
  }});
  for(const a of aretes.values()){assert.equal(a.length,2,piece.nom);assert.equal(a[0][1]+a[1][1],0,piece.nom);}
  const volumes=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});const q=volumes.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  return volumes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set();
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-derive-avant-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(materiaux.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const volumes=verifierVolume(p);
    if(p.nom.endsWith('-boulon')||p.nom.endsWith('-rondelle'))assert.equal(volumes,4,'deux fixations traversantes');
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom);
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){
        assert.ok(v[0]>=-.2601&&v[0]<=.2601&&v[1]>=-1e-8&&v[1]<=.3201&&Math.abs(v[2])<=.0103,p.nom+' : encombrement');
        if(p.nom.endsWith('-laque'))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      }
    }
  }
  assert.ok(total<=(niveau===0?1800:300),String(total));assert.ok(lisses>0);
  proche(min[0],-.26);proche(max[0],.26);proche(min[1],0);proche(max[1],.32);proche(max[2]-min[2],.012);
  assert.ok(noms.has('poste-'+nom+'-boulon'));assert.ok(noms.has('poste-'+nom+'-rondelle'));
  return total;
}
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
  assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.26);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();const totaux=graines.map(graine=>verifier(creer({graine,niveau}),niveau));
  console.log('LOD',niveau,'min/max',Math.min(...totaux),Math.max(...totaux));
});
test('déterminisme, variations de graine, saisons inertes (pièce mécanique)',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));empreintes.add(h);a.creer({graine:'autre',niveau:1-niveau});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(empreintes.size,graines.length);
  }
});
test('options hors domaine et absence de partage mutable',()=>{
  const {creer}=charger(),h=hash(creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
