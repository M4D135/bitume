import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-droit-d';
const source=readFileSync(new URL('../src/poste/gant-droit-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-droit-d.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cuir patiné','',NaN,Infinity];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];}
// Vérifie la fermeture et l'orientation de chaque composante, y compris les coutures.
function volume(piece){const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!edges.has(k))edges.set(k,[0,0,i]);const e=edges.get(k);e[0]++;e[1]+=s;parent[root(i)]=root(e[2]);}});
  for(const [count,sens] of edges.values()){assert.equal(count,2,piece.nom+' arête fermée');assert.equal(sens,0,piece.nom+' orientation');}
  const vols=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{o:tri[0],v:0});const e=vols.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;});
  for(const e of vols.values())assert.ok(e.v>0,piece.nom+' volume positif');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisse=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-gant-droit-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))v.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;
    }volume(p);
  }
  assert.ok(lisse>0);assert.ok(total<=(niveau===1?1100:7000),'budget '+total);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>=.13&&max[1]<=.15);
  assert.ok(min[0]>=-.08&&max[0]<=.065&&max[0]-min[0]>=.115);
  assert.ok(min[2]<=-.033&&min[2]>=-.045&&max[2]>=.075&&max[2]<=.09);
  for(const k of ['cuir','doigts','paume','rouge','bord'])assert.ok(noms.has('poste-'+nom+'-'+k));
  // Quatre composantes de doigts distinctes aux quatre hauteurs, enroulées autour de la prise de 26 mm.
  const doigts=pieces.find(p=>p.nom.endsWith('-doigts')).tri;
  for(const y of [.124,.1035,.083,.0625]){const v=doigts.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1]-y)<.009);assert.ok(v.some(p=>p[0]>.042&&p[2]>.004));assert.ok(v.some(p=>p[2]<-.015));}
  return total;}

test('registre isolé, taille, placement et valeurs par défaut',()=>{const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:.20,souplesse:0,rayon:.14,raccord:0});const d=hash(p.creer());for(const o of [undefined,null,{},false,0,NaN])assert.equal(hash(p.creer(o)),d);assert.doesNotMatch(source,/\bMath\s*\.\s*random\s*\(|\bDate\s*\(/);});
for(const niveau of [0,1])test('LOD '+niveau+' : volumes, normales, cotes, budget et graines',()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur le cuir, vent ignoré, options intactes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of [0,46,-17,'cuir patiné']){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}assert.notEqual(hash(a.creer({niveau,graine:1})),hash(a.creer({niveau,graine:2})));}});
test('simplification et indépendance des tableaux',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
