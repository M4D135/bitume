import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/mesa.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mesa.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,144,20261214,-17,0x7fffffff,0xffffffff,'mesa','grès',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['mesa','temoin']);
  return {placement:contexte.BITUME.poste.mesa.placement,creer(options){contexte.options=options;
    try{return vm.runInContext('BITUME.poste.mesa.creer(options)',contexte,{timeout:3000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau,placement){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  const edges=new Map(),vertices=new Map(),parents=[],volumes=[];let total=0,lisses=0;
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  assert.ok(pieces.length>=6&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-mesa-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'mesa');assert.equal(p.mat,23);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){const i=total++;parents.push(i);assert.equal(t.length,6);
      for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);
      assert.ok(area>1e-10);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(face,n)/area>0);}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const q of [a,b,c]){assert.ok(Math.hypot(q[0],q[2])<=placement.rayon+1e-6);for(let j=0;j<3;j++){min[j]=Math.min(min[j],q[j]);max[j]=Math.max(max[j],q[j]);}}
      const ids=[a,b,c].map(id);for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);}
      volumes.push(dot(a,cross(b,c))/6);
    }
  }
  // La falaise est une enveloppe continue multimatériau : fermeture vérifiée sur l'union des pièces.
  for(const e of edges.values()){assert.equal(e.length,2);assert.equal(e[0][1]+e[1][1],0);}
  const comp=new Map();volumes.forEach((v,i)=>{const k=root(i);comp.set(k,(comp.get(k)||0)+v);});
  assert.ok(comp.size>=10);for(const v of comp.values())assert.ok(v>0,'volume orienté vers extérieur');
  assert.ok(total<=(niveau===0?10000:1300));assert.ok(lisses>total/2);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-35)<1e-8);
  assert.ok(Math.abs(max[2]-min[2]-60)<1e-8);assert.ok(max[0]-min[0]>35&&max[0]-min[0]<=65);
  return total;
}
test('mesa : registre autonome, contrat, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=placement.rayon&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>=2*placement.rayon);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|Image)\b/);
  verifier(creer(),0,placement);
});
for(const niveau of [0,1])test('mesa : enveloppes, normales, cotes et budget LOD '+niveau,()=>{
  const {placement,creer}=charger();const signatures=new Set();
  for(const graine of graines){const p=creer({graine,niveau});verifier(p,niveau,placement);signatures.add(hash(p));}
  assert.equal(signatures.size,graines.length);
});
test('mesa : déterminisme, saisons minérales, options invalides et LOD',()=>{
  const a=charger(),b=charger();assert.equal(hash(a.creer()),hash(a.creer({})));const def=hash(a.creer());
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),def);
  for(const niveau of [0,1]){const opts=Object.freeze({graine:144,niveau});const ref=hash(a.creer(opts));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison,vent:.9})),ref);
    a.creer({graine:23,niveau:1-niveau});assert.equal(hash(a.creer(opts)),ref);assert.equal(hash(b.creer(opts)),ref);
    const p=a.creer(opts);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(opts)),ref);
  }
  assert.ok(a.creer({niveau:1}).reduce((n,p)=>n+p.tri.length,0)<a.creer({niveau:0}).reduce((n,p)=>n+p.tri.length,0));
});
