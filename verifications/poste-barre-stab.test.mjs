import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/barre-stab.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const contexte=vm.createContext({BITUME:{poste:{temoin:42}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,42);
  assert.equal(Object.keys(contexte.BITUME.poste).length,2);
  return contexte.BITUME.poste['barre-stab'];
}
function volumes(p){
  const aretes=new Map(), parent=p.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  for(const [i,t] of p.tri.entries())for(let j=0;j<3;j++){
    const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]);
    const k=a<b?a+'|'+b:b+'|'+a, s=a<b?1:-1;
    if(!aretes.has(k))aretes.set(k,[]);
    const l=aretes.get(k);if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,s]);
  }
  for(const l of aretes.values()){assert.equal(l.length,2,p.nom+' arête ouverte');assert.equal(l[0][1]+l[1][1],0,p.nom+' orientation');}
  const v=new Map();
  for(const [i,t] of p.tri.entries()){
    const r=root(i);v.set(r,(v.get(r)||0)+dot(t[0],cross(t[1],t[2]))/6);
  }
  for(const x of v.values())assert.ok(x>0,p.nom+' volume positif');
}
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const noms=new Set(), mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-barre-stab-/);assert.equal(p.groupe,'barre-stab');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    total+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3)){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');}
      if(dot(t[3],t[4])<.99999)lisses++;
    }
    volumes(p);
  }
  assert.ok(total<=(niveau===1?220:1800));assert.ok(lisses>0);
  const pts=pieces.flatMap(points), min=i=>Math.min(...pts.map(p=>p[i])),max=i=>Math.max(...pts.map(p=>p[i]));
  proche(min(2),-.70);proche(max(2),.70);proche(min(1),0);assert.ok(max(1)<.15);
  const acier=pieces.find(p=>p.nom.endsWith('acier-trempe'));
  const coupe=points(acier).filter(p=>Math.abs(p[2]-.59)<1e-8);
  assert.ok(coupe.length>0);for(const p of coupe)proche(Math.hypot(p[0]+.12,p[1]-.11),.01,1e-7);
  const pu=pieces.find(p=>p.nom.endsWith('silent-blocs'));assert.ok(pu.couleur[0]>pu.couleur[1]&&pu.couleur[1]>.4&&pu.couleur[2]<.03);
  for(const z of [-.39,.39]){const p=points(pu).filter(p=>Math.abs(p[2]-z)<.03);assert.ok(p.length>0);for(const q of p)assert.ok(Math.hypot(q[0]+.12,q[1]-.11)>=.01-1e-8);}
  const tiges=points(pieces.find(p=>p.nom.endsWith('biellettes')));
  for(const s of [-1,1]){const p=tiges.filter(p=>s*p[2]>0);proche(Math.min(...p.map(v=>v[1])),0);proche(Math.max(...p.map(v=>v[1])),.12);}
  return total;
}
test('enveloppe autonome, placement et taille du module',()=>{
  const p=charger(), a=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(a.recul.length===2&&a.recul.every(Number.isFinite)&&a.pas>0&&a.rayon>=.70&&a.souplesse===0&&a.raccord===0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|XMLHttpRequest|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,46,-17,0xffffffff,'acier',NaN,Infinity,null])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent inertes, options invalides',()=>{
  const p=charger(), q=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:176,niveau});const ref=hash(p.creer(o));
    assert.notEqual(hash(p.creer({graine:177,niveau})),ref);
    for(const saison of ['printemps','ete','automne','hiver',null])assert.equal(hash(p.creer({...o,saison,vent:99})),ref);
    assert.equal(hash(q.creer(o)),ref);assert.equal(hash(p.creer(o)),ref);
    const a=p.creer(o);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(p.creer(o)),ref);
  }
  const ref=hash(p.creer());for(const o of [null,{},false,{graine:NaN},{niveau:'1'},{niveau:NaN}])assert.equal(hash(p.creer(o)),ref);
});
