import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gravier-bord-b';
const source=readFileSync(new URL('../src/poste/gravier-bord-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gravier-bord-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,387,20261214,-17,0x7fffffff,0xffffffff,'gravier','',...Array.from({length:24},(_,i)=>i*104729+31)];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},fetch:interdit,require:interdit,Image:interdit,crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['gravier-bord-b'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function composantes(piece){
  const pts=[],index=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!index.has(k)){index.set(k,pts.length);pts.push(p);}return index.get(k);};
  piece.tri.forEach((tri,i)=>{
    const a=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'orientation cohérente');}
  const groupes=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!groupes.has(k))groupes.set(k,[]);groupes.get(k).push(t);});
  for(const tris of groupes.values()){
    const origine=tris[0][0];let volume=0;const uniques=new Map();
    for(const t of tris){const [a,b,c]=t.slice(0,3).map(p=>sub(p,origine));volume+=dot(a,cross(b,c))/6;for(const p of t.slice(0,3))uniques.set(JSON.stringify(p),p);}
    assert.ok(volume>0,'volume orienté vers extérieur');
    const p=[...uniques.values()];let diam=0;
    for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)diam=Math.max(diam,Math.hypot(...sub(p[i],p[j])));
    assert.ok(diam>=.01-1e-8&&diam<=.04+1e-8,'diamètre 1 à 4 cm');
    assert.ok(Math.abs(Math.min(...p.map(v=>v[1])))<1e-8,'chaque pierre touche le sol');
  }
  return groupes.size;
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,3,'trois nuances');const noms=new Set(),couleurs=new Set();
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,cailloux=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-gravier-bord-b-pierre-[012]$/);noms.add(p.nom);assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));couleurs.add(JSON.stringify(p.couleur));
    assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);});
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-13);
      for(const v of t.slice(3))assert.ok(dot(f,v)/aire>0,'normale vers extérieur');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    cailloux+=composantes(p);
  }
  assert.equal(noms.size,3);assert.equal(couleurs.size,3);assert.ok(lisses>0);
  assert.equal(cailloux,niveau?72:260);
  assert.ok(n<=(niveau?450:3500));
  for(const [a,lim] of [[0,1],[2,.3]]){assert.ok(Math.abs(min[a]+lim)<1e-8);assert.ok(Math.abs(max[a]-lim)<1e-8);}
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.005&&max[1]<=.04+1e-8);
  return n;
}
test('module autonome, placement et taille',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(placement.pas,2);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.ok(placement.rayon>=Math.hypot(1,.3));assert.ok(placement.recul[0]>=.3&&placement.recul[0]<=placement.recul[1]);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, volumes et budget LOD '+niveau,()=>{
  const {creer}=charger();let min=Infinity,max=0;for(const graine of graines){const n=verifier(creer({graine,niveau}),niveau);min=Math.min(min,n);max=Math.max(max,n);}console.log('LOD '+niveau+' : '+min+'–'+max+' triangles / '+graines.length+' graines');
});
test('déterminisme, saisons minérales, options invalides et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:387,niveau}),attendu=hash(a.creer(options));a.creer({graine:9,niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:1})),attendu);
    for(const graine of [null,NaN,Infinity,{}])assert.equal(hash(a.creer({graine,niveau})),attendu);
    assert.notEqual(hash(a.creer({graine:388,niveau})),attendu);
    const p=a.creer(options);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(options)),attendu);
  }
});
