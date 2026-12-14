import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/attaches-capot.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/attaches-capot.js'});
const noms=['attache-goupille','attache-palette','rivet-bombe','rivet-fraise','charniere-trois-noeuds','charniere-sangle','joint-epdm','crochet-securite'];
const graines=[0,1,164,20261214,-17,0xffffffff,'capot','rivet',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['attaches-capot','temoin']);
  const poste=ctx.BITUME.poste['attaches-capot'];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['attaches-capot'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),s=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const parts=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!parts.has(k))parts.set(k,{o:t[0],v:0});const q=parts.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of parts.values())assert.ok(q.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,8);assert.deepEqual(Array.from(pieces,p=>p.nom),noms.map(n=>'poste-attaches-capot-'+n));
  let count=0,smooth=0;
  for(const [i,p] of pieces.entries()){
    assert.equal(p.groupe,'attaches-capot');assert.ok([1.125,1.25,7.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...face);assert.ok(area>1e-12,p.nom+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/area>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))smooth++;
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j]);}
    }
    assert.ok(Math.abs(lo[1])<1e-8,p.nom+' ancrage y=0');assert.ok(hi[1]>.005&&hi[1]<.06);
    const x=i<4?-.085:.085,z=[-.18,-.06,.06,.18][i%4];
    assert.ok(lo[0]>=x-.075&&hi[0]<=x+.075&&lo[2]>=z-.055&&hi[2]<=z+.055,p.nom+' encombrement individuel');
    if(i===2||i===3){assert.ok(hi[0]-lo[0]>=.008&&hi[0]-lo[0]<=.012);assert.ok(hi[1]>=.012&&hi[1]<=.016);}
    volumes(p);
  }
  assert.ok(smooth>0);assert.ok(count<=(niveau===0?4000:400));return count;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;assert.equal(recul.length,2);assert.ok(recul[0]>=0&&recul[1]>=recul[0]);assert.ok(pas>0&&rayon>=.25);assert.equal(souplesse,0);assert.equal(raccord,0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('saisons et vent sans effet sur la quincaillerie, déterminisme entre VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));a.creer({niveau:1-niveau,graine:'autre'});
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  }
});
test('entrées invalides, diversité des graines et indépendance des tableaux',()=>{
  const {creer}=charger(),h=hash(creer());for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1]){assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
