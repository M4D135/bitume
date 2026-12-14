import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='mat-drapeau-d';
const source=readFileSync(new URL('../src/poste/mat-drapeau-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mat-drapeau-d.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,7,18.125,23,29.125]);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'drapeau',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit},XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const api=c.BITUME.poste[nom];
  return {api,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["mat-drapeau-d"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const e=new Map(), ids=new Map(), parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!e.has(k))e.set(k,[]);const es=e.get(k);if(es.length)parents[racine(i)]=racine(es[0][0]);es.push([i,a<b?1:-1]);
    }
  }
  for(const es of e.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' arête orientée');}
  const sommes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=racine(i);if(!sommes.has(k))sommes.set(k,{o:t[0],v:0});const s=sommes.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,s.o));s.v+=dot(a,cross(b,c))/6;
  }
  for(const s of sommes.values())assert.ok(s.v>0,piece.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const names=new Set();let total=0,lisses=0,ymin=Infinity,ymax=-Infinity,rad=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-mat-drapeau-d-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' dégénérescence');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
    }
    volumes(p);
  }
  assert.equal(total,niveau===1?348:2176);assert.ok(total<=(niveau===1?350:2200));assert.ok(lisses>0);
  assert.ok(Math.abs(ymin)<1e-8&&Math.abs(ymax-6)<1e-8);assert.ok(rad<=1.75);
  for(const suffixe of ['mat-aluminium','toile-rouge-delavee','drisse-chanvre','poulie-sombre'])assert.ok(names.has('poste-'+nom+'-'+suffixe));
  const toile=pieces.find(p=>p.nom.endsWith('toile-rouge-delavee')),points=toile.tri.flatMap(t=>t.slice(0,3));
  const cote=i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i]));
  assert.ok(cote(0)>1.49&&cote(0)<1.51);assert.ok(cote(1)>.91&&cote(1)<1.27);assert.ok(cote(2)>.1,'plis réels en volume');
}
test('enveloppe autonome, placement et limite de taille',()=>{
  const {api,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);const p=api.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===1.75&&p.raccord===0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|require)\b/);verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const vent of [0,.65,1])verifier(creer({graine,niveau,vent}),niveau);
});
test('graine, vent, saison et repli déterministes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau,vent:.65}),h=hash(a.creer(o));
    assert.notEqual(hash(a.creer({...o,graine:47})),h);assert.notEqual(hash(a.creer({...o,vent:0})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h,'ouvrage non végétal');
    assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({...o,graine})),h);
    for(const vent of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({...o,vent})),h);
    assert.equal(hash(a.creer({...o,vent:-4})),hash(a.creer({...o,vent:0})));assert.equal(hash(a.creer({...o,vent:4})),hash(a.creer({...o,vent:1})));
    const p=a.creer(o),q=a.creer(o);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,false,0,'',{}])assert.equal(hash(a.creer(o)),h);
});
