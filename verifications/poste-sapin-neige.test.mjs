import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/sapin-neige.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/sapin-neige.js'});
const seeds=[0,1,81,20261214,-17,0xffffffff,'alpes',''];
const seasons=['printemps','ete','automne','hiver'], budgets=[14000,3000,500];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
const hasSnow=p=>p.some(v=>v.nom.includes('-neige-')&&v.mat===7);
function load(){
  const forbidden=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:forbidden('Math.random')});
  const sentinel=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{sentinel},sentinel},Math:Object.freeze(math),Date:forbidden('Date'),fetch:forbidden('fetch'),Image:forbidden('Image'),require:forbidden('require'),performance:Object.freeze({now:forbidden('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.sentinel,sentinel);assert.equal(ctx.BITUME.poste.sentinel,sentinel);
  return {ctx,poste:ctx.BITUME.poste['sapin-neige'],create(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['sapin-neige'].creer(options)",ctx,{timeout:5000});}finally{delete ctx.options;}}};
}
// Vérifie fermeture, orientation cohérente des arêtes et volume signé positif
// pour CHAQUE composante, y compris les fuseaux et les paquets de neige.
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sign=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sign]);}
  }
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : sens opposés');}
  const comps=new Map();
  for(const [i,t] of piece.tri.entries()){const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;}
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verify(p,lod,rayon){
  assert.ok(p.length>0&&p.length<=14);assert.ok(count(p)<=budgets[lod]);
  assert.equal(new Set(p.map(v=>v.nom)).size,p.length);assert.ok(p.some(v=>v.nom.endsWith('-tronc')));assert.ok(p.some(v=>v.mat===27));
  let min=Infinity,max=-Infinity,r=0,smooth=0;
  for(const q of p){assert.match(q.nom,/^poste-sapin-neige-.+$/);assert.equal(q.groupe,'sapin-neige');assert.ok([7,26,27].includes(q.mat));
    assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(q.tri.length>0);
    for(const t of q.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12,q.nom+' : aire');
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/area>0,q.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))smooth++;
    }volumes(q);
  }
  assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(Math.abs(max-16)<1e-8,'hauteur 16 m');assert.ok(r<=rayon,'rayon de placement');assert.ok(r>2.9,'houppier étalé');assert.ok(smooth>0,'normales lissées');
}
test('registre autonome, placement et source bornée',()=>{
  const {ctx,poste,create}=load();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['sapin-neige','sentinel']);
  const p=poste.placement;assert.equal(p.raccord,0);assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random/);
  verify(create(),0,p.rayon);
});
for(const lod of [0,1,2])test('géométrie, normales, volumes, cotes et budget LOD '+lod,()=>{
  const {poste,create}=load();for(const graine of seeds)for(const neige of [false,true])verify(create({graine,niveau:lod,saison:'automne',neige,vent:neige?1:-1}),lod,poste.placement.rayon);
});
test('saisons persistantes, cônes dressés, neige et charge',()=>{
  const {create}=load();for(const niveau of [0,1,2]){
    const colors=seasons.map(saison=>hash(create({niveau,saison,neige:false}).filter(p=>p.mat===27).map(p=>p.couleur)));
    assert.equal(new Set(colors).size,4);assert.ok(hasSnow(create({niveau,saison:'hiver'})));assert.ok(!hasSnow(create({niveau,saison:'hiver',neige:false})));assert.ok(hasSnow(create({niveau,saison:'ete',neige:1})));assert.ok(!hasSnow(create({niveau,saison:'automne'})));
    const dry=create({niveau,neige:0}),partial=create({niveau,neige:.5}),full=create({niveau,neige:1});assert.ok(count(dry)<count(partial)&&count(partial)<count(full));
  }
  assert.ok(create({saison:'automne'}).some(p=>p.nom.endsWith('-cones')));assert.ok(!create({saison:'hiver'}).some(p=>p.nom.endsWith('-cones')));
});
test('déterminisme, valeurs hors domaine, vent, isolement des tableaux',()=>{
  const a=load(),b=load(),d=hash(a.create());assert.equal(hash(a.create({})),d);
  for(const o of [null,false,0,'sapin',{graine:NaN,niveau:Infinity,saison:'inconnue',neige:NaN,vent:NaN}])assert.equal(hash(a.create(o)),d);
  for(const niveau of [0,1,2]){const opts=Object.freeze({graine:'alpes',niveau,saison:'hiver',vent:.7,neige:.6}),p=a.create(opts),h=hash(p);
    a.create({graine:47,niveau});assert.equal(hash(a.create(opts)),h);assert.equal(hash(b.create(opts)),h);
    assert.notEqual(hash(a.create({...opts,vent:-.7})),h);assert.notEqual(hash(a.create({...opts,graine:'autre'})),h);
    p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.create(opts)),h);
  }
});
