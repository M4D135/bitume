import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='jeune-arbre-c';
const source=readFileSync(new URL('../src/poste/jeune-arbre-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jeune-arbre-c.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const budget=[14000,3000,500], saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["jeune-arbre-c"].creer(o)',ctx,{timeout:5000});}finally{delete ctx.o;}}};
}
function verifier(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i),volumes=new Map();let lisses=0;
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN/infini');}
    const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...face);assert.ok(a>1e-12,'triangle dégénéré');
    for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,'normale unitaire');assert.ok(dot(face,n)/a>0,'normale sortante');}
    if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-6))lisses++;
    const ids=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);});
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[i,0,0]);const e=edges.get(k);parents[root(i)]=root(e[0]);e[1]++;e[2]+=s;}
  }
  for(const [,n,s] of edges.values()){assert.equal(n,2,'coque fermée');assert.equal(s,0,'arête orientée');}
  piece.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const v=volumes.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,v.o));v.v+=dot(a,cross(b,c))/6;});
  for(const v of volumes.values())assert.ok(v.v>0,'volume orienté vers extérieur');
  return {lisses,composantes:volumes.size};
}
function controle(p,n,s,rayon){
  assert.ok(p.length>0&&p.length<=14);let total=0,maxY=-Infinity,minY=Infinity,rad=0,lisses=0;const noms=new Set();
  for(const x of p){assert.match(x.nom,/^poste-jeune-arbre-c-/);assert.equal(x.groupe,nom);assert.ok(!noms.has(x.nom));noms.add(x.nom);
    assert.ok([26,27].includes(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(x.tri.length);
    const v=verifier(x);lisses+=v.lisses;if(n<2&&x.nom.endsWith('-tronc'))assert.equal(v.composantes,3,'trois tiges');
    total+=x.tri.length;for(const t of x.tri)for(const a of t.slice(0,3)){minY=Math.min(minY,a[1]);maxY=Math.max(maxY,a[1]);rad=Math.max(rad,Math.hypot(a[0],a[2]));}
  }
  assert.ok(noms.has('poste-jeune-arbre-c-tronc'));assert.ok(lisses>0);assert.ok(total<=budget[n],`${total} > ${budget[n]}`);assert.ok(Math.abs(minY)<1e-8,'sol');assert.ok(maxY>=3.9&&maxY<=4.25,'hauteur '+maxY);assert.ok(rad<=rayon,'rayon '+rad);
  const feuille=p.filter(x=>x.nom.includes('-feuilles-'));assert.equal(feuille.length>0,s!=='hiver');
  if(n<2){assert.equal(noms.has('poste-jeune-arbre-c-chatons'),s==='printemps');assert.equal(noms.has('poste-jeune-arbre-c-fruits'),s==='automne');}
  return total;
}
test('enveloppe, placement et autonomie',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(placement.recul[0]>0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);assert.equal(hash(creer()),hash(creer({graine:453,niveau:0,saison:'automne',vent:0})));});
for(const n of [0,1,2])test('LOD '+n+' : volumes, normales, cotes, saisons, budgets',()=>{
  const {creer,placement}=charger();for(const graine of [0,453,0xffffffff,'lisière',-17])for(const saison of saisons){const p=creer({graine,niveau:n,saison,vent:graine===453?0:.8});controle(p,n,saison,placement.rayon);}
});
test('déterminisme, vent, saison et LOD sans état partagé',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'lisière',niveau,saison:'ete'}),p=a.creer(o),h=hash(p);a.creer({graine:9,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:.8})),h);assert.notEqual(hash(a.creer({...o,saison:'automne'})),h);p[0].couleur[0]=1;assert.equal(hash(a.creer(o)),h);}const c=n=>a.creer({niveau:n}).reduce((s,p)=>s+p.tri.length,0);assert.ok(c(0)>c(1)&&c(1)>c(2));});
