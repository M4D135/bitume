import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ligne-blanche-a';
const source=readFileSync(new URL('../src/poste/ligne-blanche-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ligne-blanche-a.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','',...Array.from({length:64},(_,i)=>Math.imul(i+1,0x9e3779b1))];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const module=c.BITUME.poste[nom];
  return {placement:module.placement,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(piece){
  const edges=new Map();let volume=0,lisses=0;
  for(const t of piece.tri){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
    assert.ok(aire>1e-12,'triangle non dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8,'normale unitaire');assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');}
    if(ns.some(n=>n.some((v,i)=>Math.abs(v-ns[0][i])>1e-5)))lisses++;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const x=JSON.stringify(u),y=JSON.stringify(v),k=x<y?x+'|'+y:y+'|'+x;
      const e=edges.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(k,e);
    }
    volume+=dot(a,cross(b,c))/6;
  }
  for(const [n,sens] of edges.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'orientation cohérente');}
  assert.ok(volume>0,'volume orienté positivement');return lisses;
}
function verifierEnsemble(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ligne-blanche-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([18.125,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    lisses+=verifier(p);
    for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  }
  assert.ok(lisses>0,'normales lissées');
  assert.deepEqual(min,[-2,0,-.075]);assert.deepEqual(max,[2,.003,.075]);
  assert.equal(compter(pieces),niveau===1?248:1768);
  assert.ok(compter(pieces)<=(niveau===1?250:1800));
  assert.ok(pieces.some(p=>p.mat===23),'granulats visibles');
  // Un anneau de lacune a quatre arêtes verticales internes, distinctes du bord.
  const peinture=pieces.find(p=>p.mat===18.125);
  const parois=peinture.tri.filter(t=>t[3][1]===0&&t.slice(0,3).every(v=>Math.abs(v[2])<.061&&Math.abs(v[0])<1.95));
  assert.ok(parois.length>0,'lacunes traversantes avec parois internes');
}
function section(pieces,x){
  const p=pieces.find(p=>p.mat===18.125),s=new Set();
  for(const t of p.tri)for(const v of t.slice(0,3))if(v[0]===x)s.add(JSON.stringify([v[1],v[2]]));
  return [...s].sort();
}
test('module autonome, taille et placement raccordable',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);
  assert.ok(placement.rayon>=Math.hypot(2,.075));assert.equal(placement.recul.length,2);
  assert.equal(empreinte(creer()),empreinte(creer({})));assert.equal(empreinte(creer({graine:NaN})),empreinte(creer()));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifierEnsemble(creer({graine,niveau}),niveau);
});
test('raccord sans décalage entre toutes les graines et les deux LOD',()=>{
  const {creer}=charger(),s=section(creer({graine:0}),-2);assert.equal(s.length,6);
  for(const graine of graines.slice(0,9))for(const niveau of [0,1]){
    const p=creer({graine,niveau});assert.deepEqual(section(p,-2),s);assert.deepEqual(section(p,2),s);
  }
});
test('déterminisme, diversité, indépendance des saisons et des créations',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines.slice(0,9)){
      const options=Object.freeze({graine,niveau}),p=a.creer(options),h=empreinte(p);variantes.add(h);
      a.creer({graine:55,niveau:1-niveau});assert.equal(empreinte(a.creer(options)),h);assert.equal(empreinte(b.creer(options)),h);
      for(const saison of saisons)assert.equal(empreinte(a.creer({...options,saison,vent:1})),h);
      p[0].couleur[0]=0;p[0].tri[0][0][0]=42;assert.equal(empreinte(a.creer(options)),h);
    }
    assert.equal(variantes.size,9);
  }
});
