import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-gauche-d';
const source=readFileSync(new URL('../src/poste/gant-gauche-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-gauche-d.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cuir',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['gant-gauche-d'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-gant-gauche-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([28,29.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),vertices=new Map();let volume=0;
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : aire');volume+=dot(a,cross(b,c))/6;
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,f)/aire>1e-8,p.nom+' : normale extérieure');}
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;
      const ids=[a,b,c].map(id);
      for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
      for(const v of [a,b,c]){for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}assert.ok(Math.hypot(v[0],v[2])>=.013-1e-8,p.nom+' : passage jante 26 mm');}
    }
    for(const [n,s] of aretes.values()){assert.equal(n,2,p.nom+' : arête fermée');assert.equal(s,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?1100:7000));
  for(const k of ['cuir','doigts','pouce','poignet','rouge'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.13&&max[1]<.16);
  assert.ok(max[0]-min[0]>.065&&max[0]-min[0]<.10);assert.ok(max[2]-min[2]>.09&&max[2]-min[2]<.12);
  return total;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>0&&p.raccord===0&&p.souplesse===0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, budget : niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau===1?696:6954);
});
test('déterminisme, saisons sans effet, graines et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));empreintes.add(h);a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(empreintes.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
  const x=a.creer(),y=a.creer(),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
});
