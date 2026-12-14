import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/amortisseur.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/amortisseur.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
function charger(){
  const math=Object.create(Math),interdit=()=>{throw Error('dépendance interdite');};
  Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['amortisseur','temoin']);
  return {placement:ctx.BITUME.poste.amortisseur.placement,creer:o=>{ctx.o=o;return vm.runInContext('BITUME.poste.amortisseur.creer(o)',ctx,{timeout:2000});}};
}
function volumes(p){
  const edges=new Map(),verts=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=a=>{const k=JSON.stringify(a);if(!verts.has(k))verts.set(k,verts.size);return verts.get(k);};
  p.tri.forEach((t,i)=>{const ids=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
    if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,a<b?1:-1]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' orientation');}
  const vs=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,p.nom+' volume extérieur');
}
function verifier(ps,niveau,course){
  assert.ok(ps.length>0&&ps.length<=14);
  assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
  let min=Infinity,max=-Infinity,lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-amortisseur-/);assert.equal(p.groupe,'amortisseur');
    assert.ok([1.125,1.25,7.25].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/area>0);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=.20+1e-9);}
    }volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-9);assert.ok(Math.abs(max-(.64-.12*course))<1e-9);
  assert.equal(compter(ps),niveau===1?592:5520);assert.ok(compter(ps)<=(niveau===1?600:5600));
}
test('module autonome, placement et taille',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.equal(placement.rayon,.20);assert.ok(placement.pas>2*placement.rayon);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bdocument\b|\bwindow\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const course of [0,.25,.5,.75,1])for(const graine of [0,42,-17,'ferro'])verifier(creer({niveau,course,graine}),niveau,course);
});
test('course bornée, diamètre et hauteur du ressort',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau,course:0}),b=creer({niveau,course:1});
    for(const course of [NaN,Infinity,-Infinity,null,'1',-1])assert.equal(hash(creer({niveau,course})),hash(a));
    assert.equal(hash(creer({niveau,course:2})),hash(b));
    const res=ps=>ps.find(p=>p.nom.endsWith('-ressort'));
    const rayon=p=>Math.max(...p.tri.flatMap(t=>t.slice(0,3).map(v=>Math.hypot(v[0],v[2]))));
    assert.ok(Math.abs(rayon(res(a))-.0645)<1e-8);assert.ok(Math.abs(rayon(res(b))-.0645)<1e-8);
    assert.notEqual(hash(res(a)),hash(res(b)));
    const lien=ps=>ps.find(p=>p.nom.endsWith('-biellette'));assert.equal(hash(lien(a)),hash(lien(b)));
  }
});
test('déterminisme, saisons sans effet mécanique, indépendance des appels',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'acier',niveau,course:.37});const attendu=hash(a.creer(o));
    assert.notEqual(attendu,hash(a.creer({...o,graine:'or'})));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);
    assert.equal(hash(b.creer(o)),attendu);const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
});
