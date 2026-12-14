import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='balises-virage';
const source=readFileSync(new URL('../src/poste/balises-virage.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/balises-virage.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,2,93,-17,0xffffffff,20261214,'virage','',NaN,Infinity];
const variantes=['propre','sale','tordu'];
const mats=new Set([1.125,1.25,7,7.375,17,18.125]);
const compte=p=>p.reduce((s,a)=>s+a.tri.length,0);
function charger(){const interdit=n=>()=>{throw Error('interdit '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('timer')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});const module=c.BITUME.poste[nom];
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {module,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["balises-virage"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};}
// Vérifie la fermeture et le volume signé de chaque composante, y compris les
// films et fixations, sans confondre deux primitives d'une même matière.
function volumes(piece){const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);}}
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const sums=new Map();for(const [i,t] of piece.tri.entries()){const r=root(i);if(!sums.has(r))sums.set(r,[t[0],0]);const a=sums.get(r),v=t.slice(0,3).map(p=>sub(p,a[0]));a[1]+=dot(v[0],cross(v[1],v[2]))/6;}
  for(const [,v] of sums.values())assert.ok(v>0,piece.nom+' volume positif');}
function verifier(pieces,niveau,variante){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let minY=Infinity,maxY=-Infinity,maxR=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-balises-virage-.+/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-7,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);maxR=Math.max(maxR,Math.hypot(v[0],v[2]));}}
    volumes(p);}
  for(const s of ['galvanise','tole','blanc','rouge'])assert.ok(noms.has('poste-'+nom+'-'+s));
  assert.ok(compte(pieces)<=(niveau?250:2200));assert.ok(Math.abs(minY)<1e-9);assert.ok(maxY>=1.55&&maxY<1.73);assert.ok(maxR<=1.04);
  if(!niveau)assert.ok(lisses>0);const blanc=pieces.find(p=>p.nom.endsWith('-blanc')),z=blanc.tri.flatMap(t=>t.slice(0,3).map(v=>v[2]));
  assert.ok(Math.abs(Math.max(...z)-Math.min(...z)-(variante==='sale'?1.308:1.748))<1e-8);
  if(variante!=='propre'&&!niveau)assert.ok(noms.has('poste-'+nom+'-poussiere'));
  return compte(pieces);}

test('module autonome, taille et placement',()=>{const {module,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=module.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon===1.04&&p.souplesse===0&&p.raccord===0);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budgets LOD '+niveau,()=>{const {creer}=charger();for(const variante of variantes)for(const graine of graines)for(const sens of [1,-1])verifier(creer({niveau,variante,graine,sens}),niveau,variante);});
test('variantes et LOD préservent les silhouettes et les deux couleurs',()=>{const {creer}=charger();for(const [i,variante] of variantes.entries()){
  const a=creer({graine:93,variante}),b=creer({graine:93,variante,niveau:1});assert.equal(hash(a),hash(creer({graine:93,variante:i})));assert.ok(compte(b)<compte(a));
  const rouge=p=>p.find(x=>x.nom.endsWith('-rouge')).tri.length;assert.equal(rouge(a),rouge(b));assert.equal(rouge(a),i===1?40:60);}
  assert.equal(new Set(variantes.map(variante=>hash(creer({graine:93,variante})))).size,3);});
test('déterminisme, saisons sans effet, options et tableaux indépendants',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const variante of variantes){
  const o=Object.freeze({graine:'virage',niveau,variante,sens:-1}),p=a.creer(o),h=hash(p);a.creer({graine:4,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);}});
