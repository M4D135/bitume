import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/roseaux.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/roseaux.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,62,-17,20261214,0xffffffff,'roseaux',''];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['roseaux','temoin']);
  return ctx.BITUME.poste.roseaux;
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const vols=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{origin:t[0],v:0});const x=vols.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,x.origin));x.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vols.values())assert.ok(v>0,piece.nom+' : volume extérieur');
}
function verifier(p,niveau){
  assert.ok(p.length>0&&p.length<=14);assert.ok(compter(p)<=(niveau?450:4200));
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let smooth=0;
  for(const x of p){assert.match(x.nom,/^poste-roseaux-/);assert.equal(x.groupe,'roseaux');assert.equal(x.mat,27);assert.ok(!names.has(x.nom));names.add(x.nom);
    assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(x.tri.length>0);
    for(const t of x.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))v.forEach((c,i)=>{min[i]=Math.min(min[i],c);max[i]=Math.max(max[i],c);});
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'face non dégénérée');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }volumes(x);
  }
  assert.ok(smooth>0);assert.ok([...names].some(n=>n.includes('panicule')));assert.ok([...names].some(n=>n.includes('cassee')));
  for(const [i,a,b] of [[0,-2,2],[1,0,2.4],[2,-.75,.75]]){assert.ok(Math.abs(min[i]-a)<1e-7,'min '+i+' '+min[i]);assert.ok(Math.abs(max[i]-b)<1e-7,'max '+i+' '+max[i]);}
}
test('module autonome, taille et placement raccordable',()=>{
  const r=charger(),p=r.placement;assert.equal(p.raccord,4);assert.equal(p.pas,4);assert.ok(p.rayon>=Math.hypot(2,.75));assert.ok(p.souplesse>0&&p.souplesse<=1);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons, vent et budget niveau '+niveau,()=>{
  const r=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(r.creer({graine,niveau,saison,vent}),niveau);
});
test('déterminisme, diversité des graines, saison et vent',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4});const h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({saison,niveau})))).size,4);
    assert.notEqual(hash(a.creer({niveau,vent:-1})),hash(a.creer({niveau,vent:1})));
  }
});
test('replis sûrs, LOD, absence de partage mutable',()=>{
  const r=charger(),h=hash(r.creer());for(const o of [null,false,0,{},undefined,{graine:NaN,saison:'inconnue',niveau:NaN,vent:Infinity}])assert.equal(hash(r.creer(o)),h);
  for(const niveau of [0,1]){const a=r.creer({niveau}),b=r.creer({niveau}),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(r.creer({niveau})),h);}
  assert.equal(compter(r.creer()),4184);assert.equal(compter(r.creer({niveau:1})),448);
});
