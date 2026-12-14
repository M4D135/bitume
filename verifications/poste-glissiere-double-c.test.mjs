import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='glissiere-double-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,474,-17,0xffffffff,'acier','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin}},Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];assert.equal(typeof poste.creer,'function');
  return poste;
}
function verifier(pieces,niveau){
  let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-glissiere-double-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7,18.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>a*1e-8,p.nom+' normale inversée');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),k=a<b?a+'|'+b:b+'|'+a;const e=edges.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(k,e);}
    }
    assert.ok(volume>0,p.nom+' volume '+volume);
    for(const e of edges.values())assert.ok(e[0]===2&&e[1]===0,p.nom+' arête non fermée '+e);
  }
  assert.ok(total<=(niveau===1?500:3500));assert.ok(lisses>0);
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>=.90&&max[1]<=1.05);assert.ok(max[2]-min[2]<.45);
  for(const s of ['lisse-haute','lisse-basse','poteaux-h','entretoises','boulons'])assert.ok(noms.has('poste-'+nom+'-'+s));
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.raccord,4);assert.equal(p.placement.pas,4);assert.equal(p.placement.souplesse,0);assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|importScripts)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet sur acier et graines variées',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:474,niveau}),h=hash(a.creer(o));a.creer({graine:2,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:475})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer({graine:NaN})),hash(a.creer()));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
test('raccord : profils aux deux extrémités identiques entre graines et tronçons',()=>{
  const a=charger();const profil=(p,x)=>[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort();
  for(const niveau of [0,1]){
    const p=a.creer({graine:1,niveau}),q=a.creer({graine:2,niveau});
    for(let i=0;i<2;i++)assert.deepEqual(profil(p[i],2),profil(q[i],-2));
    const h=p[2].tri.flatMap(t=>t.slice(0,3)).filter(v=>v[1]===0);assert.ok(h.some(v=>Math.abs(v[0]+1)<.07)&&h.some(v=>Math.abs(v[0]-1)<.07));
  }
});
