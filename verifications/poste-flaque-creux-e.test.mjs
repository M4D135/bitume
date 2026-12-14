import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='flaque-creux-e';
const source=readFileSync(new URL('../src/poste/flaque-creux-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,667,20261214,-17,0xffffffff,0x7fffffff,'pluie','',...Array.from({length:64},(_,i)=>Math.imul(i+1,0x9e3779b9))];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {poste:ctx.BITUME.poste[nom],ctx,creer(o){ctx.o=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(o)`,ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);
  const noms=new Set();let nb=0,minY=Infinity,maxY=-Infinity;
  for(const p of pieces){
    assert.match(p.nom,/^poste-flaque-creux-e-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.25,7,17,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(n,v)/area>1e-8,p.nom+' : normale inversée');}
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=1.12+1e-8);}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const x=JSON.stringify(t[j]),y=JSON.stringify(t[(j+1)%3]),key=x<y?x+'|'+y:y+'|'+x;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);
      }
    }
    for(const e of edges.values()){assert.equal(e[0],2,p.nom+' : volume ouvert');assert.equal(e[1],0,p.nom+' : arête inversée');}
    assert.ok(volume>0,p.nom+' : volume signé');
  }
  assert.equal(nb,niveau===0?992:148);assert.ok(nb<=(niveau===0?1000:150));
  assert.equal(minY,0);assert.ok(maxY>.008&&maxY<.03);
  const eau=pieces.find(p=>p.nom.endsWith('eau-plane'));assert.equal(eau.mat,1.25);
  const dessus=eau.tri.filter(t=>t.slice(0,3).every(v=>v[1]===.006));assert.equal(dessus.length,niveau===0?32:10);
  const pts=dessus.flatMap(t=>t.slice(0,3));assert.ok(Math.abs(Math.max(...pts.map(v=>v[0]))-Math.min(...pts.map(v=>v[0]))-1.6)<1e-8);
  for(const t of dessus)for(const n of t.slice(3))assert.ok(n[1]>1-1e-10);
  const grains=pieces.filter(p=>p.mat===23);assert.equal(grains.reduce((s,p)=>s+p.tri.length,0),niveau===0?352:8);
  assert.ok(grains.some(p=>p.tri.some(t=>t.slice(0,3).some(v=>v[1]>.006))));
}
test('module autonome, placement et taille',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.recul[0]>=0&&poste.placement.pas>0);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme inter-VM, options non modifiées et saisons invariantes (minéral)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines.slice(0,9)){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('replis sûrs et allocations indépendantes',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,NaN,Infinity,'1',2])assert.equal(hash(creer({niveau})),h);
  for(const o of [null,0,'',false])assert.equal(hash(creer(o)),h);
  const a=creer(),b=creer();a[0].tri[0][0][1]=123;a[0].couleur[0]=123;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
