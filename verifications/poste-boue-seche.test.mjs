import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/boue-seche.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/boue-seche.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,146,20261214,-17,0x7fffffff,0xffffffff,'argile','boue sèche',''];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste['boue-seche'];
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['boue-seche','temoin']);
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['boue-seche'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);}
  }
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,'orientation arête');}
  const comp=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!comp.has(k))comp.set(k,{origine:t[0],pts:new Map(),volume:0});
    const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));
    c.volume+=dot(a,cross(b,d))/6;for(const p of t.slice(0,3))c.pts.set(id(p),p);
  }
  for(const c of comp.values())assert.ok(c.volume>0,piece.nom+' volume positif');
  return [...comp.values()].map(c=>{let d=0;const p=[...c.pts.values()];for(const a of p)for(const b of p)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));return d;});
}
function verifier(pieces,niveau,courbe=0){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,ecaille=0,petites=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-boue-seche-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'boue-seche');assert.ok([18.125,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }
    const diametres=volumes(p);
    if(p.mat===18.125&&!p.nom.endsWith('-fond')&&!niveau&&!courbe)for(const d of diametres){assert.ok(d<=.05,'diamètre '+d);ecaille++;if(d<.02)petites++;}
  }
  assert.ok(total<=(niveau===0?1800:200));assert.ok(lisses>0);
  assert.ok(min[1]>=-1e-8);assert.ok(Math.abs(min[1])<.001,'plan de contact');
  assert.ok(max[0]-min[0]>.25&&max[0]-min[0]<.39);assert.ok(max[2]-min[2]>.14&&max[2]-min[2]<.22);
  assert.ok(max[1]>.002&&max[1]<(courbe?.085:.012));
  if(!niveau&&!courbe){assert.ok(ecaille>=25);assert.ok(petites<ecaille*.25,'écailles principales de 2 à 5 cm');}
  return total;
}
test('boue sèche : registre, placement et source autonome',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.rayon>=.18);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('boue sèche : géométrie, cotes, normales, volumes, budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('boue sèche : passage de roue courbe, rayon borné',()=>{
  const {creer}=charger();for(const rayonCourbure of [.1,.25,.4,1,5,20])for(const niveau of [0,1])verifier(creer({graine:146,niveau,rayonCourbure}),niveau,rayonCourbure);
  assert.notEqual(hash(creer()),hash(creer({rayonCourbure:.4})));for(const rayonCourbure of [0,-1,NaN,Infinity,'0.4'])assert.equal(hash(creer({rayonCourbure})),hash(creer()));
});
test('boue sèche : déterminisme, saisons et vent sans effet (matière inerte)',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),v=hash(a.creer(o));a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),v);assert.equal(hash(b.creer(o)),v);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),v);}
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
test('boue sèche : créations indépendantes et niveau simplifié',()=>{
  const {creer}=charger();for(const graine of graines){const a=creer({graine}),b=creer({graine}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({graine})),h);assert.ok(verifier(creer({graine,niveau:1}),1)<verifier(b,0));}
});
