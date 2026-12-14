import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-effrite-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,386,20261214,-17,0x7fffffff,0xffffffff,'rive','éclat',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,crypto:{getRandomValues:interdit},setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const points=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),d=u<v?1:-1;const list=edges.get(k)||[];if(list.length)parent[root(i)]=root(list[0][0]);list.push([i,d]);edges.set(k,list);}});
  for(const [k,list] of edges){assert.equal(list.length,2,piece.nom+' arête fermée '+k);assert.equal(list[0][1]+list[1][1],0,piece.nom+' orientation '+k);}
  const v=new Map();piece.tri.forEach((t,i)=>{const r=root(i),q=v.get(r)||{o:t[0],s:0};const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;v.set(r,q);});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=7&&pieces.length<=14);
  const names=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-bord-effrite-b-.+$/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);assert.ok([7,18.125,23,27].includes(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const a=t[j];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const normal of t.slice(3))assert.ok(dot(f,normal)/aire>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.ok(n<=(niveau===1?350:2400),'budget '+n);assert.ok(lisses>0);for(const mat of [7,18.125,23,27])assert.ok(mats.has(mat));
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>.043&&max[1]<.14);assert.equal(min[2],-.36);assert.ok(max[2]>=.68&&max[2]<=.72);
  return n;
}
function coupe(pieces,x){return pieces.filter(p=>/-(enrobe|terre)$/.test(p.nom)).map(p=>[p.nom,[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort()]);}
test('bord effrité : registre autonome, placement et source limitée',()=>{const {creer,placement}=charger();assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.ok(placement.rayon>=2&&placement.souplesse===0);assert.ok(placement.recul[0]===0&&placement.recul[1]===0);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('bord effrité : maillages, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);});
test('bord effrité : raccord exact aux deux extrémités, graines et LOD différents',()=>{const {creer}=charger(),ref=coupe(creer(),-2);for(const graine of graines)for(const niveau of [0,1]){const p=creer({graine,niveau});assert.deepEqual(coupe(p,-2),ref);assert.deepEqual(coupe(p,2),ref);}});
test('bord effrité : déterminisme, variantes et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),attendu=hash(p);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),attendu);h.push(attendu);}assert.equal(new Set(h).size,graines.length);}for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));});
test('bord effrité : saisons limitées à l’herbe, hiver plus court',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:386,niveau,saison}));const sol=v=>v.filter(q=>q.mat!==27);const herbe=v=>v.filter(q=>q.mat===27);for(const q of p)assert.equal(hash(sol(q)),hash(sol(p[0])));assert.equal(new Set(p.map(v=>hash(herbe(v)))).size,4);const haut=v=>Math.max(...herbe(v).flatMap(q=>q.tri.flatMap(t=>t.slice(0,3).map(p=>p[1]))));assert.ok(haut(p[3])<haut(p[0]));assert.equal(hash(creer({graine:386,niveau})),hash(p[2]));assert.equal(hash(creer({graine:386,niveau,saison:'invalide'})),hash(p[2]));}});
