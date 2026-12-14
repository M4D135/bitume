import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const nom='feu-pluie-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'pluie','',NaN,Infinity,null];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];}
// Vérifie chaque composante fermée par incidence d'arêtes et volume signé.
function volumes(piece){const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i)i=parents[i];return i;};
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const [i,t] of piece.tri.entries()){const ids=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);const e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);edges.set(k,e);}}
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const sums=new Map();for(const [i,[a,b,c]] of piece.tri.entries()){const k=root(i);if(!sums.has(k))sums.set(k,{o:a,v:0});const q=sums.get(k);q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;}
  for(const q of sums.values())assert.ok(q.v>0,piece.nom+' volume extérieur');}
function verifier(pieces,niveau){let count=0,smooth=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  assert.ok(pieces.length<=14);for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([16,17,1.125,7,7.25,7.375,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...f);assert.ok(area>1e-13,p.nom+' aire');
      for(let j=0;j<3;j++){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-7);assert.ok(dot(f,t[j+3])/area>0,p.nom+' normale');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;}volumes(p);}
  assert.ok(smooth>0);assert.ok(count<=(niveau===1?250:1500));
  assert.ok(Math.abs(max[2]-min[2]-.11)<1e-9);assert.equal(min[1],0);assert.ok(max[1]<=.080&&max[1]>=.078);
  assert.ok(min[0]<-.015&&max[0]===.044);
  for(const n of ['boitier','joint','cerclage-rouge','lentille-striee','support','fixations'])assert.ok(names.has('poste-'+nom+'-'+n));
  return count;}
test('registre autonome, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.055);assert.ok(p.placement.pas>0);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('saisons sans effet sur une pièce mécanique et déterminisme',()=>{const p=charger(),q=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const a=hash(p.creer(o));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),a);p.creer({graine:3,niveau:1-niveau});assert.equal(hash(p.creer(o)),a);assert.equal(hash(q.creer(o)),a);}});
test('patine variable, LOD réduit et créations indépendantes',()=>{const p=charger();const a=p.creer({graine:46}),b=p.creer({graine:46}),h=hash(b);assert.notEqual(h,hash(p.creer({graine:47})));a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer({graine:46})),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));assert.equal(hash(p.creer(null)),hash(p.creer({})));});
