import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='about-glissiere-d';
const source=readFileSync(new URL('../src/poste/about-glissiere-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/about-glissiere-d.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,569,20261214,-17,0x7fffffff,0xffffffff,'bitume','', 'glissière'];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math),temoin=Object.freeze({intact:true});
  Object.defineProperty(math,'random',{value:interdit});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,api:c.BITUME.poste[nom],creer(options){c.o=options;try{return vm.runInContext('BITUME.poste["about-glissiere-d"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=4&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisse=0;
  for(const p of pieces){assert.match(p.nom,/^poste-about-glissiere-d-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7.375,17,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
    }
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' dégénérescence');
    for(const q of t.slice(3))assert.ok(dot(f,q)/a>0,p.nom+' normale sortante');
    if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;
    }volumes(p);
  }
  assert.ok(n<=(niveau===0?2500:400));assert.ok(lisse>0);
  assert.ok(Math.abs(min[0]+2)<1e-8);assert.ok(max[0]>1.91&&max[0]<2.04);
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-.74)<1e-8);
  assert.ok(min[2]>=-.10&&max[2]<=.36);
  const lisseP=pieces.find(p=>p.nom.endsWith('-acier')),points=lisseP.tri.flatMap(t=>t.slice(0,3));
  const pied=points.filter(v=>v[0]>1.8);assert.ok(pied.some(v=>Math.abs(v[1])<1e-8));assert.ok(pied.every(v=>v[1]<.14));
  assert.ok(points.some(v=>v[0]>1.8&&v[2]>.18),'retour arrondi');
  assert.ok(noms.has('poste-'+nom+'-reflechissant'));
  return n;
}
test('registre autonome, placement et source bornée',()=>{
  const {c,api,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const p=api.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=2&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons inertes (acier), diversité et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:991,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.8})),h);
    }assert.equal(variantes.size,graines.length);
  }
  for(const graine of graines)assert.ok(verifier(a.creer({graine,niveau:1}),1)<verifier(a.creer({graine,niveau:0}),0));
});
test('options invalides et tableaux indépendants',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
