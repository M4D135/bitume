import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='fougere-rousse-a',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,273,-17,0xffffffff,20261214,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const math=Object.create(Math),interdit=()=>{throw new Error('dépendance interdite');};
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const verts=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!verts.has(k))verts.set(k,verts.size);return verts.get(k);}
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' sens');}
  const vol=new Map();piece.tri.forEach((tr,i)=>{const k=root(i),v=vol.get(k)||{o:tr[0],s:0};const [a,b,c]=tr.slice(0,3).map(p=>sub(p,v.o));v.s+=dot(a,cross(b,c))/6;vol.set(k,v);});
  for(const v of vol.values())assert.ok(v.s>1e-14,piece.nom+' volume '+v.s);
  return vol.size;
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,r=0,lisses=0,frondes=0;const noms=new Set();
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}for(const v of tr.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}const f=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const n of tr.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0);}if(tr[3].some((v,i)=>Math.abs(v-tr[4][i])>1e-6))lisses++;}
    const n=volumes(p);if(p.nom.endsWith('-rachis'))frondes=n;
  }
  assert.equal(total,niveau===0?2400:340);assert.ok(total<=(niveau===0?2400:350));assert.equal(frondes,10);assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-8);assert.ok(Math.abs(max-.8)<1e-8);assert.ok(r<=rayon+1e-8);
}
test('module autonome, taille, placement et repli',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  const h=hash(creer());for(const o of [null,{},false,{graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity},{saison:'automne'}])assert.equal(hash(creer(o)),h);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{
  const {placement,creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,placement.rayon);
});
test('déterminisme, vent, saison et variations de graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.3});const h=hash(a.creer(opts));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);assert.equal(new Set(saisons.map(saison=>hash(a.creer({...opts,saison})))).size,4);assert.notEqual(hash(a.creer({...opts,vent:-.3})),h);const p=a.creer(opts);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(opts)),h);}
});
