import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='retro-ovale-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw new Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {poste,ctx,creer:o=>{ctx.o=o;try{return vm.runInContext('BITUME.poste["retro-ovale-a"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function bornes(p){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const piece of p)for(const t of piece.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(p,niveau){
  assert.ok(Array.isArray(p)&&p.length>=4&&p.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const piece of p){
    assert.match(piece.nom,/^poste-retro-ovale-a-.+$/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.ok([1.25,7.25,16].includes(piece.mat));
    assert.ok(piece.couleur.length===3&&piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(piece.tri.length>0);total+=piece.tri.length;
    const sommets=new Map(),aretes=new Map();let volume=0;
    function id(v){const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,piece.nom+' : normale orientée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],cle=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);}
    }
    for(const e of aretes.values())assert.ok(e[0]===2&&e[1]===0,piece.nom+' : volume fermé et orienté');
    assert.ok(volume>0,piece.nom+' : volume positif');
  }
  assert.ok(total<=(niveau===1?500:3500),String(total));assert.ok(lisses>0);
  const get=s=>p.find(x=>x.nom==='poste-'+nom+'-'+s);
  const coque=get('coque'),miroir=get('miroir'),bras=get('bras');
  assert.equal(coque.mat,1.25);assert.equal(miroir.mat,1.25);assert.equal(bras.mat,16);
  const c=bornes([coque]),m=bornes([miroir]),b=bornes([bras]),all=bornes(p);
  assert.ok(Math.abs(c.max[2]-c.min[2]-.20)<1e-7);
  assert.ok(Math.abs(c.max[1]-c.min[1]-.13)<1e-7);
  assert.ok(c.min[0]+.003<=m.min[0]&&m.min[0]<=c.min[0]+.006,'miroir en retrait');
  assert.ok(Math.abs(all.min[1])<1e-9&&all.max[1]<.22);
  assert.ok(b.max[0]-b.min[0]>.12&&b.max[2]-b.min[2]>.065&&b.max[1]-b.min[1]>.05);
  const pied=bras.tri[0][0],bout=bras.tri.at(-1)[1];
  assert.ok(Math.abs(Math.hypot(...sub(bout,pied))-.16)<1e-9,'axe du bras 160 mm');
  assert.ok(miroir.tri[0][3][0]<-.99,'miroir orienté vers l’arrière');
  return total;
}
test('registre autonome, placement et source limitée',()=>{
  const {poste,ctx,creer}=charger();
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>0&&p.rayon>0&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of [0,46,-17,0xffffffff,'cockpit',NaN,Infinity])verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet sur la mécanique et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau});const ref=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    a.creer({niveau:1-niveau,graine:'autre'});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
