import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='falaise-strates-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,515,20261214,-17,0x7fffffff,0xffffffff,'schiste','ocre','',...Array.from({length:24},(_,i)=>Math.imul(i+1,0x9e3779b1))];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  return {poste,contexte,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const v=aretes.get(k);if(v.length)parents[racine(i)]=racine(v[0].i);v.push({i,sens:a<b?1:-1});
    }
  });
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête fermée '+k);assert.equal(v[0].sens+v[1].sens,0,piece.nom+' arête orientée '+k);}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{const id=racine(i);if(!comps.has(id))comps.set(id,{origine:tri[0],v:0});const q=comps.get(id);const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>1e-10,piece.nom+' volume positif');
  return comps.size;
}
function verifier(pieces,niveau,graine){
  const lieu="LOD "+niveau+", graine "+graine;
  assert.ok(Array.isArray(pieces)&&pieces.length>=8&&pieces.length<=14,lieu);
  let nb=0,lisses=0,comps=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-falaise-strates-c-\d+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),lieu+' NaN');if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,lieu+' normale unitaire');});
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,lieu+' triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>.05,lieu+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    comps+=volumes(p);
  }
  assert.equal(nb,niveau===0?2998:440,lieu+' budget fixe');
  assert.ok(nb<=(niveau===0?3000:450));assert.ok(lisses>0);
  assert.ok(comps>=(niveau===0?42:20),lieu+' bancs, noyau et éboulis');
  assert.ok(Math.abs(min[0]+2)<1e-9&&Math.abs(max[0]-2)<1e-9,lieu+' longueur 4 m');
  assert.ok(Math.abs(min[1])<1e-9&&Math.abs(max[1]-2)<1e-9,lieu+' hauteur 2 m, sol 0');
  assert.ok(min[2]>=-.8&&max[2]<=1.3,lieu+' profondeur');
  return nb;
}
test('module autonome, placement et options par défaut',()=>{
  const {poste,contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[1.2,3.8],pas:4.7,souplesse:0,rayon:2.4,raccord:0});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"])/);
  const def=hash(creer());verifier(creer(),0,'défaut');
  for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(creer(o)),def);
});
for(const niveau of [0,1])test('géométrie, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,graine);
});
test('déterminisme, diversité, indépendance de la saison et du vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines.slice(0,10)){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(hashes.size,10);
  }
});
