import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='portique-depart-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.25,7.375,16,17,23]);
const graines=[0,1,-17,518,20261214,0xffffffff,'départ',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),
    XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),
    performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const asset=ctx.BITUME.poste[nom];
  return {asset,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque solide par arêtes et volume signé, même si les normales
// sont disjointes au pli. Un anneau de casquette doit rester fermé.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const id=p=>{const key=JSON.stringify(p);if(!sommets.has(key))sommets.set(key,sommets.size);return sommets.get(key);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const adj=aretes.get(k);if(adj.length)parents[root(i)]=root(adj[0][0]);adj.push([i,a<b?1:-1]);
    }
  });
  for(const [k,adj] of aretes){assert.equal(adj.length,2,piece.nom+' arête '+k);assert.equal(adj[0][1]+adj[1][1],0,piece.nom+' sens');}
  const composantes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!composantes.has(k))composantes.set(k,{origine:tri[0],v:0});
    const c=composantes.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of composantes.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
  return composantes.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-portique-depart-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('-lentilles')||p.nom.endsWith('-visieres'))assert.equal(nb,5,p.nom+' cinq optiques distinctes');
  }
  assert.equal(total,niveau===0?5388:796);assert.ok(total<=(niveau===0?5500:800));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(min[2]+7)<1e-9&&Math.abs(max[2]-7)<1e-9);
  assert.ok(max[1]>5.8&&max[1]<6);assert.ok(min[0]>-1&&max[0]<.7);
  assert.ok(noms.has('poste-'+nom+'-cables'));assert.ok(noms.has('poste-'+nom+'-lentilles'));
  // Sous les feux, passage libre sur les 11,8 m centraux.
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[2])<5.9)assert.ok(v[1]>=4.54);
  return total;
}
test('module autonome, taille et placement',()=>{
  const {asset,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const placement=JSON.parse(JSON.stringify(asset.placement));
  assert.deepEqual(placement,{recul:[0,0],pas:1200,souplesse:0,rayon:7.1,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|Image|XMLHttpRequest|WebSocket|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('normales, volumes, cotes, cinq feux et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons, vent et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    for(const graine of graines){
      const options=Object.freeze({graine,niveau}),attendu=hash(a.creer(options));
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({graine,niveau,saison,vent:1})),attendu);
    }
    assert.ok(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size>1);
  }
  const defaut=hash(a.creer());for(const g of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine:g})),defaut);
  for(const o of [null,false,0,'portique'])assert.equal(hash(a.creer(o)),defaut);
  for(const niveau of ['1',NaN,Infinity,-1,2,null])assert.equal(hash(a.creer({niveau})),defaut);
});
test('créations indépendantes et LOD allégé',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
