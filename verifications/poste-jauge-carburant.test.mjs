import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/jauge-carburant.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jauge-carburant.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const graines=[0,1,46,-17,0xffffffff,20261214,'carburant','',NaN,Infinity];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste['jauge-carburant'];
  return {module,ctx,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['jauge-carburant'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let count=0,smooth=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-jauge-carburant-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'jauge-carburant');assert.ok(mats.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map(),vertices=new Map();let volume=0;assert.ok(p.tri.length);count+=p.tri.length;
    function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-14,p.nom+' triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0,p.nom+' normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))smooth++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);}
    }
    for(const e of edges.values()){assert.equal(e[0],2,p.nom+' arête ouverte');assert.equal(e[1],0,p.nom+' arête mal orientée');}
    assert.ok(volume>0,p.nom+' volume extérieur');
  }
  assert.equal(count,niveau===1?496:3812);assert.ok(count<=(niveau===1?500:4500));assert.ok(smooth>0);
  for(const nom of ['boitier','cerclage','email-creme','graduations','reserve','aiguille-laiton','moyeu-laiton','bulle-menisque'])assert.ok(names.has('poste-jauge-carburant-'+nom));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.05)<1e-9);assert.ok(Math.abs(min[2]+.035)<1e-9);assert.ok(Math.abs(max[2]-.035)<1e-9);
  assert.ok(Math.abs(min[0]+.004)<1e-9&&Math.abs(max[0]-.019)<1e-9);
}
test('registre autonome, taille et placement',()=>{
  const {module,ctx,creer}=charger();assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),'jauge-carburant,temoin');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=module.placement;
  assert.ok(p.recul.length===2&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>=.043&&p.souplesse===0&&p.raccord===0);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet mécanique, LOD cohérents',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);
    a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  for(const graine of graines){const aiguille=niveau=>a.creer({graine,niveau}).find(p=>p.nom.endsWith('aiguille-laiton'));assert.equal(hash(aiguille(0)),hash(aiguille(1)));}
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  for(const o of [null,false,0,'',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
