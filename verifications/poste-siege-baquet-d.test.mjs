import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='siege-baquet-d',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source),hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={},ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];}
function volumes(p){const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(edges.has(k)){const e=edges.get(k);parents[root(i)]=root(e.i);e.n++;e.s+=s;}else edges.set(k,{i,n:1,s});}});
  for(const e of edges.values()){assert.equal(e.n,2,p.nom+' arête fermée');assert.equal(e.s,0,p.nom+' arête orientée');}
  const vols=new Map();p.tri.forEach((tri,i)=>{const r=root(i);if(!vols.has(r))vols.set(r,{o:tri[0],v:0});const q=vols.get(r),[a,b,c]=tri.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vols.values())assert.ok(q.v>0,p.nom+' volume extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=6);const names=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let count=0,smooth=0;
  for(const p of pieces){assert.match(p.nom,/^poste-siege-baquet-d-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([7,7.125,7.375,28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const tri of p.tri){assert.equal(tri.length,6);for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' aire');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,f)/area>0,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))smooth++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}}
    volumes(p);}
  assert.ok(count<=(niveau===1?700:4500));assert.ok(smooth>0);assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>.84&&hi[1]<.90);assert.ok(hi[0]-lo[0]>.80&&hi[0]-lo[0]<.86);assert.ok(hi[2]-lo[2]>.53&&hi[2]-lo[2]<.59);
  // Deux rayons longitudinaux traversent les passages d'épaules sans toucher la coque.
  const coque=pieces.find(p=>p.mat===7.125);assert.ok(coque);
  function intersections(y,z){let n=0;for(const [a,b,c] of coque.tri){const e=sub(b,a),f=sub(c,a),d=[1,0,0],h=cross(d,f),det=dot(e,h);if(Math.abs(det)<1e-12)continue;const s=sub([-1,y,z],a),u=dot(s,h)/det,q=cross(s,e),v=dot(d,q)/det,t=dot(f,q)/det;if(u>=0&&v>=0&&u+v<=1&&t>=0)n++;}return n;}
  assert.equal(intersections(.67,.11),0);assert.equal(intersections(.67,-.11),0);assert.ok(intersections(.67,0)>=2);
  return count;}
test('enveloppe, placement et absence de dépendances',()=>{const p=charger(),pl=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.equal(pl.souplesse,0);assert.equal(pl.raccord,0);assert.ok(pl.rayon>0&&pl.pas>0&&pl.recul.length===2);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import)\b/);});
for(const niveau of [0,1])test('géométrie, volumes, cotes, harnais et budget LOD '+niveau,()=>{const p=charger();for(const graine of [0,1,46,-17,0xffffffff,'baquet','',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons neutres, repli et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:46,niveau}),p=a.creer(o),h=hash(p);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);assert.notEqual(hash(a.creer({graine:1,niveau})),h);}
  assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:NaN})));});
