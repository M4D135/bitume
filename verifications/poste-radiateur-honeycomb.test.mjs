import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='radiateur-honeycomb';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,143,20261214,0xffffffff,'radiateur',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste[nom];
  return {module,ctx,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["radiateur-honeycomb"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function topologie(p){
  const points=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  p.tri.forEach((t,index)=>{
    const ids=t.slice(0,3).map(id);
    for(let i=0;i<3;i++){
      const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(index)]=root(e[0][0]);
      e.push([index,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const vols=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{o:t[0],v:0});const q=vols.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vols.values())assert.ok(q.v>0,p.nom+' volume extérieur');
  return {euler:points.size-edges.size+p.tri.length,composantes:vols.size};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisse=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-radiateur-honeycomb-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,7].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((x,j)=>{lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);});
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisse++;
    }
    const topo=topologie(p);
    if(p.nom.endsWith('nid-abeille')){assert.equal(topo.composantes,1);assert.equal(topo.euler,2-2*(niveau?6:66),'vrais trous traversants');}
  }
  assert.equal(total,niveau?348:2788);assert.ok(total<=(niveau?350:2800));
  assert.ok(Math.abs(lo[1])<1e-9&&Math.abs(hi[1]-.4)<1e-9);
  assert.ok(Math.abs(lo[2]+.4)<1e-9&&Math.abs(hi[2]-.4)<1e-9);
  assert.ok(Math.abs(lo[0]+.08)<1e-9&&Math.abs(hi[0]-(niveau?.06:.066))<1e-9);
  if(!niveau)assert.ok(lisse>0,'normales interpolées des congés');
}
test('radiateur : registre, placement, autonomie et taille',()=>{
  const {module,ctx,creer}=charger();assert.equal(typeof module.creer,'function');assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const p=module.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>=.4&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('radiateur : cotes, normales, volumes, alvéoles et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('radiateur : saisons neutres, déterminisme entre VM et variation de graine',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.equal(hashes.size,graines.length);
  }
});
test('radiateur : défauts sûrs et tableaux indépendants',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [null,false,undefined,{},42,'x',{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
