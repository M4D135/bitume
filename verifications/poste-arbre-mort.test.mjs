import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/arbre-mort.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/arbre-mort.js'});
const graines=[0,1,89,20261214,-17,0x7fffffff,0xffffffff,'chandelle','bois mort',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},setTimeout:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['arbre-mort','temoin']);
  const poste=ctx.BITUME.poste['arbre-mort'];
  return {placement:poste.placement,creer:options=>{ctx.options=options;try{return vm.runInContext("BITUME.poste['arbre-mort'].creer(options)",ctx,{timeout:4000});}finally{delete ctx.options;}}};
}
// Les teintes et le bois de cœur partagent les arêtes d'un même volume.
function volumes(triangles){
  const ids=new Map(),edges=new Map(),parent=triangles.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  triangles.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,'arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,'orientation '+k);}
  const comps=new Map();triangles.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});
    const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),triangles=[];
  let min=Infinity,max=-Infinity,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-arbre-mort-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'arbre-mort');assert.ok([26,27,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,'triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);}
      triangles.push(t);}}
  assert.ok(noms.has('poste-arbre-mort-tronc'));assert.ok(pieces.some(p=>p.mat===27));
  if(niveau<2)assert.ok(noms.has('poste-arbre-mort-coeur'));
  assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-8,'sol '+min);assert.ok(Math.abs(max-11)<1e-8,'hauteur '+max);
  assert.ok(triangles.length<=[14000,3000,500][niveau]);volumes(triangles);return triangles.length;
}
test('registre, taille et placement',()=>{const {placement:p}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);});
for(const n of [0,1,2])test('géométrie, cotes, normales et budget LOD '+n,()=>{const {creer,placement}=charger();
  for(const graine of graines)verifier(creer({graine,niveau:n}),n,placement.rayon);});
test('saisons : lierre persistant, couleurs distinctes, bois inchangé',()=>{const {creer}=charger();for(const n of [0,1,2]){
  const a=saisons.map(saison=>creer({graine:89,niveau:n,saison}));
  assert.equal(new Set(a.map(p=>hash(p.filter(x=>x.mat!==27)))).size,1);
  assert.equal(new Set(a.map(p=>hash(p.filter(x=>x.mat===27)))).size,4);
  assert.equal(hash(a[2]),hash(creer({graine:89,niveau:n})));}});
test('déterminisme, diversité des graines, repli et absence de partage mutable',()=>{const a=charger(),b=charger();
  for(const n of [0,1,2]){const opts=Object.freeze({graine:89,niveau:n,vent:.6,saison:'hiver'}),p=a.creer(opts),h=hash(p);
    a.creer({graine:12,niveau:2-n});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);
    p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(opts)),h);
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau:n})))).size,graines.length);}
  const def=hash(a.creer());for(const o of [null,NaN,{},false,{graine:NaN},{niveau:Infinity},{saison:'inconnue'},{vent:NaN}])assert.equal(hash(a.creer(o)),def);});
