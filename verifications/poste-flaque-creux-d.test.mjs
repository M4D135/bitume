import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='flaque-creux-d';
const source=readFileSync(new URL('../src/poste/flaque-creux-d.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,574,20261214,-17,0x7fffffff,0xffffffff,'flaque','',...Array.from({length:48},(_,i)=>i*7919+71)];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,WebSocket:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifier(pieces,niveau,placement){
  assert.ok(pieces.length<=14&&pieces.length>=4);
  const noms=new Set();let nb=0,lisses=0,affleurants=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-flaque-creux-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,16,17,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      for(const [x,y,z] of [a,b,c]){
        assert.ok(y>=-1e-9&&y<.04,'relief métrique');assert.ok(Math.hypot(x,z)<=placement.rayon+1e-9,'rayon');
        if(p.mat===23&&y>.006&&y<.017)affleurants++;
      }
      const cle=[a,b,c].map(q=>JSON.stringify(q));
      for(let i=0;i<3;i++){const u=cle[i],v=cle[(i+1)%3],k=u<v?u+'|'+v:v+'|'+u;const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [n,s] of aretes.values()){assert.equal(n,2,p.nom+' : volume ouvert');assert.equal(s,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.equal(nb,niveau===1?296:1952);assert.ok(nb<=(niveau===1?300:2000));assert.ok(lisses>0&&affleurants>0);
  const eau=pieces.find(p=>p.nom.endsWith('eau-plane'));assert.ok(eau);
  const dessus=eau.tri.filter(t=>t.slice(0,3).every(q=>q[1]===.006));
  assert.equal(dessus.length,niveau===1?12:48);
  const coords=dessus.flatMap(t=>t.slice(0,3));
  assert.ok(Math.abs(Math.max(...coords.map(q=>q[0]))-Math.min(...coords.map(q=>q[0]))-1.6)<1e-9);
  assert.ok(Math.max(...coords.map(q=>q[2]))-Math.min(...coords.map(q=>q[2]))>.4);
  for(const t of dessus)for(const n of t.slice(3))assert.ok(n[1]>1-1e-9,'eau horizontale');
  const lip=pieces.find(p=>p.nom.endsWith('liseret-humide'));
  assert.ok(lip.tri.some(t=>t.slice(0,3).some(q=>q[1]>.010)),'creux perceptible');
}
test('enveloppe, placement et autonomie',()=>{
  const {placement,creer}=charger();assert.equal(typeof creer,'function');assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]&&placement.pas>0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, budget '+niveau,()=>{
  const {placement,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,placement);
});
test('déterminisme, saisons, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines.slice(0,10)){
      const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h,'minéral sans saison ni vent');
    }
    assert.equal(variantes.size,10);
  }
  const defaut=hash(a.creer());for(const g of [NaN,Infinity,-Infinity,undefined,null,{}])assert.equal(hash(a.creer({graine:g})),defaut);
  for(const o of [null,false,'',{},undefined])assert.equal(hash(a.creer(o)),defaut);
  const p=a.creer();p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer()),defaut);
});
