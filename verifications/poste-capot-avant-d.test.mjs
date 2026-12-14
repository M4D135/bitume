import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='capot-avant-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'capot',''];
function charger(){
  const interdit=()=>{throw new Error('dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["capot-avant-d"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),s=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const composants=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const q=composants.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composants.values())assert.ok(q.v>0,p.nom+' volume positif');
  return composants.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=6);
  const noms=new Set(),mats=new Set([16,7.375,7,1.125,18.125]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle non degenere');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/aire>1e-8,p.nom+' normale sortante');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('attaches-rapides')||p.nom.endsWith('rondelles-noircies')||p.nom.endsWith('fentes-attaches'))assert.equal(nb,4);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?800:5000));
  assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-9);assert.ok(Math.abs(max[2]-min[2]-.63)<1e-9);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.19&&max[1]<.26);
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  for(const x of [poste.placement.pas,poste.placement.rayon,...poste.placement.recul])assert.ok(Number.isFinite(x)&&x>=0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('maillage fermé, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, diversité, saisons sans effet sur la carrosserie',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));h.push(ref);a.creer({graine:87,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.8})),ref);
    }assert.equal(new Set(h).size,graines.length);
  }
});
test('repli des options invalides et indépendance des tableaux',()=>{
  const {creer}=charger(),ref=hash(creer());for(const o of [null,false,{},NaN,{graine:NaN},{graine:Infinity},{niveau:NaN},{niveau:'1'}])assert.equal(hash(creer(o)),ref);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
