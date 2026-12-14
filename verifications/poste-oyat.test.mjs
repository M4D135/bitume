import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/oyat.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/oyat.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,66,20261214,-17,0xffffffff,'dune','oyat',''];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const asset=ctx.BITUME.poste.oyat;
  return {asset,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.oyat.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie les arêtes géométriques, même si les normales diffèrent à un pli.
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);
    const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : sens opposés');}
  const sums=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!sums.has(k))sums.set(k,{o:t[0],v:0});const q=sums.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of sums.values())assert.ok(q.v>0,piece.nom+' : volume sortant');
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let total=0,min=Infinity,max=-Infinity,rad=0,lisse=0;
  for(const p of pieces){assert.match(p.nom,/^poste-oyat-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'oyat');assert.ok([23,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;
    }volumes(p);
  }
  assert.ok(noms.has('poste-oyat-dune')&&noms.has('poste-oyat-epis'));assert.ok(lisse>0);
  assert.equal(total,niveau===0?2560:242);assert.ok(total<=(niveau===0?2600:260));assert.equal(min,0);
  assert.ok(max>=.81&&max<=.901,'hauteur '+max);assert.ok(rad<=rayon,'rayon '+rad);return total;
}
test('enveloppe, placement et autonomie',()=>{const {asset,creer}=charger();const p=asset.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budgets LOD '+niveau,()=>{const {asset,creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [0,1])verifier(creer({graine,niveau,saison,vent}),niveau,asset.placement.rayon);});
test('saisons : teintes et végétation distinctes; automne par défaut',()=>{const {creer}=charger();for(const niveau of [0,1]){
  const objets=saisons.map(saison=>creer({graine:66,niveau,saison}));assert.equal(new Set(objets.map(p=>hash(p.map(x=>x.couleur)))).size,4);
  assert.notEqual(hash(objets[0].map(p=>p.tri)),hash(objets[2].map(p=>p.tri)));assert.notEqual(hash(objets[2]),hash(objets[3]));
  assert.equal(hash(creer({graine:66,niveau})),hash(objets[2]));assert.equal(hash(creer({graine:66,niveau,saison:'inconnue'})),hash(objets[2]));}});
test('déterminisme, vent, graines, options invalides et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const o=Object.freeze({graine:'oyat',niveau,saison:'hiver',vent:.4}),h=hash(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
  assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);assert.notEqual(hash(a.creer({...o,vent:0})),hash(a.creer({...o,vent:1})));
  const x=a.creer(o);x[0].tri[0][0][0]=999;x[0].couleur[0]=999;assert.equal(hash(a.creer(o)),h);}
  const h=hash(a.creer());for(const o of [null,false,NaN,'',{}, {graine:NaN,vent:Infinity,niveau:'1',saison:null}])assert.equal(hash(a.creer(o)),h);});
