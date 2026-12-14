import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='parapet-pierre';
const source=readFileSync(new URL('../src/poste/parapet-pierre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/parapet-pierre.js'});
const graines=[0,1,103,20261214,-17,0x7fffffff,0xffffffff,'calcaire','parapet',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste[nom],creer(options){
    contexte.o=options;
    try{return vm.runInContext('BITUME.poste["parapet-pierre"].creer(o)',contexte,{timeout:2000});}
    finally{delete contexte.o;}
  }};
}
// Vérifier les arêtes géométriques et le volume orienté de chaque composante.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(vertex);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const comps=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!comps.has(k))comps.set(k,{o:tri[0],v:0});
    const c=comps.get(k),[a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-parapet-pierre-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([23,27,18.125].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');for(const v of t.slice(3))assert.ok(dot(f,v)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(mats.has(23)&&mats.has(27));assert.ok(lisses>0);assert.ok(n<=(niveau===0?5200:500),String(n));
  assert.ok(noms.has('poste-parapet-pierre-chaperon'));assert.ok(noms.has('poste-parapet-pierre-joint'));
  assert.ok(Math.abs(min[0]+2)<1e-6&&Math.abs(max[0]-2)<1e-6,JSON.stringify([min,max]));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=.81&&max[1]<1.05);assert.ok(min[2]>=-.49&&max[2]<=.49);assert.ok(max[2]-min[2]>=.55);
  return n;
}
test('registre autonome, taille et placement raccordable',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[.35,1.3],pas:4,souplesse:0,rayon:2.08,raccord:4});
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons : végétation variable, minéral invariant',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=saisons.map(saison=>creer({graine:103,niveau,saison}));p.forEach(a=>verifier(a,niveau));
    const mineral=p.map(a=>hash(a.filter(q=>q.mat!==27)));assert.equal(new Set(mineral).size,1);
    assert.equal(new Set(p.map(a=>hash(a.filter(q=>q.mat===27)))).size,4);
    assert.equal(hash(p[2]),hash(creer({graine:103,niveau})));
  }
});
test('déterminisme, diversité, indépendance entre appels et VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=hash(p);hashes.add(h);a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hashes.size,graines.length);
  }
});
test('options invalides : repli déterministe et réduction du LOD',()=>{
  const {creer}=charger(),def=hash(creer());for(const o of [null,false,0,'',{}])assert.equal(hash(creer(o)),def);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),def);for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);assert.equal(hash(creer({saison:'inconnue'})),def);
  for(const graine of graines){const n=creer({graine,niveau:0}).reduce((a,p)=>a+p.tri.length,0),m=creer({graine,niveau:1}).reduce((a,p)=>a+p.tri.length,0);assert.ok(m<n);}
});
