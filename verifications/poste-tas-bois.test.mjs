import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tas-bois.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tas-bois.js'});
const graines=[0,1,111,46,20261214,-17,0x7fffffff,0xffffffff,'foret',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['tas-bois'];
  return {c,poste,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['tas-bois'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),triangles=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tas-bois-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tas-bois');assert.equal(p.mat,26);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(v,f)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}assert.ok(Math.hypot(v[0],v[2])<=3.4+1e-8);}
      triangles.push(t);
    }
  }
  assert.ok(triangles.length<=(niveau===1?600:5600));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+3)<1e-8&&Math.abs(max[0]-3)<1e-8&&Math.abs(min[1])<1e-8);
  assert.ok(max[1]>.8&&max[1]<2.2);assert.ok(max[2]-min[2]>1.8&&max[2]-min[2]<3.1);
  assert.ok(noms.has('poste-tas-bois-aubier'));if(niveau===0)assert.ok(noms.has('poste-tas-bois-cerne'));
  // La fermeture se vérifie entre matières (une bûche traverse plusieurs pièces).
  const sommets=new Map(),aretes=new Map(),parents=triangles.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  triangles.forEach((t,i)=>{const ids=t.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);const v=aretes.get(k);if(v.length)parents[racine(i)]=racine(v[0][0]);v.push([i,sens]);
  }});
  for(const v of aretes.values()){assert.equal(v.length,2,'arête fermée');assert.equal(v[0][1]+v[1][1],0,'orientation cohérente');}
  const volumes=new Map();triangles.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  assert.equal(volumes.size,26,'18 bûches et 8 grumes');for(const q of volumes.values())assert.ok(q.v>0,'volume extérieur');
  return triangles.length;
}
test('tas-bois : autonomie, placement et registre',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['tas-bois','temoin']);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[2.5,9],pas:13,souplesse:0,rayon:3.4,raccord:0});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('tas-bois : cotes, budget, topologie, normales LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('tas-bois : déterminisme, saisons et vent inertes pour le bois mort',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);a.creer({graine:125,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.8})),h);}
    assert.equal(empreintes.size,graines.length);
    const o={graine:111,niveau},p=a.creer(o),q=a.creer(o),h=hash(q);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
  }
});
test('tas-bois : entrées invalides et réduction LOD',()=>{
  const {creer}=charger(),def=hash(creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer(),0));
});
