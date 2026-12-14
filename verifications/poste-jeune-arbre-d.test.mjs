import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='jeune-arbre-d', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,q)=>s+q.tri.length,0);
const graines=[0,1,546,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'], budgets=[14000,3000,500];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["jeune-arbre-d"].creer(o)',ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const map=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i),ids=[];
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!map.has(k))map.set(k,map.size);return map.get(k);});ids.push(v);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[0,0,i]);const e=edges.get(k);e[0]++;e[1]+=sens;parent[root(i)]=root(e[2]);}
  }
  for(const [n,s] of edges.values()){assert.equal(n,2,piece.nom+' arête fermée');assert.equal(s,0,piece.nom+' orientation');}
  const components=new Map();
  piece.tri.forEach((t,i)=>{const r=root(i);if(!components.has(r))components.set(r,{o:t[0],v:0});const q=components.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of components.values())assert.ok(v>1e-13,piece.nom+' volume positif');
  return components.size;
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let minY=Infinity,maxY=-Infinity,r=0,lisses=0,tiges=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-jeune-arbre-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-tronc'))tiges=n;
  }
  assert.equal(tiges,3,'trois tiges fermées distinctes');assert.ok(lisses>0);
  assert.ok(total(pieces)<=budgets[niveau]);assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=3.88&&maxY<=4.16,'hauteur '+maxY);
  assert.ok(r<=placement.rayon,'rayon '+r);if(saison!=='hiver')assert.ok(pieces.some(p=>p.mat===27));
}
test('enveloppe autonome, taille et placement',()=>{
  const {poste,creer}=charger(),p=poste.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity})));
});
for(const niveau of [0,1,2])test('géométrie, volumes, normales et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau,vent:graine===1?-1:1}),niveau,'automne',poste.placement);
  for(const saison of saisons)verifier(creer({graine:546,niveau,saison}),niveau,saison,poste.placement);
});
test('quatre saisons, feuillage hivernal raréfié, bois conservé et LOD décroissants',()=>{
  const {creer}=charger();for(const niveau of [0,1,2]){
    const p=saisons.map(saison=>creer({graine:546,niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);
    const troncs=p.map(q=>hash(q.find(v=>v.nom.endsWith('-tronc'))));assert.equal(new Set(troncs).size,1);
    const feuilles=q=>total(q.filter(x=>x.nom.includes('-feuilles-')));assert.ok(feuilles(p[3])<feuilles(p[2])*.3);
  }
  const n=[0,1,2].map(niveau=>total(creer({niveau})));assert.ok(n[0]>n[1]&&n[1]>n[2]);
});
test('déterminisme, vent et graines, options non modifiées et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.5}),p=a.creer(o),h=hash(p);
    a.creer({graine:1,niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:-.5})),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
