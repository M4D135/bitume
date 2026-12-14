import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='bord-beton-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,473,20261214,-17,0x7fffffff,0xffffffff,'béton','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];}
function volumes(piece){const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i),vol=new Map();
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,v<w?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  piece.tri.forEach((t,i)=>{const k=root(i);if(!vol.has(k))vol.set(k,{o:t[0],v:0});const q=vol.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vol.values())assert.ok(q.v>0,piece.nom+' volume extérieur');}
function verifier(pieces,niveau){let triangles=0,lisses=0,sol=Infinity,haut=0;const noms=new Set(),rayons=[],abscisses=[];
  assert.ok(pieces.length>0&&pieces.length<=14);for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([18.125,23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);triangles+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale');}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const [x,y,z] of t.slice(0,3)){sol=Math.min(sol,y);haut=Math.max(haut,y);assert.ok(Math.abs(x)<2.06&&y>=0&&y<.18);if(p.mat===18.125){rayons.push(Math.hypot(x,z+12.575));abscisses.push(Math.atan2(x,z+12.575)*12.575);}}}
    volumes(p);}
  assert.ok(triangles<=(niveau===1?300:2200));assert.ok(lisses>0);assert.equal(sol,0);assert.ok(haut>.08&&haut<.18);assert.ok(Math.abs(Math.max(...rayons)-Math.min(...rayons)-.25)<1e-8);assert.ok(Math.abs(Math.max(...abscisses)-Math.min(...abscisses)-4)<1e-8);assert.ok(pieces.some(p=>p.mat===27));assert.ok(pieces.some(p=>p.mat===23));return triangles;}
test('enveloppe, taille, placement et valeurs par défaut',()=>{const p=charger(),d=empreinte(p.creer());assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\s*\(/);assert.equal(p.placement.pas,4);assert.ok(p.placement.recul[0]>=.9);for(const o of [null,undefined,{},false,{graine:NaN},{saison:'inconnue'},{niveau:'1'}])assert.equal(empreinte(p.creer(o)),d);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.7}),niveau);});
test('déterminisme, diversité, indépendance et réduction du LOD',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines.slice(0,-2)){const o=Object.freeze({graine,niveau,saison:'automne'}),a=p.creer(o),h=empreinte(a);hs.add(h);p.creer({graine:13,niveau:1-niveau});assert.equal(empreinte(p.creer(o)),h);assert.equal(empreinte(q.creer(o)),h);a[0].tri[0][0][0]=42;assert.equal(empreinte(p.creer(o)),h);}assert.equal(hs.size,graines.length-2);const p1=p.creer({niveau,saison:'printemps'}),p2=p.creer({niveau,saison:'hiver'});assert.notEqual(empreinte(p1.filter(p=>p.mat===27)),empreinte(p2.filter(p=>p.mat===27)));assert.equal(empreinte(p1.filter(p=>p.mat!==27)),empreinte(p2.filter(p=>p.mat!==27)));}assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer({niveau:0}),0));});
