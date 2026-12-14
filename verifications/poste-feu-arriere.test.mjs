import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/feu-arriere.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/feu-arriere.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,165,-17,0xffffffff,20261214,'pluie',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    setTimeout:interdit,setInterval:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['feu-arriere','temoin']);
  return {module:c.BITUME.poste['feu-arriere'],creer(options){
    c.options=options;
    try{return vm.runInContext("BITUME.poste['feu-arriere'].creer(options)",c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
// Vérifie chaque arête, puis le volume signé de chaque composante fermée.
function volumes(p){
  const sommets=new Map(),aretes=new Map(),parents=p.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  for(const [i,t] of p.tri.entries()){
    const ids=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const es=aretes.get(k);if(es.length)parents[racine(i)]=racine(es[0][0]);es.push([i,a<b?1:-1]);
    }
  }
  for(const es of aretes.values()){
    assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' arête orientée');
  }
  const composantes=new Map();
  for(const [i,t] of p.tri.entries()){
    const k=racine(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});
    const c=composantes.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;
  }
  for(const c of composantes.values())assert.ok(c.v>0,p.nom+' volume extérieur');
  return composantes.size;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>=7);
  for(const p of pieces){
    assert.match(p.nom,/^poste-feu-arriere-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'feu-arriere');assert.ok([1.125,1.25,7.25,7.375,16].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale sortante');}
      if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const composantes=volumes(p);
    if(p.nom.endsWith('stries-optiques'))assert.equal(composantes,niveau?4:12);
  }
  assert.ok(lisses>0);assert.equal(nb,niveau?296:2756);assert.ok(nb<=(niveau?300:2800));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>=.10&&max[1]<=.104);
  assert.ok(min[0]<=-.045&&min[0]>=-.047);assert.ok(max[0]>=.086&&max[0]<=.099);
  assert.ok(Math.abs(max[2]-.066)<1e-8&&Math.abs(min[2]+.066)<1e-8);
  const lentille=pieces.find(p=>p.nom.endsWith('lentille-rouge'));
  const support=pieces.find(p=>p.nom.endsWith('support-inox'));
  assert.ok(Math.max(...lentille.tri.flatMap(t=>t.slice(0,3).map(v=>v[0])))<Math.min(...support.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]))),'face rouge vers -x');
  return nb;
}
test('feu arrière : registre isolé, taille, placement et valeurs par défaut',()=>{
  const {module,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random/);
  assert.deepEqual(JSON.parse(JSON.stringify(module.placement)),{recul:[0,0],pas:.16,souplesse:0,rayon:.11,raccord:0});
  const attendu=hash(creer());for(const o of [undefined,null,{},false,{graine:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),attendu);
});
for(const niveau of [0,1])test('feu arrière : triangles, cotes et normales LOD'+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('feu arrière : émission bornée, indépendante de la géométrie',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const base=creer({niveau});for(const [entree,attendu] of [[-1,0],[0,0],[.5,.5],[1,1],[9,1],[NaN,0],[Infinity,0],['1',0]]){
      const p=creer({niveau,emission:entree});assert.equal(hash(p.map(x=>x.tri)),hash(base.map(x=>x.tri)));
      for(const x of p)if(x.mat===16){assert.equal(x.emission,attendu);assert.equal(x.emissive,attendu);}else{assert.equal(x.emission,undefined);assert.equal(x.emissive,undefined);}
    }
  }
});
test('feu arrière : saisons neutres, déterminisme et graines distinctes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.8})),h);
    }assert.equal(variantes.size,graines.length);
  }
});
test('feu arrière : aucune mémoire mutable partagée entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
