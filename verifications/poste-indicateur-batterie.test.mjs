import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='indicateur-batterie';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,245,-17,0xffffffff,'batterie',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:contexte.BITUME.poste[nom].placement,creer(o){
    contexte.o=o;try{return vm.runInContext('BITUME.poste["indicateur-batterie"].creer(o)',contexte,{timeout:2000});}finally{delete contexte.o;}
  }};
}
function verifierVolumes(p){
  const aretes=new Map(),parents=p.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(x=>JSON.stringify(x));
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sign]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const volumes=new Map();
  p.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k);const [a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-indicateur-batterie-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' surface');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    verifierVolumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?4500:500));
  assert.ok(Math.abs(max[2]-min[2]-.060)<1e-9);assert.ok(Math.abs(max[1]-min[1]-.040)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[0]-min[0]<=.014&&max[0]-min[0]>=.010);
  for(const s of ['corps','cerclage','fond','diffuseur-ambre','graduations','incrustations-ambre','aiguille-cuivre','moyeu'])assert.ok(noms.has('poste-'+nom+'-'+s));
  assert.equal(noms.has('poste-'+nom+'-plaquettes-gravees'),niveau===0);
  return total;
}
const aiguille=ps=>ps.find(p=>p.nom.endsWith('-aiguille-cuivre'));
const autres=ps=>ps.filter(p=>!p.nom.endsWith('-aiguille-cuivre'));
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(placement.recul.length===2&&placement.recul.every(Number.isFinite));assert.ok(placement.pas>0&&placement.rayon>=.03);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
});
for(const niveau of [0,1])test('normales, volumes, cotes, saisons, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines){for(const saison of saisons){const p=creer({graine,niveau,saison,charge:.42,temps:.3});assert.equal(verifier(p,niveau),niveau?484:4144);assert.equal(hash(p),hash(creer({graine,niveau,saison:'automne',charge:.42,temps:.3})));}}
});
test('charge et oscillation ne déplacent que l’aiguille',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p0=creer({niveau,charge:0}),p1=creer({niveau,charge:1}),p2=creer({niveau,charge:.4,temps:0}),p3=creer({niveau,charge:.4,temps:.15});
    const bout=p=>{const ps=aiguille(p).tri.flatMap(t=>t.slice(0,3));return ps.reduce((a,b)=>Math.hypot(b[1]-.0145,b[2])>Math.hypot(a[1]-.0145,a[2])?b:a);};
    assert.ok(bout(p0)[2]<-.012&&bout(p1)[2]>.012);assert.notEqual(hash(aiguille(p2)),hash(aiguille(p3)));assert.equal(hash(autres(p0)),hash(autres(p1)));assert.equal(hash(autres(p2)),hash(autres(p3)));
    assert.equal(hash(p0),hash(creer({niveau,charge:-1})));assert.equal(hash(p1),hash(creer({niveau,charge:2})));
  }
});
test('déterminisme inter-VM, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau,charge:.65,temps:.125});const p=a.creer(o),h=hash(p);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].couleur[0]=123;p[0].tri[0][0][0]=123;assert.equal(hash(a.creer(o)),h);}
    const def=hash(a.creer({niveau}));for(const v of [NaN,Infinity,-Infinity,undefined,null,'?']){assert.equal(hash(a.creer({niveau,charge:v,temps:v})),def);}
    for(const graine of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(a.creer({niveau,graine})),def);
  }
  assert.equal(hash(a.creer(null)),hash(a.creer()));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));
});
