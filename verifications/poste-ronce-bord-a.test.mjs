import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ronce-bord-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,278,20261214,-17,0x7fffffff,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};const ctx=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  assert.equal(typeof poste.creer,'function');assert.equal(Object.keys(ctx.BITUME.poste).length,2);
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),parents=piece.tri.map((_,i)=>i),root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(v=>JSON.stringify(v));for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],key=x<y?x+'|'+y:y+'|'+x,s=x<y?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],v:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,lo=Infinity,hi=-Infinity,sol=Infinity,h=0;const noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-ronce-bord-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){lo=Math.min(lo,v[2]);hi=Math.max(hi,v[2]);sol=Math.min(sol,v[1]);h=Math.max(h,v[1]);assert.ok(Math.hypot(v[0],v[2])<=.82);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8);}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(Math.abs(hi-lo-1.4)<1e-8);assert.ok(Math.abs(sol)<1e-8);assert.ok(h>.25&&h<.8);assert.ok(lisses>0);
  assert.ok(total<=(niveau===0?2600:400));assert.ok(noms.has('poste-'+nom+'-aiguillons'));assert.ok(noms.has('poste-'+nom+'-cannes'));
  assert.equal(noms.has('poste-'+nom+'-fleurs'),saison==='printemps');assert.equal(noms.has('poste-'+nom+'-mures'),saison==='ete'||saison==='automne');return total;
}
test('enveloppe autonome, placement, taille et options par défaut',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\b(?:import|export|document|window|require)\b/);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon>=.7);assert.equal(p.raccord,0);
  const ref=hash(creer());for(const o of [null,{},false,{graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'},{saison:'automne'}])assert.equal(hash(creer(o)),ref);
});
for(const niveau of [0,1])test('géométrie et budgets, quatre saisons, niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===0?-1:graine===1?1:0}),niveau,saison);
});
test('saisons : feuillage, floraison, fructification, hiver dégagé',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:278,niveau,saison}));assert.equal(new Set(p.map(hash)).size,4);
    const feuilles=x=>x.filter(p=>p.nom.includes('folioles')).reduce((n,p)=>n+p.tri.length,0);assert.ok(feuilles(p[3])<feuilles(p[0]));
    const mures=x=>x.find(p=>p.nom.endsWith('-mures')).couleur;assert.notEqual(hash(mures(p[1])),hash(mures(p[2])));}
});
test('déterminisme, vent, changement de graine, aucun état mutable partagé',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);
    assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}
});
