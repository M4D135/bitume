import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/chalet-neige.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/chalet-neige.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,131,-17,0xffffffff,20261214,'refuge',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin={intact:true};const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);assert.equal(Object.keys(ctx.BITUME.poste).length,2);
  const poste=ctx.BITUME.poste['chalet-neige'];return {poste,creer:o=>{ctx.o=o;try{return vm.runInContext("BITUME.poste['chalet-neige'].creer(o)",ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
function volumes(p){
  const vertices=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;const list=edges.get(k)||[];if(list.length)parents[root(i)]=root(list[0][0]);list.push([i,s]);edges.set(k,list);}});
  for(const [k,list] of edges){assert.equal(list.length,2,p.nom+' arête fermée '+k);assert.equal(list[0][1]+list[1][1],0,p.nom+' sens '+k);}
  const groupes=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!groupes.has(r))groupes.set(r,{o:t[0],v:0});const g=groupes.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,g.o));g.v+=dot(a,cross(b,c))/6;});for(const g of groupes.values())assert.ok(g.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),mats=new Set([7,17,18.125,23,26]);const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-chalet-neige-/);assert.equal(p.groupe,'chalet-neige');assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');for(let i=0;i<3;i++){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}assert.ok(Math.abs(Math.hypot(...t[i+3])-1)<1e-6);assert.ok(dot(face,t[i+3])/aire>1e-8,p.nom+' normale sortante');}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  for(const n of ['pierre0','bois','neige','glace','volets','vitres'])assert.ok(noms.has('poste-chalet-neige-'+n));
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?8000:1000));assert.ok(Math.abs(min[0]+4)<1e-8&&Math.abs(max[0]-4)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&max[1]>4.8&&max[1]<5.1);assert.ok(min[2]>=-3&&max[2]<=3&&max[2]-min[2]>5.7);return total;
}
test('enveloppe autonome, placement et taille',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest)\b|Math\.random/);assert.ok(poste.placement.recul[0]>poste.placement.rayon);assert.ok(poste.placement.pas>2*poste.placement.rayon);assert.equal(poste.placement.raccord,0);assert.equal(poste.placement.souplesse,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, cotes, budget et saisons LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({niveau,graine,saison}),niveau);});
test('déterminisme, graines, saisons et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const x=a.creer(o),h=hash(x);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);hs.add(h);}assert.equal(hs.size,graines.length);const neige=s=>a.creer({niveau,saison:s}).find(p=>p.nom.endsWith('-neige'));assert.equal(new Set(saisons.map(s=>hash(neige(s)))).size,4);assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,saison:'automne'})));}for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));assert.equal(hash(a.creer({niveau:NaN,saison:'x'})),hash(a.creer()));});
