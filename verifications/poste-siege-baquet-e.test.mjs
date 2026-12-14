import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='siege-baquet-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
const graines=[0,1,46,20261214,-17,0xffffffff,'baquet',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece){const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'chant fermé : '+piece.nom);assert.equal(e[0][1]+e[1][1],0,'orientation de chant');}
  const composantes=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});const q=composantes.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composantes.values())assert.ok(q.v>0,'volume orienté vers extérieur : '+piece.nom);
  return {euler:vertices.size-edges.size+piece.tri.length,composantes:composantes.size};
}
function intersections(pieces,y,z){let n=0;for(const p of pieces)for(const [a,b,c] of p.tri){
  const det=(b[1]-c[1])*(a[2]-c[2])+(c[2]-b[2])*(a[1]-c[1]);if(Math.abs(det)<1e-12)continue;
  const u=((b[1]-c[1])*(z-c[2])+(c[2]-b[2])*(y-c[1]))/det;
  const v=((c[1]-a[1])*(z-c[2])+(a[2]-c[2])*(y-c[1]))/det;
  if(u>1e-7&&v>1e-7&&u+v<1-1e-7)n++;}return n;}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=3);assert.equal(count(pieces),niveau?344:2240);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([7.125,28].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    for(const t of p.tri){assert.equal(t.length,6);for(let k=0;k<6;k++){assert.equal(t[k].length,3);assert.ok(t[k].every(Number.isFinite));if(k<3){for(let i=0;i<3;i++){min[i]=Math.min(min[i],t[k][i]);max[i]=Math.max(max[i],t[k][i]);}}else assert.ok(Math.abs(Math.hypot(...t[k])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,'normale concordante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    const v=volumes(p);if(p.nom.endsWith('coque-carbone')){assert.equal(v.composantes,1);assert.equal(v.euler,-2,'coque de genre 2 : deux vrais trous');}}
  assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-8);const cote=max.map((v,i)=>v-min[i]);
  assert.ok(cote[0]>.75&&cote[0]<.80&&cote[1]>.82&&cote[1]<.88&&cote[2]>.55&&cote[2]<.60);
  for(const z of [-.105,.105])assert.equal(intersections(pieces,.65,z),0,'passage libre de harnais');
  assert.ok(intersections(pieces,.65,.012)>=2,'pont médian intact');
  assert.ok(pieces.some(p=>p.mat===28)&&pieces.some(p=>p.mat===7.125));
}
test('enveloppe, taille, placement et autonomie',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.ok(placement.rayon>=.5&&placement.pas>0&&placement.recul.length===2);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, ouvertures et demi-budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('déterminisme, saisons sans effet et graines invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({niveau,graine});const attendu=hash(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
  for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),attendu);}
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));});
test('créations indépendantes et niveau distant strict',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);assert.equal(hash(creer({niveau:'1'})),h);assert.ok(count(creer({niveau:1}))<count(b));});
