import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='jeune-arbre-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'], graines=[0,1,63,-17,0xffffffff,'lisière',20261214];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true}, ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin}},Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
// Vérifie la fermeture, l'orientation et le volume de chaque composante.
function volumes(piece){
  const edges=new Map(), pts=new Map(), parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b), s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation de l’arête');}
  const comps=new Map();piece.tri.forEach((tri,i)=>{
    const r=root(i);if(!comps.has(r))comps.set(r,{origin:tri[0],v:0});const c=comps.get(r);
    const [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origin));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,'volume orienté vers extérieur : '+piece.nom+' '+c.v);
  return comps.size;
}
function verifier(pieces,lod,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,rad=0,smooth=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-jeune-arbre-e-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), a=Math.hypot(...f);assert.ok(a>1e-12,'triangle dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))smooth++;
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
    }
    const n=volumes(p);if(p.nom.endsWith('-tronc'))assert.equal(n,3,'trois tiges distinctes');
  }
  assert.ok(noms.has('poste-'+nom+'-tronc'));assert.ok(smooth>0);assert.ok(Math.abs(min)<1e-8);assert.ok(max>=3.98&&max<=4.16,'hauteur '+max);assert.ok(rad<=2,'rayon '+rad);
  assert.ok(total<=[7000,1500,250][lod],'demi-budget '+total);
  if(saison!=='hiver')assert.ok(pieces.some(p=>p.mat===27));return total;
}
test('enveloppe autonome, placement, taille et options par défaut',()=>{
  const a=charger();assert.equal(a.placement.raccord,0);assert.ok(a.placement.recul[0]>=a.placement.rayon-.4);assert.ok(a.placement.souplesse>=0&&a.placement.souplesse<=1);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const def=hash(a.creer());for(const o of [null,false,{}, {graine:NaN,niveau:99,saison:'?',vent:Infinity}])assert.equal(hash(a.creer(o)),def);
  assert.equal(def,hash(a.creer({saison:'automne'})));
});
for(const niveau of [0,1,2])test('géométrie, normales, volumes, cotes et saisons LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,niveau,saison,vent:graine===1?1:-1}),niveau,saison);
});
test('déterminisme, palettes saisonnières, vent et réduction LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.3});const p=a.creer(o), ref=hash(p);
    a.creer({graine:0,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),ref);assert.notEqual(hash(a.creer({...o,vent:-.3})),ref);
    const colors=saisons.slice(0,3).map(saison=>hash(a.creer({...o,saison}).filter(p=>p.mat===27).map(p=>p.couleur)));assert.equal(new Set(colors).size,3);
    const count=x=>x.filter(p=>p.mat===27).reduce((s,p)=>s+p.tri.length,0);assert.ok(count(a.creer({...o,saison:'hiver'}))<count(p)*.2);
    assert.equal(verifier(p,niveau,'automne'),[6612,1500,246][niveau]);p[0].tri[0][0][0]=99;p[0].couleur[0]=99;assert.equal(hash(a.creer(o)),ref);
  }
});
