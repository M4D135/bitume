import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/triangle-avant.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/triangle-avant.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'triangle','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,require:interdit,
    document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste['triangle-avant'];
  const creer=o=>{ctx.o=o;try{return vm.runInContext("BITUME.poste['triangle-avant'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}};
  return {poste,creer,ctx};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k);const [a,b,d]=t.slice(0,3).map(x=>sub(x,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume extérieur');
  return comps.size;
}
function verifier(ps,niveau){
  assert.ok(ps.length>0&&ps.length<=14);
  const names=new Set(),mats=new Set([1.125,1.25,17,7.25]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-triangle-avant-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'triangle-avant');assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/Math.hypot(...f)>1e-8);}
      if(dot(t[3],t[4])<.99999)lisses++;
    }
    const count=volumes(p);if(p.nom.endsWith('bras-forges'))assert.equal(count,4);
  }
  assert.equal(total,niveau===1?248:2176);assert.ok(total<=(niveau===1?280:2200));assert.ok(lisses>0);
  for(const n of ['bras-forges','logements','axes-renforces','rotules','graisse'])assert.ok(names.has('poste-triangle-avant-'+n));
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(max[1]<=.29&&max[1]>=.28);
  assert.ok(max[0]-min[0]>=.40&&max[0]-min[0]<=.44);assert.ok(max[2]-min[2]>=.39&&max[2]-min[2]<=.43);
  const bras=ps.find(p=>p.nom.endsWith('bras-forges')).tri,n=niveau===1?4:12,r=niveau===1?2:5;
  const stride=2*n*(r-1)+2*(n-2);
  for(let k=0;k<4;k++){
    const a=[0,0,0],b=[0,0,0];for(let j=0;j<n;j++)for(let d=0;d<3;d++){
      a[d]+=bras[k*stride+j*2][0][d]/n;b[d]+=bras[k*stride+(r-2)*2*n+j*2][2][d]/n;
    }
    assert.ok(Math.abs(Math.hypot(...sub(a,b))-.4)<1e-10,'entraxe de bras 400 mm');
    assert.ok(Math.abs(a[1]-(k<2?.044:.244))<1e-10);
  }
}
test('triangle avant : module isolé, placement et limite 14 Ko',()=>{
  const {poste,ctx}=charger();assert.equal(typeof poste.creer,'function');assert.equal(Object.keys(ctx.BITUME.poste).length,2);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.30);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require|import|export)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('triangle avant : budget, volumes, normales et cotes LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('triangle avant : saisons et vent invariants, déterminisme entre VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    assert.equal(hash(b.creer(o)),ref);
  }
});
test('triangle avant : options invalides, variantes et créations indépendantes',()=>{
  const {creer}=charger();const h=hash(creer());
  for(const x of [null,undefined,0,false,'',{}])assert.equal(hash(creer(x)),h);
  for(const g of [NaN,Infinity,null,{},[]])assert.equal(hash(creer({graine:g})),h);
  for(const niveau of [0,1]){
    assert.notEqual(hash(creer({niveau,graine:1})),hash(creer({niveau,graine:2})));
    const p=creer({niveau}),q=creer({niveau}),ref=hash(q);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;
    assert.equal(hash(q),ref);assert.equal(hash(creer({niveau})),ref);
  }
});
