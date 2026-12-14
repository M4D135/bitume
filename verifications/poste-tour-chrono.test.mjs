import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tour-chrono.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tour-chrono.js'});
const graines=[0,1,112,20261214,-17,0xffffffff,'chrono',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,17,18.125,7,23,26]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste['tour-chrono'];
  return {contexte,module,creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['tour-chrono'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tour-chrono-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tour-chrono');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    const cle=v=>v.map(x=>Math.round(x*1e8)).join(',');
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : orientation');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){v.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});assert.ok(Math.hypot(v[0],v[2])<=3.5);}
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(cle);
      for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u;aretes.set(k,(aretes.get(k)||0)+(u<v?1:-1));}
    }
    assert.ok(volume>0,p.nom+' : volume signé');
    // Les volumes peuvent se toucher mais toute arête reste appariée en sens opposés.
    for(const somme of aretes.values())assert.equal(somme,0,p.nom+' : arête ouverte');
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?8000:900));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-12)<1e-8);
  assert.ok(min[0]>=-2.8&&max[0]<=2.8&&min[2]>=-2.2&&max[2]<=2.2);
  assert.ok(max[0]-min[0]>5&&max[2]-min[2]>4);
  for(const k of ['acier','bois','vitre','toit','cadran','aiguilles'])assert.ok(noms.has('poste-tour-chrono-'+k));
  return total;
}
test('tour chrono : registre autonome, taille et placement',()=>{
  const {contexte,module,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','tour-chrono']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(module.placement.raccord,0);assert.equal(module.placement.souplesse,0);
  assert.ok(module.placement.recul[0]>module.placement.rayon&&module.placement.recul[1]>=module.placement.recul[0]);
  assert.ok(module.placement.pas>2*module.placement.rayon);verifier(creer(),0);
});
for(const niveau of [0,1])test('tour chrono : géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau===0?7688:896);
});
test('tour chrono : saisons et vent sans effet sur un édifice rigide',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const attendu=hash(creer({niveau}));for(const saison of saisons)assert.equal(hash(creer({niveau,saison,vent:1})),attendu);}
});
test('tour chrono : déterminisme, graines et repli des entrées invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const vus=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);vus.add(h);}
    assert.equal(vus.size,graines.length);const attendu=hash(a.creer({niveau}));for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),attendu);
  }
  for(const o of [null,false,0,'chrono',{},undefined])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('tour chrono : créations isolées et détails conservés',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
