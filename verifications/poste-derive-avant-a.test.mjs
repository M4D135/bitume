import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='derive-avant-a';
const source=readFileSync(new URL('../src/poste/derive-avant-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/derive-avant-a.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function bornes(tri){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of tri)for(const p of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-derive-avant-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const cles=t.slice(0,3).map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){const a=cles[i],b=cles[(i+1)%3],cle=a<b?a+'|'+b:b+'|'+a,ent=aretes.get(cle)||[0,0];ent[0]++;ent[1]+=a<b?1:-1;aretes.set(cle,ent);}
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : volume fermé');assert.equal(sens,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume positif');
  }
  assert.ok(total<=(niveau===1?300:1800),`${total} triangles`);assert.ok(lisses>0);
  const corps=pieces.find(p=>p.nom.endsWith('-ivoire'));
  const {min,max}=bornes(corps.tri);
  for(const [i,v] of [.52,.32,.012].entries())assert.ok(Math.abs(max[i]-min[i]-v)<1e-8,`cote ${i}`);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(min[0]+.26)<1e-8);
  const tout=bornes(pieces.flatMap(p=>p.tri));
  assert.ok(tout.min[1]>=-1e-8&&tout.max[1]<=.32000001);assert.ok(tout.min[0]>=-.26000001&&tout.max[0]<=.26000001);
  assert.ok(tout.max[2]-tout.min[2]<.016);
  const tetes=pieces.find(p=>p.nom.endsWith('-tetes'));
  assert.ok(tetes.tri.some(t=>t[0][0]<-.1)&&tetes.tri.some(t=>t[0][0]>.1));
  return total;
}
test('registre, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.pas>0&&p.placement.rayon>0);
  assert.equal(p.placement.recul.length,2);verifier(p.creer(),0);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet sur la tôle, variation des éclats et LOD',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({graine,niveau,saison,vent:1})),h);
    }
    assert.equal(variantes.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
test('options invalides et indépendance des créations',()=>{
  const p=charger(),h=hash(p.creer());
  for(const o of [null,undefined,false,{}, {graine:NaN},{graine:Infinity},{niveau:NaN},{niveau:'1'}])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].couleur[0]=123;a[0].tri[0][0][0]=123;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
