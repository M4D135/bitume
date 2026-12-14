import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='triangle-double-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'ferro','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin',nom].sort());
  return ctx.BITUME.poste[nom];
}
function verifier(piece){
  assert.match(piece.nom,/^poste-triangle-double-e-.+$/);
  assert.equal(piece.groupe,nom);assert.ok([7,17,1.125].includes(piece.mat));
  assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  assert.ok(piece.tri.length>0);
  const edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12);
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
    if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
    for(let j=0;j<3;j++){
      const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=[a,b].sort().join(';');
      const e=edges.get(key)||{i,n:0,s:0};if(e.n)parents[root(i)]=root(e.i);
      e.n++;e.s+=a<b?1:-1;edges.set(key,e);
    }
  }
  for(const e of edges.values()){assert.equal(e.n,2);assert.equal(e.s,0);}
  const volumes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const id=root(i),v=volumes.get(id)||{o:t[0],s:0};
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,v.o));v.s+=dot(a,cross(b,c))/6;volumes.set(id,v);
  }
  for(const v of volumes.values())assert.ok(v.s>0,'volume orienté vers extérieur');
  assert.ok(lisses>0);
  return volumes.size;
}
function controle(pieces,niveau){
  assert.ok(pieces.length<=14);
  const names=new Set(pieces.map(p=>p.nom));assert.equal(names.size,pieces.length);
  for(const suffixe of ['bras-profiles','biellette-poussee','porte-moyeu','rotules','ancrages','moyeu'])assert.ok(names.has('poste-'+nom+'-'+suffixe));
  let triangles=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    const composants=verifier(p);if(p.nom.endsWith('bras-profiles'))assert.equal(composants,4);
    triangles+=p.tri.length;
    for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  }
  assert.ok(triangles<=(niveau===0?1900:300));
  assert.equal(triangles,niveau===0?1808:296);
  assert.ok(Math.abs(min[2]+.375)<1e-8&&Math.abs(max[2]-.375)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.34&&max[1]<.37);
  assert.ok(min[0]>=-.28&&max[0]<=.25&&max[0]-min[0]>.46);
}
test('enveloppe autonome, placement et taille',()=>{
  const p=charger(),m=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(m.recul.length,2);assert.ok(m.recul.every(Number.isFinite));
  assert.equal(m.souplesse,0);assert.equal(m.raccord,0);assert.ok(m.rayon>=.46&&m.pas>0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|import|export)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)controle(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet sur métal, repli et variantes de peinture',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:46}),h=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    for(const g of graines){const opts={niveau,graine:g};assert.equal(hash(a.creer(opts)),hash(b.creer(opts)));}
    assert.notEqual(hash(a.creer({...o,graine:1})),h);
    assert.equal(hash(a.creer(o)),h);
  }
  for(const o of [undefined,null,false,0,'',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
  }
});
