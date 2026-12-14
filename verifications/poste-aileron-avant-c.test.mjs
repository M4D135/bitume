import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import test from 'node:test';

const nom='aileron-avant-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math); math.random=interdit;
  const temoin={};
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,window:undefined,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste[nom];
}
function verifier(piece){
  assert.ok(piece.nom.startsWith('poste-'+nom+'-'));
  assert.equal(piece.groupe,nom);
  assert.ok([16,1.125,18.125].includes(piece.mat));
  assert.equal(piece.couleur.length,3);
  assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  const edges=new Map(), pts=new Map(), parents=[];
  function id(p){const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){
    parents.push(i); assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
    assert.ok(aire>1e-12,piece.nom+' : aire');
    for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8);}
    if(ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-5))lisses++;
    const ids=[a,b,c].map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  assert.ok(lisses>0);
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0);}
  const volumes=new Map();
  for(const [i,[a,b,c]] of piece.tri.entries()){
    const r=root(i);if(!volumes.has(r))volumes.set(r,{o:a,v:0});
    const q=volumes.get(r);q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;
  }
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function bounds(piece,z){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of piece.tri)for(const p of t.slice(0,3))if(z===undefined||p[2]===z){
    p.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);});
  }
  return {min,max};
}
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const graines=[0,1,46,20261214,-17,0xffffffff,'monoplace',''];
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();
  for(const graine of graines){
    const pieces=p.creer({graine,niveau});assert.ok(pieces.length<=14);
    assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
    for(const piece of pieces)verifier(piece);
    const total=pieces.reduce((s,p)=>s+p.tri.length,0);
    assert.equal(total,niveau===0?4360:432);
    assert.ok(total<=(niveau===0?4500:700));
    const [plan,volet]=pieces;
    for(const [piece,corde] of [[plan,.30],[volet,.17]]){
      const b=bounds(piece),c=bounds(piece,0);proche(b.max[2]-b.min[2],1.90);
      proche(c.max[0]-c.min[0],corde);assert.ok(b.min[1]>=0&&b.max[1]<.065);
    }
    const a=bounds(plan,0),b=bounds(volet,0);
    proche(a.min[1],0);proche(a.max[1]-a.min[1],.03);
    proche(a.min[0]-b.max[0],.010);
    assert.ok(bounds(plan).min[0]-bounds(volet).max[0]>.005,'fente sans collision');
    assert.ok(plan.tri.some(t=>t.slice(3).every(n=>n[1]<-.85)),'intrados');
  }
});
test('placement et autonomie',()=>{
  const {placement:p}=charger();assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(p.rayon>=.95&&p.pas>0&&p.recul.length===2);
  assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bimport\s|\bfetch\s*\(/);
});
test('déterminisme, saisons inertes, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau});const ref=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    assert.equal(hash(b.creer(o)),ref);assert.notEqual(hash(a.creer({graine:47,niveau})),ref);
    const x=a.creer(o);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;
    assert.equal(hash(a.creer(o)),ref);
  }
  for(const o of [undefined,null,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
