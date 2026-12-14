import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='souche-moussue-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière','',...Array.from({length:24},(_,i)=>i*179+19)];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const poste=c.BITUME.poste[nom];
  return {poste,creer(options){c.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérification topologique globale : les matières partagent les arêtes du
// tronc (écorce, bois de bout, cernes), pas des volumes superposés artificiels.
function volumes(pieces){
  const tris=pieces.flatMap(p=>p.tri),edges=new Map(),vertices=new Map();
  const parent=tris.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=p.map(v=>Math.round(v*1e9)).join(',');if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  tris.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,'arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,'orientation '+k);}
  const v=new Map();tris.forEach(([a,b,c],i)=>{const k=root(i);v.set(k,(v.get(k)||0)+dot(a,cross(b,c))/6);});
  for(const x of v.values())assert.ok(x>0,'volume orienté vers extérieur : '+x);
}
function verifier(pieces,niveau,seed){
  const msg=`LOD ${niveau}, graine ${seed}`,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.ok(pieces.length>0&&pieces.length<=14,msg);const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),msg+' NaN/Inf');
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}assert.ok(Math.hypot(v[0],v[2])<=.57+1e-8,msg+' rayon');}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,msg+' normale');
    }const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);
      assert.ok(area>1e-12,msg+' triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(face,n)/area>0,msg+' normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
    }
  }
  assert.ok(total<=(niveau===0?2200:350),msg+' budget '+total);assert.ok(lisses>0);
  for(const k of ['ecorce','cernes','fente','mousse'])assert.ok(noms.has('poste-'+nom+'-'+k),msg+' manque '+k);
  assert.ok(Math.abs(min[1])<1e-9,msg+' sol');assert.ok(max[1]>=.55&&max[1]<=.65,msg+' hauteur '+max[1]);
  assert.ok(max[0]-min[0]>.4&&max[2]-min[2]>.37,msg+' diamètre');volumes(pieces);return total;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:document|window|fetch|require|XMLHttpRequest)\b/);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[0]<=p.recul[1]&&p.pas>0&&p.rayon===.57);assert.equal(p.raccord,0);assert.equal(p.souplesse,0);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, budget, topologie, cotes LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,graine);
});
test('déterminisme, variabilité, saison et stabilité inter-VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of [0,46,-17,'lisière','']){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);}
    const saisons=['printemps','ete','automne','hiver'].map(saison=>a.creer({graine:46,niveau,saison}));
    assert.equal(new Set(saisons.map(hash)).size,4);for(const p of saisons){verifier(p,niveau,46);assert.equal(hash(p.map(x=>x.tri)),hash(saisons[0].map(x=>x.tri)));}
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
  }
});
test('repli des options invalides et indépendance des tableaux',()=>{
  const {creer}=charger(),ref=hash(creer());for(const o of [null,false,0,'invalide',{}, {graine:NaN},{graine:Infinity},{saison:'invalide'},{niveau:'1'}])assert.equal(hash(creer(o)),ref);
  const a=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(creer()),ref);
});
