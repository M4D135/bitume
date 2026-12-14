import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/biax-carbone.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/biax-carbone.js'});
const nom='biax-carbone', graines=[0,1,46,-17,0xffffffff,20261214,'carbone',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const forbidden=()=>{throw new Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:forbidden});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:forbidden,
    performance:{now:forbidden},fetch:forbidden,XMLHttpRequest:forbidden,Image:forbidden,WebSocket:forbidden,
    require:forbidden,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const api=ctx.BITUME.poste[nom];
  assert.equal(typeof api.creer,'function');
  return {ctx,api,creer(o){ctx.opts=o;try{return vm.runInContext("BITUME.poste['biax-carbone'].creer(opts)",ctx,{timeout:2000});}finally{delete ctx.opts;}}};
}
function volumes(p){
  const vertices=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function vertex(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  p.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(vertex);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();
  p.tri.forEach((t,i)=>{
    const id=root(i);if(!comps.has(id))comps.set(id,{origin:t[0],v:0});
    const c=comps.get(id),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.origin));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>1e-10,p.nom+' volume positif');
  return comps.size;
}
function bounds(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=5&&pieces.length<=14);
  const names=new Set();let count=0,smooth=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-biax-carbone-.+$/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([7.125,7.375,1.125,1.25].includes(p.mat));
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    if(p.mat===7.125)assert.ok(p.couleur.every(v=>v<.04),'carbone noir linéaire');
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...face);assert.ok(area>1e-12);
      for(const n of t.slice(3)){near(Math.hypot(...n),1,1e-6);assert.ok(dot(face,n)/area>1e-8,p.nom+' normale sortante');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }
    const n=volumes(p);
    if(p.nom.endsWith('bras-tresses')||p.nom.endsWith('paliers-carbone'))assert.equal(n,2,'deux branches ou deux paliers');
    if(p.nom.endsWith('mono-boule'))assert.equal(n,1,'une seule boule');
  }
  assert.ok(smooth>0);assert.equal(count,niveau===0?2688:344);assert.ok(count<=(niveau===0?2800:350));
  const all=bounds(pieces);near(all.min[1],0);assert.ok(all.max[1]<.08&&all.min[0]>=-.18&&all.max[0]<=.18&&all.min[2]>=-.032&&all.max[2]<.54);
  const par=s=>pieces.find(p=>p.nom.endsWith(s));
  const piv=bounds([par('paliers-carbone')]),b=bounds([par('mono-boule')]);
  near((piv.min[2]+piv.max[2])/2,0);near((b.min[2]+b.max[2])/2,.5);
  near((b.min[2]+b.max[2]-piv.min[2]-piv.max[2])/2,.5);
  near(b.max[1]-b.min[1],.044);near((b.min[0]+b.max[0])/2,0);
  assert.equal(par('bras-tresses').mat,7.125);assert.equal(par('oeil-carbone').mat,7.125);assert.equal(par('mono-boule').mat,1.25);
}
test('registre autonome, placement et source bornée',()=>{
  const {ctx,api}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  const p=api.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.54&&p.souplesse===0&&p.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons et vent sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('replis hors domaine et indépendance des tableaux',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [null,undefined,{},false,42,'',[]])assert.equal(hash(creer(o)),def);
  for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,undefined,NaN,Infinity,-1,2,'1'])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
