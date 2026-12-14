import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='capot-avant-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('API interdite');},math=Object.create(Math),temoin={};
  Object.defineProperty(math,'random',{value:interdit});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,document:undefined,window:undefined,require:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
// Vérifie la fermeture, les arêtes orientées et le volume de chaque composante.
// La coque est une surface unique peinte en deux couleurs : on réunit sa livrée.
function volumes(tris,nombre){const edges=new Map(),vertices=new Map(),parent=tris.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function index(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  tris.forEach((t,i)=>{const a=t.slice(0,3).map(index);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const l=edges.get(k);if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,sens]);}});
  for(const l of edges.values()){assert.equal(l.length,2,'surface fermée');assert.equal(l[0][1]+l[1][1],0,'orientation de l’arête');}
  const vol=new Map();tris.forEach((t,i)=>{const r=root(i);if(!vol.has(r))vol.set(r,{p:t[0],v:0});const q=vol.get(r),a=t.slice(0,3).map(p=>sub(p,q.p));q.v+=dot(a[0],cross(a[1],a[2]))/6;});
  assert.equal(vol.size,nombre);for(const q of vol.values())assert.ok(q.v>0,'volume orienté vers extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length<=14);const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;const par={};
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);const k=p.nom.slice(nom.length+7);assert.ok(!par[k]);par[k]=p.tri;
    assert.ok([16,7,7.25,1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle dégénéré');
      for(let j=0;j<3;j++){const v=t[j],nn=t[j+3];assert.ok(Math.abs(Math.hypot(...nn)-1)<1e-6);assert.ok(dot(f,nn)/a>0);for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}}
  assert.ok(n<=(niveau===1?800:5000));assert.ok(lisses>0);assert.ok(Math.abs(max[0]-min[0]-1.1)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.2&&max[1]<.35);assert.ok(max[2]-min[2]>.7&&max[2]-min[2]<.8);
  volumes([...par.rouge,...par.creme],2);volumes(par.joint,1);volumes(par.rondelles,4);volumes(par.alu,4);volumes(par.tetes,8);return n;}
test('enveloppe autonome, placement et taille',()=>{const p=charger(),v=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(v.souplesse,0);assert.equal(v.raccord,0);assert.ok(v.rayon>=Math.hypot(.55,.386));assert.ok(v.pas>=1.1);assert.equal(v.recul.length,2);assert.ok(v.recul.every(Number.isFinite));});
for(const niveau of [0,1])test('géométrie LOD '+niveau,()=>{const p=charger();for(const graine of [0,1,46,-17,0xffffffff,'capot','',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons inertes (métal), options immuables et LOD réduit',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:46,niveau}),h=empreinte(a.creer(o));a.creer({graine:1,niveau:1-niveau});assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:.9})),h);assert.notEqual(empreinte(a.creer({...o,graine:47})),h);const x=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(empreinte(a.creer(o)),h);}assert.equal(empreinte(a.creer()),empreinte(a.creer({})));assert.equal(empreinte(a.creer({graine:NaN})),empreinte(a.creer()));assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));});
