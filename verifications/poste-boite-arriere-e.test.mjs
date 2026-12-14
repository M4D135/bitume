import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='boite-arriere-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,'magnésium','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:c.BITUME.poste[nom],creer(options){c.options=options;try{return vm.runInContext('BITUME.poste["boite-arriere-e"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){
  const edges=new Map(),points=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const index=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(index);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const parts=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!parts.has(k))parts.set(k,{o:t[0],v:0});const p=parts.get(k);const [a,b,c]=t.slice(0,3).map(x=>sub(x,p.o));p.v+=dot(a,cross(b,c))/6;});
  for(const p of parts.values())assert.ok(p.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-boite-arriere-e-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' dégénérescence');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.equal(total,niveau===0?2956:436);assert.ok(total<=(niveau===0?3000:450));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+.275)<1e-9&&Math.abs(max[0]-.275)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>=.29&&max[1]<=.32);assert.ok(min[2]<-.39&&min[2]>=-.43&&max[2]>.39&&max[2]<=.43);
  for(const n of ['carter','couvercles','nervures','acier','soufflets','triangles','ancrages'])assert.ok(noms.has('poste-'+nom+'-'+n));
  if(niveau===0){assert.ok(noms.has('poste-'+nom+'-vis'));assert.ok(noms.has('poste-'+nom+'-bouchons'));}
  const t=pieces.find(p=>p.nom.endsWith('-triangles')).tri;assert.equal(t.length,niveau===0?224:64);
}
test('module autonome, taille et placement',()=>{const {poste}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]<=p.recul[1]&&p.pas>0&&p.souplesse===0&&p.rayon>=.43&&p.raccord===0);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons et vent sans effet mécanique',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine});const attendu=hash(a.creer(o));a.creer({niveau:1-niveau,graine:77});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),attendu);}assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));});
test('repli, appels isolés et pas de partage mutable',()=>{const {creer}=charger();const h=hash(creer());for(const o of [null,false,{},NaN,{niveau:'1'},{niveau:2},{graine:NaN}])assert.equal(hash(creer(o)),h);const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
