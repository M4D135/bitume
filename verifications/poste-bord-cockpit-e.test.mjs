import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-cockpit-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {ctx,poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// La coque et les rivets sont fermés par continuité entre matières, sans faces
// superposées sous la peinture : agréger les morceaux avant contrôle topologique.
function volumes(tris){
  const pts=new Map(),edges=new Map(),parents=tris.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  tris.forEach((tr,i)=>{
    const v=tr.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
      if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,'arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,'arête orientée '+k);}
  const cs=new Map();
  tris.forEach((tr,i)=>{const k=root(i);if(!cs.has(k))cs.set(k,{o:tr[0],v:0});const c=cs.get(k),[a,b,d]=tr.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of cs.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  return cs.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=4);
  const names=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],shell=[],rivets=[];
  let count=0,smooth=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-bord-cockpit-e-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,1.125,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    count+=p.tri.length;
    for(const tr of p.tri){
      assert.equal(tr.length,6);
      tr.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3)v.forEach((x,j)=>{lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);});
      const f=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle non dégénéré');
      for(const n of tr.slice(3))assert.ok(dot(f,n)/a>1e-8,'normale extérieure');
      if(tr[3].some((x,i)=>Math.abs(x-tr[4][i])>1e-5))smooth++;
      (p.nom.endsWith('rivets')||p.nom.endsWith('collerettes')?rivets:shell).push(tr);
    }
  }
  assert.ok(smooth>0);assert.ok(count<=(niveau===1?350:2250));assert.equal(volumes(shell),1);assert.equal(volumes(rivets),24);
  for(const suffix of ['coque','bande','jonc-roule','rivets'])assert.ok(names.has('poste-'+nom+'-'+suffix));
  assert.ok(Math.abs(lo[1])<1e-9);assert.ok(hi[1]>.13&&hi[1]<.15);
  assert.ok(hi[0]-lo[0]>1.12&&hi[0]-lo[0]<1.15);assert.ok(hi[2]-lo[2]>.85&&hi[2]-lo[2]<1.00);
  assert.ok(Math.abs(hi[2]+lo[2])<1e-9);return count;
}
test('registre, placement et source autonome',()=>{
  const {ctx,poste,creer}=charger();assert.equal(Object.keys(ctx.BITUME.poste).length,2);
  assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.72);assert.ok(poste.placement.recul.every(Number.isFinite));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
  assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b/);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, 24 rivets, normales et demi-budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau?346:2218);
});
test('déterminisme, indépendance des appels et graines invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));
    for(const graine of [NaN,Infinity,null,{},undefined])assert.equal(hash(a.creer({niveau,graine})),hash(a.creer({niveau})));
  }
});
test('saisons et vent sans effet sur la carrosserie, tableaux indépendants',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const o={graine:46,niveau},h=hash(creer(o));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({...o,saison,vent:1})),h);
    const p=creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(creer(o)),h);
  }
});
