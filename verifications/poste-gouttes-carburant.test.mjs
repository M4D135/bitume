import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gouttes-carburant.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const nom='gouttes-carburant', graines=[0,1,147,-17,0xffffffff,20261214,'capot','aile',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,
    WebSocket:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  const triangles=pieces.flatMap(p=>p.tri), noms=new Set(), aretes=new Map(), pts=new Map();
  const parents=triangles.map((_,i)=>i), racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  assert.ok(pieces.length<=14&&pieces.length>=4);
  assert.equal(triangles.length,niveau===0?864:100);
  assert.ok(triangles.length<=(niveau===0?900:120));
  for(const p of pieces){
    assert.match(p.nom,/^poste-gouttes-carburant-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,17].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);
  }
  let minY=Infinity,maxY=-Infinity,lisses=0;
  triangles.forEach((t,i)=>{
    assert.equal(t.length,6);
    for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
    const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
    assert.ok(aire>1e-14,'triangle dégénéré');
    for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-9);assert.ok(dot(v,n)>aire*1e-8,'normale inversée');}
    if(ns.some(v=>Math.hypot(...sub(v,ns[0]))>1e-6))lisses++;
    for(const p of [a,b,c]){
      minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);assert.ok(p[1]>=0&&Math.hypot(p[0],p[2])<=.065);
    }
    const ids=[a,b,c].map(id);
    for(let j=0;j<3;j++){
      const x=ids[j],y=ids[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
      if(!aretes.has(k))aretes.set(k,[]);
      const e=aretes.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
    }
  });
  assert.equal(minY,0);assert.ok(maxY>.00018&&maxY<.0004);assert.ok(lisses>0);
  // La fermeture s'évalue toutes matières réunies : les franges sont des surfaces contiguës.
  for(const e of aretes.values()){assert.equal(e.length,2,'arête ouverte');assert.equal(e[0][1]+e[1][1],0,'orientation arête');}
  const comps=new Map();
  triangles.forEach((t,i)=>{
    const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0,ps:[]});
    const p=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,p.o));p.v+=dot(a,cross(b,c))/6;p.ps.push(...t.slice(0,3));
  });
  assert.equal(comps.size,niveau===0?11:5);
  const diametres=[];let filets=0;
  for(const p of comps.values()){
    assert.ok(p.v>0,'volume orienté vers extérieur');
    const dx=Math.max(...p.ps.map(v=>v[0]))-Math.min(...p.ps.map(v=>v[0]));
    const dz=Math.max(...p.ps.map(v=>v[2]))-Math.min(...p.ps.map(v=>v[2]));
    if(dz>.005){filets++;assert.ok(dz<.019&&dx<.008);}
    else{assert.ok(dx>=.0013&&dx<=.003000001);diametres.push(dx);}
  }
  assert.equal(filets,niveau===0?3:2);
  assert.equal(diametres.filter(d=>Math.abs(d-.003)<1e-9).length,3);
}
test('enveloppe autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(p.placement)),{recul:[0,0],pas:.12,souplesse:0,rayon:.065,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et entrées hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(variantes.size,graines.length);
  }
  const defaut=hash(a.creer());
  for(const o of [null,false,{},NaN,{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(a.creer(o)),defaut);
});
test('aucun tableau mutable partagé entre créations',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);
  a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
