import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/etrier-brake.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/etrier-brake.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const graines=[0,1,46,-17,0xffffffff,20261214,'acier','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['etrier-brake','temoin']);
  return {placement:contexte.BITUME.poste['etrier-brake'].placement,creer(options){
    contexte.options=options;
    try{return vm.runInContext("BITUME.poste['etrier-brake'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}
  }};
}
function volumes(piece){
  const sommets=new Set(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((tr,i)=>{
    const ids=tr.slice(0,3).map(p=>JSON.stringify(p));ids.forEach(k=>sommets.add(k));
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],sens=a<b?1:-1,k=a<b?a+'|'+b:b+'|'+a;
      if(!aretes.has(k))aretes.set(k,[]);const voisines=aretes.get(k);
      if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
    }
  });
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête fermée '+k);assert.equal(v[0][1]+v[1][1],0,piece.nom+' orientation');}
  const composantes=new Map();
  piece.tri.forEach((tr,i)=>{const r=racine(i);if(!composantes.has(r))composantes.set(r,{origine:tr[0],v:0});const q=composantes.get(r);const [a,b,c]=tr.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composantes.values())assert.ok(q.v>0,piece.nom+' volume positif');
  return {nombre:composantes.size,euler:sommets.size-aretes.size+piece.tri.length};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,sol=Infinity;const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-etrier-brake-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'etrier-brake');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=tr,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' dégénérescence');
      for(const q of [na,nb,nc]){close(Math.hypot(...q),1,1e-6);assert.ok(dot(q,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      for(const v of [a,b,c]){sol=Math.min(sol,v[1]);assert.ok(Math.hypot(v[0],v[2])<=.40);}
    }
    const topo=volumes(p);
    if(p.nom.endsWith('-disque')){assert.equal(topo.nombre,1);assert.equal(topo.euler,niveau===0?-32:0,'16 perçages traversants et alésage central');}
    if(p.nom.endsWith('-pistons'))assert.equal(topo.nombre,4,'quatre pistons distincts');
    if(p.nom.includes('-tresse-'))assert.equal(topo.nombre,3,'trois brins par sens');
  }
  assert.ok(total<=(niveau===0?2600:300));assert.ok(lisses>0);close(sol,0);
  assert.equal(total,niveau===0?2596:292);
  const get=nom=>pieces.find(p=>p.nom==='poste-etrier-brake-'+nom);
  const pts=nom=>get(nom).tri.flatMap(tr=>tr.slice(0,3));
  close(Math.max(...pts('disque').map(v=>Math.hypot(v[0],v[1]-.14)))*2,.28);
  const ys=pts('fonte').map(v=>v[1]);close(Math.max(...ys)-Math.min(...ys),.12);
  const hose=get('durite').tri,steps=niveau===0?15:6,n=niveau===0?6:4,centres=[];
  for(let k=0;k<=steps;k++){
    const pts=Array.from({length:n},(_,i)=>k<steps?hose[k*2*n+2*i][0]:hose[(k-1)*2*n+2*i+1][2]);
    centres.push([0,1,2].map(j=>pts.reduce((s,v)=>s+v[j],0)/n));
  }
  const longueur=centres.slice(1).reduce((s,c,i)=>s+Math.hypot(...sub(c,centres[i])),0);
  close(longueur,.30,.002);
}
test('enveloppe autonome, placement et limite 14 Ko',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  const {placement,creer}=charger();assert.equal(placement.recul.length,2);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.ok(placement.pas>0&&placement.rayon>=.34);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('normales, volumes fermés, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et isolation des tableaux',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,-17,'acier']){
    const options=Object.freeze({graine,niveau}),p=a.creer(options),attendu=hash(p);
    a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    for(const saison of saisons)assert.equal(hash(a.creer({...options,saison,vent:.7})),attendu,'mécanique indépendante de la saison');
    p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(options)),attendu);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  for(const options of [null,false,3,'acier',{}, {graine:NaN},{niveau:'1'}])assert.equal(hash(a.creer(options)),hash(a.creer()));
});
