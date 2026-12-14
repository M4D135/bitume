import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='portique-depart-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,425,20261214,-17,0xffffffff,'départ',''];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste[nom],creer(options){contexte.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie chaque composante fermée par arêtes et volume signé.
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' sens '+k);}
  const comps=new Map();piece.tri.forEach((tri,i)=>{const k=root(i),c=comps.get(k)||{o:tri[0],v:0};
    const [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;comps.set(k,c);});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0,feux=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const count=volumes(p);if(p.nom.endsWith('-lentilles')){feux=count;
      for(const t of p.tri)for(const v of t.slice(0,3)){assert.ok(v[0]<-.45&&v[1]>4.7&&v[1]<5.2&&Math.abs(v[2])<1.7);}}
  }
  assert.equal(feux,5);assert.ok(noms.has('poste-'+nom+'-cables'));assert.ok(lisses>0);
  assert.ok(total<=(niveau===1?800:5500));assert.ok(total>400);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[2]-min[2]-14)<1e-9);assert.ok(max[1]>6.15&&max[1]<6.35);assert.ok(max[0]-min[0]<1.6);
  // Sous le passage central, aucun support ne touche le sol ni la voie.
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[2])<5.9)assert.ok(v[1]>4.65);
  return total;
}
test('registre, taille et placement',()=>{const {contexte,poste,creer}=charger();assert.equal(Object.keys(contexte.BITUME.poste).sort().join(','),nom+',temoin');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=7);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cinq feux, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité des graines, saisons stables et LOD réduit',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));variantes.add(ref);a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
  assert.equal(variantes.size,graines.length);}
  const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);assert.ok(compter(a.creer({niveau:1}))<compter(a.creer()));});
test('entrées hors domaine et tableaux indépendants',()=>{const {creer}=charger();const ref=hash(creer());for(const o of [undefined,null,false,0,'',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),ref);
  const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);});
