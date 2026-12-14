import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gravier-bord-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,573,20261214,-17,0x7fffffff,0xffffffff,'bord de route',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['gravier-bord-d'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function volumes(piece,pierre){
  const ids=new Map(), pts=[], edges=new Map(), adj=piece.tri.map((_,i)=>i), indices=[];
  const root=i=>{while(adj[i]!==i){adj[i]=adj[adj[i]];i=adj[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,pts.length);pts.push(p);}return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);indices.push(v);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)adj[root(i)]=root(e[0][0]);e.push([i,s]);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();indices.forEach((v,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{origin:pts[v[0]],v:0,ids:new Set()});const c=comp.get(k);v.forEach(j=>c.ids.add(j));const [a,b,d]=v.map(j=>sub(pts[j],c.origin));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values()){
    assert.ok(c.v>0,'volume orienté vers extérieur');
    if(pierre){const p=[...c.ids].map(i=>pts[i]);let diam=0;for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)diam=Math.max(diam,Math.hypot(...sub(p[i],p[j])));
      assert.ok(diam>=.01-1e-10&&diam<=.04+1e-10,'diamètre de 1 à 4 cm');assert.ok(Math.abs(Math.min(...p.map(v=>v[1])))<1e-10,'pierre ancrée');}
  }
  return comp.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14);const noms=new Set(),palette=new Set();let nb=0,pierres=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-gravier-bord-d-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    const pierre=p.nom.includes('-pierre-');assert.equal(p.mat,pierre?23:7);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));palette.add(JSON.stringify(p.couleur));
    assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/aire>0,'normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-6)lisses++;
    }
    const c=volumes(p,pierre);if(pierre)pierres+=c;else assert.equal(c,1);
  }
  assert.equal(palette.size,3);assert.equal(pierres,niveau===0?260:68);assert.ok(lisses>0);
  assert.ok(nb<=(niveau===0?3500:450));assert.ok(Math.abs(min[0]+1)<1e-9&&Math.abs(max[0]-1)<1e-9);assert.ok(Math.abs(min[2]+.3)<1e-9&&Math.abs(max[2]-.3)<1e-9);assert.ok(Math.abs(min[1])<1e-10&&max[1]>.005&&max[1]<=.04);
  return nb;
}
test('module autonome, placement et taille',()=>{const {placement,creer}=charger();assert.equal(placement.souplesse,0);assert.equal(placement.pas,2);assert.equal(placement.raccord,0);assert.ok(placement.rayon>=Math.hypot(1,.3));assert.ok(placement.recul[0]>=.3&&placement.recul[1]>=placement.recul[0]);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bimport\s|\brequire\s*\(/);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, normales, cotes, volumes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons minérales et variantes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));hashes.add(ref);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}assert.equal(hashes.size,graines.length);}});
test('options invalides et résultats indépendants',()=>{const {creer}=charger();const ref=hash(creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(creer(o)),ref);const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);});
