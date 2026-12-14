import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='herbe-bord-d';
const source=readFileSync(new URL('../src/poste/herbe-bord-d.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,555,20261214,-17,0xffffffff,'accotement',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){
    ctx.o=o;try{return vm.runInContext('BITUME.poste["herbe-bord-d"].creer(o)',ctx,{timeout:2000});}
    finally{delete ctx.o;}
  }};
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), sommets=new Map(), aretes=new Map(), parents=[], triangles=[];
  let min=Infinity,max=-Infinity, lisses=0;
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  for(const p of pieces){
    assert.match(p.nom,/^poste-herbe-bord-d-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){
        min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      const id=triangles.length;triangles.push(t);parents.push(id);
      const ids=t.slice(0,3).map(sommet);
      for(let j=0;j<3;j++){
        const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
        const sens=a<b?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);
        const e=aretes.get(k);if(e.length)parents[racine(id)]=racine(e[0][0]);e.push([id,sens]);
      }
    }
  }
  // Les bandes pigmentaires partagent les mêmes arêtes. Les volumes sont
  // donc vérifiés sur toutes les pièces réunies, non par teinte.
  for(const e of aretes.values()){assert.equal(e.length,2);assert.equal(e[0][1]+e[1][1],0);}
  const volumes=new Map();
  triangles.forEach((t,i)=>{
    const r=racine(i);if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});
    const c=volumes.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;
  });
  assert.equal(volumes.size,niveau===1?30:90);
  for(const c of volumes.values())assert.ok(c.v>0,'volume orienté vers extérieur');
  assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-10);assert.ok(Math.abs(max-.30)<1e-9,`hauteur ${max}`);
  assert.equal(triangles.length,niveau===1?300:2164);
  assert.ok(triangles.length<=(niveau===1?300:2200));
  assert.ok(pieces.some(p=>p.nom.includes('base-'))&&pieces.some(p=>p.nom.includes('paille-')));
}
test('enveloppe, placement et source autonome',()=>{
  const {placement:p,creer}=charger();
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);
  assert.equal(p.raccord,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import|export)\b/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,p.rayon);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {placement,creer}=charger();
  for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,placement.rayon);
  for(const vent of [-1,0,1,[.6,0,-.8],{x:-1,z:.4},NaN])verifier(creer({graine:555,niveau,vent}),niveau,placement.rayon);
});
test('saisons : quatre palettes et mêmes ancrages',()=>{
  const {creer}=charger();const p=saisons.map(saison=>creer({graine:4,saison}));
  assert.equal(new Set(p.map(x=>hash(x.map(y=>y.couleur)))).size,4);
  assert.equal(new Set(p.map(x=>hash(x.map(y=>y.tri)))).size,1);
  assert.equal(hash(creer({graine:4})),hash(p[2]));
  assert.equal(hash(creer({graine:4,saison:'inconnue'})),hash(p[2]));
});
test('déterminisme, vent, diversité, LOD et absence de partage mutable',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const divers=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,vent:.7}),p=a.creer(o),h=hash(p);divers.add(h);
      a.creer({graine:23,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      assert.notEqual(hash(a.creer({...o,vent:-.7})),h);
      p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(divers.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
