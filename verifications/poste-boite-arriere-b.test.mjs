import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='boite-arriere-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'','magnésium',...Array.from({length:40},(_,i)=>i*7919)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),d=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,d]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),mats=new Set([1.125,1.25,7,7.25]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3)v.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : aire');for(const v of t.slice(3))assert.ok(dot(v,f)/a>0,p.nom+' : normale');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }volumes(p);
  }
  assert.ok(lisses>0);assert.ok(n<=(niveau===0?6000:900),'budget '+n);assert.ok(Math.abs(max[0]-min[0]-.55)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.28&&max[1]<.35);assert.ok(min[2]<-.32&&max[2]>.32&&max[2]-min[2]<.76);return n;
}
test('enveloppe autonome, placement et options par défaut',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(m.placement.recul.length,2);assert.ok(m.placement.recul.every(Number.isFinite));assert.equal(m.placement.raccord,0);assert.equal(m.placement.souplesse,0);assert.ok(m.placement.pas>0&&m.placement.rayon>=.35);
  assert.equal(hash(m.creer()),hash(m.creer({})));for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(m.creer({graine})),hash(m.creer()));
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|fetch|document|window|require|Image)\b/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);});
test('déterminisme, saisons neutres, diversification et LOD',()=>{
  const m=charger(),m2=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines.slice(0,8)){const o=Object.freeze({graine,niveau});const h=hash(m.creer(o));m.creer({graine:17,niveau:1-niveau});assert.equal(hash(m.creer(o)),h);assert.equal(hash(m2.creer(o)),h);for(const saison of saisons)assert.equal(hash(m.creer({...o,saison,vent:.7})),h);hs.add(h);}assert.equal(hs.size,8);}
  const n=niveau=>m.creer({niveau}).reduce((s,p)=>s+p.tri.length,0);assert.ok(n(0)>n(1));
});
test('aucun tableau mutable partagé entre créations',()=>{const m=charger(),a=m.creer(),b=m.creer(),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);});
