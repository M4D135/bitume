import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-courbe-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const arc=p=>[25*Math.atan2(p[0],25-p[2]),p[1],25-Math.hypot(p[0],25-p[2])];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,crypto:{getRandomValues:interdit},performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const mod=ctx.BITUME.poste[nom];
  return {mod,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>1e-12,piece.nom+' volume extérieur '+c.v);
  return comp.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  const names=new Set(),sections=[new Set(),new Set()],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let nb=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const rail=/-(?:haut|bas)2?$/.test(p.nom);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j>=3)assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);else{
      const a=arc(t[j]);for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}
      if(rail&&Math.abs(Math.abs(a[0])-2)<1e-7)sections[a[0]>0?1:0].add(a.slice(1).map(x=>x.toFixed(7)).join(','));
    }}const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale extérieure');
    if(rail&&t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    const c=volumes(p);if(rail)assert.equal(c,1);if(p.nom.endsWith('-poteaux'))assert.equal(c,2);if(p.nom.endsWith('-entretoises'))assert.equal(c,4);if(p.nom.endsWith('-tetes'))assert.equal(c,niveau?8:12);
  }
  assert.equal(nb,niveau?488:3496);assert.ok(nb<=(niveau?500:3500));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8,'longueur 4 m sur arc R25');
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.95&&max[1]<.98);assert.ok(min[2]>-.085&&max[2]<.27);
  assert.ok(sections[0].size>=28);assert.deepEqual([...sections[0]].sort(),[...sections[1]].sort(),'sections raccordables identiques après rotation de 4/25 rad');
  return nb;
}
const graines=[0,1,46,20261214,-17,0xffffffff,'acier',''];
test('module autonome, taille et placement',()=>{const {mod,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(mod.placement.raccord,4);assert.equal(mod.placement.pas,4);assert.equal(mod.placement.souplesse,0);assert.ok(mod.placement.rayon>=2&&mod.placement.recul[0]>=0&&mod.placement.recul[1]>=mod.placement.recul[0]);assert.equal(empreinte(creer()),empreinte(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, raccord et budget N'+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons et vent inopérants sur acier',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hash=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));hash.add(h);a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);}assert.equal(hash.size,graines.length);}});
test('options invalides et indépendance des maillages',()=>{const {creer}=charger(),h=empreinte(creer());for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(creer({graine})),h);for(const niveau of [null,NaN,Infinity,'1',2,-1])assert.equal(empreinte(creer({niveau})),h);const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(creer()),h);});
