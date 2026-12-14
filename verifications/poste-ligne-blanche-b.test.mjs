import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ligne-blanche-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'route','été','',...Array.from({length:24},(_,i)=>i*7919+71)];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compte=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>1&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ligne-blanche-b-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([18.125,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>0,p.nom+' : normale retournée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(const [u,v] of [[a,b],[b,c],[c,a]]){const A=JSON.stringify(u),B=JSON.stringify(v),k=A<B?A+'|'+B:B+'|'+A;const e=edges.get(k)||[0,0];e[0]++;e[1]+=A<B?1:-1;edges.set(k,e);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const e of edges.values())assert.deepEqual(e,[2,0],p.nom+' : arête fermée orientée');
    assert.ok(volume>0,p.nom+' : volume positif');
  }
  assert.deepEqual(min,[-2,0,-.075]);assert.deepEqual(max,[2,.003,.075]);assert.ok(lisses>0);
  assert.ok(compte(pieces)<=(niveau?250:1800));
}
function raccord(p,x){
  const q=p.find(v=>v.mat===18.125),s=new Set();
  for(const t of q.tri)for(const v of t.slice(0,3))if(v[0]===x)s.add(JSON.stringify([v[1],v[2]]));
  return [...s].sort();
}
test('registre autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.pas,4);assert.equal(p.placement.raccord,4);assert.equal(p.placement.souplesse,0);
  assert.equal(p.placement.recul.length,2);assert.ok(p.placement.rayon>=2&&p.placement.rayon<2.01);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|import)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, fermeture et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('raccord exact entre graines et niveaux indépendants',()=>{
  const {creer}=charger(),ref=raccord(creer(),-2);assert.equal(ref.length,7);
  for(const niveau of [0,1])for(const graine of graines){const p=creer({graine,niveau});assert.deepEqual(raccord(p,-2),ref);assert.deepEqual(raccord(p,2),ref);}
});
test('déterminisme, diversité, saisons neutres et options invalides',()=>{
  const {creer}=charger(),autre=charger().creer;
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),a=hash(creer(o));hashes.add(a);creer({graine:99,niveau:1-niveau});assert.equal(hash(creer(o)),a);assert.equal(hash(autre(o)),a);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({...o,saison,vent:.9})),a);}
    assert.equal(hashes.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),hash(creer()));
  for(const options of [null,false,0,'route',{}])assert.equal(hash(creer(options)),hash(creer()));
  assert.ok(compte(creer({niveau:1}))<compte(creer()));
  const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
