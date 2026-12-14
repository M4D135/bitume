import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='jeune-arbre-a';
const source=readFileSync(new URL('../src/poste/jeune-arbre-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jeune-arbre-a.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const budget=[14000,3000,500], saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,setTimeout:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["jeune-arbre-a"].creer(options)',ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
// Vérifie chaque composante fermée indépendamment ; ni inversion masquée
// par le volume des troncs, ni arêtes flottantes, ni trous aux raccords.
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sign=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sign]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' orientation');}
  const comps=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{origin:tr[0],v:0});const c=comps.get(k),[a,b,d]=tr.slice(0,3).map(p=>sub(p,c.origin));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
  return comps.size;
}
function verifier(pieces,niveau,rayon){
  let count=0,ymin=Infinity,ymax=-Infinity,troncs=0,feuilles=0,lisses=0;const noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-jeune-arbre-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    count+=p.tri.length;if(p.mat===27)feuilles+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(let i=0;i<6;i++){
      const a=tr[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3){ymin=Math.min(ymin,a[1]);ymax=Math.max(ymax,a[1]);assert.ok(Math.hypot(a[0],a[2])<=rayon);}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);
    }const [a,b,c,na,nb,nc]=tr,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12);for(const q of [na,nb,nc])assert.ok(dot(q,n)/area>0);
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-tronc'))troncs+=n;
  }
  assert.equal(troncs,3,'trois tiges distinctes');assert.ok(lisses>0);assert.ok(count<=budget[niveau]);assert.ok(Math.abs(ymin)<1e-8);assert.ok(ymax>=3.9&&ymax<=4.16);
  return {count,feuilles};
}
test('module autonome, taille et placement',()=>{const {placement:p,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>0);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g,''),/\b(?:document|window|fetch|Math\.random|Date|require|Image|importScripts)\b/);});
for(const niveau of [0,1,2])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{const {creer,placement}=charger();for(const graine of graines){const c=[];for(const saison of saisons)c.push(verifier(creer({graine,niveau,saison,vent:.65}),niveau,placement.rayon));assert.ok(c[3].feuilles<c[2].feuilles*.3,'chute du feuillage');assert.ok(c[2].feuilles>0);}});
test('déterminisme, palettes, vent, options et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:46,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);assert.notEqual(h,hash(a.creer({...o,graine:47})));assert.notEqual(h,hash(a.creer({...o,vent:1})));assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer({...o,saison:'inconnue'})),h);assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),h);}});
