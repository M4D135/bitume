import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-courbe-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,382,20261214,-17,0xffffffff,'lacets',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const creer=options=>{ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}};
  return {creer,placement:ctx.BITUME.poste[nom].placement};
}
function verifier(piece){
  const aretes=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  let lisses=0;
  piece.tri.forEach((t,i)=>{
    assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);
    for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(n,v)/aire>1e-8);}
    if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  return lisses;
}
function geometrie(pieces,niveau){
  assert.equal(pieces.length,7);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  let n=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.equal(p.mat,1.125);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;lisses+=verifier(p);
    for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?500:3500));assert.equal(n,niveau===1?488:3288);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>=1&&max[1]<1.05);assert.ok(max[0]-min[0]>3.99&&max[0]-min[0]<4.02);assert.ok(min[2]>-.075&&max[2]<.30);
  // Sur les deux faces terminales les sommets appartiennent aux rayons
  // s=±2 m : angle ±0,08 rad et profil métrique stable, toute graine.
  for(const [i,s] of [[0,-2],[1,2],[2,-2],[3,2]]){
    const pts=pieces[i].tri.flatMap(t=>t.slice(0,3));
    const bout=pts.filter(p=>Math.abs(Math.atan2(p[0],25-p[2])-s/25)<1e-10);
    assert.ok(bout.length>=12);assert.ok(Math.abs(Math.max(...bout.map(p=>p[1]))-Math.min(...bout.map(p=>p[1]))-.310)<1e-8);
    assert.ok(bout.every(p=>Math.abs(Math.hypot(p[0],25-p[2])-25)<.06));
  }
  return n;
}
test('registre autonome, taille et placement raccordable',()=>{
  const {creer,placement}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.rayon>=2);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bimport\b/);assert.equal(hash(creer()),hash(creer({})));geometrie(creer(),0);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)geometrie(creer({graine,niveau}),niveau);});
test('déterminisme, variations de graine et invariance saisonnière du métal',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));h.push(ref);a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
    assert.equal(new Set(h).size,graines.length);
  }
});
test('entrées invalides et tableaux indépendants',()=>{const {creer}=charger();const def=hash(creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),def);for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);const a=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(creer()),def);});
