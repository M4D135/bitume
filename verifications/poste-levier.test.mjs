import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/levier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/levier.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0xffffffff,'levier','noyer',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste.levier.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};}
// Vérifie chaque arête, puis le volume signé de chaque composante fermée.
function ferme(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),s=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-levier-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'levier');assert.ok([7,7.375,28,26,1.125,1.25].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');for(const v of t.slice(3))assert.ok(dot(f,v)/a>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    ferme(p);}
  for(const m of [28,26,1.125,1.25])assert.ok(mats.has(m));assert.ok(lisses>0);assert.ok(n<=(niveau===0?3600:400));assert.equal(n,niveau===0?3488:384);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>=.25&&max[1]<.26);assert.ok(min[0]>=-.13&&max[0]<=.13&&max[0]-min[0]>=.23);assert.ok(min[2]>=-.105&&max[2]<=.105&&max[2]-min[2]>=.19);
  // Projection verticale : les six branches et le passage transversal sont vides.
  const grille=pieces.find(p=>p.nom==='poste-levier-inox');
  function couvert(x,z){return grille.tri.some(t=>{if(!t.slice(0,3).every(v=>Math.abs(v[1]-.073)<1e-10))return false;
    const [a,b,c]=t.slice(0,3),s=(u,v)=>(v[0]-u[0])*(z-u[2])-(v[2]-u[2])*(x-u[0]);const q=[s(a,b),s(b,c),s(c,a)];return q.every(v=>v>=-1e-12)||q.every(v=>v<=1e-12);});}
  for(const x of [-.045,.045])for(const z of [-.045,0,.045])assert.equal(couvert(x,z),false,'couloir ouvert');
  assert.equal(couvert(0,.025),false,'point mort ouvert');assert.equal(couvert(.045,.023),true,'dent inox');assert.equal(couvert(.085,0),true,'cadre inox');}

test('levier : registre, placement, autonomie et taille',()=>{const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['levier','temoin']);const p=c.BITUME.poste.levier.placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>=.13&&p.raccord===0&&p.souplesse===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|Date|fetch|Image|XMLHttpRequest|WebSocket|require)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);verifier(creer(),0);});
for(const niveau of [0,1])test('levier : triangles, H traversant, cotes, normales et volumes LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('levier : graines, saisons inertes (pièce mécanique), déterminisme et options',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));hashes.add(ref);a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}
  assert.equal(hashes.size,graines.length);const o={graine:46,niveau};const ref=hash(a.creer(o));for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),ref);const v=a.creer(o);v[0].tri[0][0][0]=42;v[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);}
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));});
