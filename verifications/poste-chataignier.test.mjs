import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/chataignier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/chataignier.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'],graines=[0,1,86,20261214,-17,0xffffffff,'châtaignier',''];
const budgets=[14000,3000,500];
function charger(){const interdit=()=>{throw Error('dépendance interdite')};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['chataignier','temoin']);
  return c.BITUME.poste.chataignier;}
function volumes(piece){const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),v=edges.get(k)||[];
    if(v.length)parent[find(i)]=find(v[0][0]);v.push([i,a<b?1:-1]);edges.set(k,v);}});
  for(const v of edges.values()){assert.equal(v.length,2,'volume fermé');assert.equal(v[0][1]+v[1][1],0,'arête orientée');}
  const sums=new Map();piece.tri.forEach((tri,i)=>{const k=find(i);if(!sums.has(k))sums.set(k,{origin:tri[0],v:0});const q=sums.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.origin));q.v+=dot(a,cross(b,c))/6;});
  for(const q of sums.values())assert.ok(q.v>0,`${piece.nom} volume extérieur ${q.v}`);}
function verifier(p,lod,saison,detail=true){let total=0,min=Infinity,max=-Infinity,rad=0,smooth=0;const noms=new Set();assert.ok(p.length>0&&p.length<=14);
  for(const q of p){assert.match(q.nom,/^poste-chataignier-.+$/);assert.ok(!noms.has(q.nom));noms.add(q.nom);assert.equal(q.groupe,'chataignier');assert.ok([26,27].includes(q.mat));assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(q.tri.length);total+=q.tri.length;
    for(const t of q.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite),'ni NaN ni infini');if(i<3){min=Math.min(min,a[1]);max=Math.max(max,a[1]);rad=Math.max(rad,Math.hypot(a[0],a[2]));}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6,'normale unitaire');}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,'triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,'normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-5)smooth++;}
    if(detail)volumes(q);}
  assert.ok(total<=budgets[lod],`budget ${total}/${budgets[lod]}`);assert.ok(Math.abs(min)<1e-8,'sol y=0');assert.ok(max>=14.4&&max<=15.65,`hauteur ${max}`);assert.ok(rad<=8.5,`rayon ${rad}`);assert.ok(smooth>0);assert.ok([...noms].some(n=>n.includes('tronc')));assert.equal([...noms].some(n=>n.includes('feuilles')),saison!=='hiver');assert.equal([...noms].some(n=>n.includes('bogues')),saison==='automne'&&lod<2);assert.equal([...noms].some(n=>n.includes('chatons')),saison==='printemps'&&lod<2);return total;}
test('enveloppe autonome, placement et taille du module',()=>{const p=charger().placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===8.5&&p.raccord===0);});
for(const lod of [0,1,2])test(`LOD ${lod} : géométrie, cotes, saisons, budgets et volumes orientés`,()=>{const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,niveau:lod,saison,vent:graine===1?1:graine===-17?-1:0}),lod,saison,graine===86||graine===1);});
test('déterminisme intercalé, paramètres invalides et graines distinctes',()=>{const a=charger(),b=charger();const def=hash(a.creer());for(const o of [null,undefined,0,false,{}, {graine:NaN,niveau:NaN,vent:Infinity,saison:'inconnue'}])assert.equal(hash(a.creer(o)),def);for(const niveau of [0,1,2]){const opts=Object.freeze({graine:'châtaignier',niveau,saison:'ete',vent:.5});const h=hash(a.creer(opts));a.creer({graine:0,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,graine:'autre'})),h);assert.notEqual(hash(a.creer({...opts,vent:-.5})),h);}});
test('palette saisonnière et absence de partage mutable',()=>{const a=charger(),opts={graine:86,niveau:0};const colors=saisons.slice(0,3).map(saison=>hash(a.creer({...opts,saison}).filter(p=>p.nom.includes('feuilles')).map(p=>p.couleur)));assert.equal(new Set(colors).size,3);const x=a.creer(opts),y=a.creer(opts),h=hash(y);x[0].couleur[0]=1;x[0].tri[0][0][0]=200;assert.equal(hash(y),h);assert.equal(hash(a.creer(opts)),h);});
