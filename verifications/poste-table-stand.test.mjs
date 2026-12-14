import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/table-stand.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/table-stand.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,17,7.375,18.125,23,26,7.25,29.125]);
function charger(){const interdit=()=>{throw Error('API interdite');},math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true}),c=vm.createContext({Math:math,Date:interdit,document:undefined,fetch:interdit,Image:interdit,require:interdit,BITUME:{poste:{temoin}}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['table-stand','temoin']);
  return c.BITUME.poste['table-stand'];}
function verifier(pieces,niveau){let count=0,smooth=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-table-stand-/);assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,'table-stand');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const vertex=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
    for(const [i,t] of p.tri.entries()){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/area>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-6))smooth++;
      for(const v of [a,b,c])for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const ids=[a,b,c].map(vertex);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b),e=edges.get(key)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);edges.set(key,e);}}
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : volume ouvert');assert.equal(e[0][1]+e[1][1],0,p.nom+' : orientation des arêtes');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const id=root(i);if(!volumes.has(id))volumes.set(id,{o:t[0],v:0});const q=volumes.get(id),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume retourné');}
  assert.ok(count<=(niveau===1?600:5000));assert.ok(smooth>0);assert.ok(Math.abs(min[1])<1e-7);assert.ok(max[1]>=2.4&&max[1]<=2.5);assert.ok(max[0]-min[0]>=3.6&&max[0]-min[0]<4.3);assert.ok(min[2]>=-1&&max[2]<=1.4);for(const k of ['beton','bois','acier','noir','alu','cadran','toileRouge','toileEcrue'])assert.ok(names.has('poste-table-stand-'+k));return count;}
const graines=[0,1,46,-17,0xffffffff,20261214,'stands',''];
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('placement et autonomie',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);assert.ok(p.placement.pas>0&&p.placement.rayon>0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|import|export)\b|Math\.random/);});
test('déterminisme, saisons neutres, niveaux et options invalides',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(p.creer(o));hashes.add(h);p.creer({graine:17,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison})),h);}assert.equal(hashes.size,graines.length);}const def=hash(p.creer());for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(p.creer(o)),def);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));});
test('aucun tableau mutable partagé entre créations',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
