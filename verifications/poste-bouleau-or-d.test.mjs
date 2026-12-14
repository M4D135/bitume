import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bouleau-or-d', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), budgets=[14000,3000,500], saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,547,20261214,-17,0xffffffff,'bouleau',''];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');}, math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true}), c=vm.createContext({Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.equal(Object.keys(c.BITUME.poste).length,2);
  return c.BITUME.poste[nom];}
function volumes(p){const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!ids.has(key))ids.set(key,ids.size);return ids.get(key);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comp=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of comp.values())assert.ok(v>0,p.nom+' volume extérieur '+v);}
function verifier(pieces,lod,saison,placement){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,rad=0,smooth=0,feuilles=0;
  const noms=new Set();for(const p of pieces){assert.match(p.nom,/^poste-bouleau-or-d-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;if(p.mat===27)feuilles+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/area>0,p.nom+' normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))smooth++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}}
    volumes(p);}
  assert.ok(total<=budgets[lod],String(total));assert.ok(smooth>0);assert.ok(Math.abs(min)<1e-8,'sol '+min);assert.ok(max>=12.99&&max<=13.35,'hauteur '+max);assert.ok(rad<=placement.rayon,'rayon '+rad);assert.ok(pieces.some(p=>p.nom.includes('tronc')));assert.equal(feuilles>0,saison!=='hiver');return total;}
test('registre autonome, taille et placement',()=>{const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]&&a.pas>0&&a.rayon>0&&a.souplesse>=0&&a.souplesse<=1&&a.raccord===0);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bdocument\b|\bfetch\b/);});
for(const lod of [0,1,2])test('géométrie, volumes, normales, cotes et saisons LOD '+lod,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau:lod,vent:graine===0?1:-1}),lod,'automne',p.placement);for(const saison of saisons)verifier(p.creer({graine:547,niveau:lod,saison}),lod,saison,p.placement);});
test('déterminisme, valeurs invalides, palette saisonnière et vent',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const opt=Object.freeze({niveau,graine:'lisière'}),h=hash(a.creer(opt));a.creer({niveau:2,graine:17});assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);assert.notEqual(hash(a.creer({...opt,graine:2})),h);assert.notEqual(hash(a.creer({...opt,vent:1})),h);const couleurs=saisons.map(saison=>hash(a.creer({...opt,saison}).filter(p=>p.mat===27).map(p=>p.couleur)));assert.equal(new Set(couleurs).size,4);const x=a.creer(opt);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(opt)),h);}
  assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:NaN,vent:Infinity,saison:'inconnue'})));assert.equal(hash(a.creer()),hash(a.creer(null)));});
