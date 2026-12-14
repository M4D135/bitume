import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='parking-spectateurs';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const groupes=['berline','compacte','camionnette'];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'parking',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste[nom];return {module,ctx,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};}
function bounds(tri){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const t of tri)for(const p of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}return {min,max};}
function volumes(piece){const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);}});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const parts=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!parts.has(r))parts.set(r,{o:t[0],v:0});const q=parts.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of parts.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');}
function verifier(pieces,niveau){assert.equal(pieces.length,14);const noms=new Set();let nb=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-parking-spectateurs-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([16,17,7.25,1.125,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(nb<=(niveau===0?9000:1000));
  const all=pieces.flatMap(p=>p.tri),{min,max}=bounds(all);assert.ok(min[1]>=-1e-8&&min[1]<1e-8);assert.ok(max[1]>1.9&&max[1]<2.2);assert.ok(min[0]>-4&&max[0]<4&&min[2]>-5&&max[2]<5);
  const boxes=groupes.map(g=>{const ps=pieces.filter(p=>p.groupe===nom+'-'+g);assert.equal(ps.length,4);const b=bounds(ps.flatMap(p=>p.tri));assert.ok(b.max[0]-b.min[0]>3.5&&b.max[0]-b.min[0]<5.5);assert.ok(b.min[1]>=-1e-8&&b.min[1]<1e-8);return b;});
  assert.ok(boxes[0].max[2]<boxes[1].min[2]&&boxes[1].max[2]<boxes[2].min[2],'trois véhicules disjoints');return nb;}
test('module autonome, taille et placement',()=>{const {module,ctx,creer}=charger();assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),nom+',temoin');assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|Math\.random|\bDate\b/);const p=module.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>=2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, graines, saisons et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=hash(p);hs.add(h);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hs.size,graines.length);
  const ps=saisons.map(saison=>a.creer({niveau,saison}));const colors=ps.map(p=>hash(p.find(q=>q.nom.endsWith('-herbe')).couleur));assert.equal(new Set(colors).size,4);for(const p of ps)assert.equal(hash(p.filter(q=>!q.nom.endsWith('-herbe'))),hash(ps[0].filter(q=>!q.nom.endsWith('-herbe'))));assert.equal(hash(a.creer({niveau})),hash(ps[2]));}});
test('options non valides et LOD stable',()=>{const {creer}=charger();const h=hash(creer());for(const o of [null,false,NaN,{},'x',{graine:NaN},{graine:Infinity},{saison:'constructor'},{saison:'inconnue'},{niveau:'1'}])assert.equal(hash(creer(o)),h);
  for(const graine of graines){const a=creer({graine,niveau:0}),b=creer({graine,niveau:1});for(const g of groupes){const p=a.find(q=>q.nom.endsWith(g+'-carrosserie')),q=b.find(q=>q.nom.endsWith(g+'-carrosserie'));assert.equal(hash(p.couleur),hash(q.couleur));const minA=bounds(p.tri).min,minB=bounds(q.tri).min;assert.ok(Math.abs(minA[0]-minB[0])<.08&&Math.abs(minA[2]-minB[2])<.08);}}});
