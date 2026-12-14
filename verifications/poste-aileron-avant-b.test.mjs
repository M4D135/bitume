import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-avant-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,390,20261214,-17,0xffffffff,'ferro',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,2);
  let total=0,bas=Infinity,haut=-Infinity;
  const sections=[];
  for(const [i,p] of pieces.entries()){
    assert.equal(p.nom,'poste-'+nom+'-'+(i?'volet':'plan-principal'));assert.equal(p.groupe,nom);
    assert.equal(p.mat,16);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const aretes=new Map(), pts=new Map(), ids=new Map();let volume=0,lisses=0;
    total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tr,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(n,face)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const k=[a,b,c].map(v=>{const key=JSON.stringify(v);if(!ids.has(key))ids.set(key,ids.size);pts.set(key,v);bas=Math.min(bas,v[1]);haut=Math.max(haut,v[1]);return ids.get(key);});
      for(let j=0;j<3;j++){const a=k[j],b=k[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b),r=aretes.get(cle)||[0,0];r[0]++;r[1]+=a<b?1:-1;aretes.set(cle,r);}
    }
    assert.ok(volume>0&&lisses>0,'volume orienté et lissage');
    for(const r of aretes.values())assert.deepEqual(r,[2,0],'arête fermée orientée');
    const points=[...pts.values()],axe=points.map(v=>v[2]);
    assert.ok(Math.abs(Math.max(...axe)-Math.min(...axe)-(i?1.88:1.90))<1e-9,'envergure');
    const centre=points.filter(v=>Math.abs(v[2])<1e-10),xs=centre.map(v=>v[0]),ys=centre.map(v=>v[1]);
    assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-(i?.17:.30))<1e-9,'corde centrale');
    if(!i)assert.ok(Math.max(...ys)-Math.min(...ys)>=.027&&Math.max(...ys)-Math.min(...ys)<=.032,'profil 30 mm');
    const parZ=new Map();for(const v of points){if(!parZ.has(v[2]))parZ.set(v[2],[]);parZ.get(v[2]).push(v[0]);}
    sections.push([...parZ.values()].map(xs=>[Math.min(...xs),Math.max(...xs)]));
  }
  assert.ok(total<=(niveau===0?4500:700));assert.ok(Math.abs(bas)<1e-9&&haut<.10,'ancrage et hauteur');
  assert.equal(sections[0].length,sections[1].length);
  for(let i=0;i<sections[0].length;i++)assert.ok(sections[0][i][0]-sections[1][i][1]>=.019-1e-9,'fente sans contact');
  return total;
}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(poste.placement.recul.length===2&&poste.placement.pas>0&&poste.placement.rayon>=.95);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer({graine:NaN})),hash(creer()));
  assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\b(?:fetch|require|importScripts)\s*\(/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau?568:3592);
});
test('déterminisme, diversité des graines, saisons sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(hashes.size,graines.length);
  }
});
test('créations indépendantes et niveau numérique strict',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);assert.equal(hash(creer({niveau:'1'})),h);
});
