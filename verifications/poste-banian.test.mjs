import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/banian.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/banian.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'],budgets=[14000,3000,500];
const graines=[0,1,91,-17,0xffffffff,'banian',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste.banian,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.banian.creer(options)',ctx,{timeout:3000});}finally{delete ctx.options;}}};}
// Vérifier les arêtes orientées et le volume de chaque composante fermée.
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),s=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,p.nom+' volume positif');}
function verifier(ps,n){let count=0,ymin=Infinity,ymax=-Infinity,rmax=0,smooth=0;const noms=new Set();
  assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14);
  for(const p of ps){assert.match(p.nom,/^poste-banian-/);assert.equal(p.groupe,'banian');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...face);assert.ok(area>1e-12,p.nom+' surface non dégénérée');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)/area>1e-8,p.nom+' normale sortante');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))smooth++;
    }volumes(p);
  }assert.ok(count<=budgets[n]);assert.ok(Math.abs(ymin)<1e-8&&Math.abs(ymax-18)<1e-7);assert.ok(rmax>9&&rmax<=14.5);assert.ok(smooth>0);
  for(const nom of ['tronc','contreforts','racines-aeriennes','charpentieres'])assert.ok(noms.has('poste-banian-'+nom));assert.ok(ps.some(p=>p.mat===27));return count;}
test('module autonome et placement',()=>{const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['banian','temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===14.5&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1,2])test('géométrie fermée, normales, cotes, saisons, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:{x:.8,z:-.5}}),niveau);});
test('feuilles persistantes, sycones saisonniers, LOD décroissants',()=>{const {creer}=charger();for(const niveau of [0,1,2]){const v=saisons.map(saison=>creer({graine:91,niveau,saison}));assert.equal(new Set(v.map(ps=>hash(ps.filter(p=>p.nom.includes('feuilles')).map(p=>p.couleur)))).size,4);for(const ps of v)assert.ok(ps.some(p=>p.nom.includes('feuilles')));if(niveau===0){assert.ok(v[1].some(p=>p.nom.endsWith('figues')));assert.ok(!v[3].some(p=>p.nom.endsWith('figues')));}}
  const c=[0,1,2].map(niveau=>creer({niveau}).reduce((a,p)=>a+p.tri.length,0));assert.ok(c[0]>c[1]&&c[1]>c[2]);});
test('déterminisme, vent, graines, repli et absence de partage mutable',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const options=Object.freeze({graine:'banian',niveau,saison:'ete',vent:.5});const p=a.creer(options),h=hash(p);a.creer({graine:17,niveau});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);assert.notEqual(hash(a.creer({...options,graine:'autre'})),h);assert.notEqual(hash(a.creer({...options,vent:0})),h);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(options)),h);}
  const h=hash(a.creer());for(const o of [null,false,{}, {graine:NaN},{saison:'inconnue'},{niveau:'2'},{vent:Infinity}])assert.equal(hash(a.creer(o)),h);});
