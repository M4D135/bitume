import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/sureau.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/sureau.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'sureau','cépée',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[[4188,4188,3930,468],[444,444,420,174]];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit,XMLHttpRequest:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste.sureau,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste.sureau.creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function volumes(piece){const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,s]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const vs=new Map();piece.tri.forEach((tr,i)=>{const k=racine(i);if(!vs.has(k))vs.set(k,{p:tr[0],v:0});const e=vs.get(k),[a,b,c]=tr.slice(0,3).map(p=>sub(p,e.p));e.v+=dot(a,cross(b,c))/6;});
  for(const e of vs.values())assert.ok(e.v>0,piece.nom+' volume sortant');
}
function verifier(ps,niveau,saison,placement){assert.ok(ps.length>0&&ps.length<=14);let count=0,ymin=Infinity,ymax=-Infinity,ray=0,lisses=0;const noms=new Set();
  for(const p of ps){assert.match(p.nom,/^poste-sureau-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'sureau');assert.ok([26,27,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(let i=0;i<6;i++){const v=tr[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);ray=Math.max(ray,Math.hypot(v[0],v[2]));}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of tr.slice(3))assert.ok(dot(f,n)/aire>1e-8);if(tr[3].some((x,i)=>Math.abs(x-tr[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.equal(count,budgets[niveau][saisons.indexOf(saison)]);assert.ok(count<=(niveau?450:4200));assert.ok(lisses>0);assert.ok(Math.abs(ymin)<1e-8);assert.ok(ymax>=2.8&&ymax<=3.2,`hauteur ${ymax}`);assert.ok(ray<=placement.rayon,`rayon ${ray}`);
  const present=prefix=>[...noms].some(n=>n.startsWith('poste-sureau-'+prefix));assert.ok(present('tronc')&&present('rameaux'));assert.equal(present('feuille'),saison!=='hiver');assert.equal(present('ombelles'),saison==='printemps');assert.equal(present('baies'),saison==='ete'||saison==='automne');
  return count;
}
test('sureau : registre autonome, placement et taille du fichier',()=>{const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['sureau','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));});
for(const niveau of [0,1])test('sureau : volumes, normales, cotes, saisons et budget L'+niveau,()=>{const {poste,creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [0,-1,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,poste.placement);});
test('sureau : saisons et continuité du tronc',()=>{const {creer}=charger();for(const niveau of [0,1]){const ps=saisons.map(saison=>creer({graine:46,niveau,saison}));assert.equal(new Set(ps.map(hash)).size,4);assert.equal(new Set(ps.map(p=>hash(p.find(x=>x.nom==='poste-sureau-tronc')))).size,1);const baies=ps[1].filter(p=>p.nom.includes('baies'));assert.ok(baies.every(p=>p.couleur.every(x=>x<.05)));const fleurs=ps[0].find(p=>p.nom.endsWith('ombelles'));assert.ok(fleurs.couleur.every(x=>x>.5));}});
test('sureau : déterminisme intercalé, nouvelles VM et graines distinctes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete',vent:.4});const v=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),v);assert.equal(hash(b.creer(o)),v);h.push(v);}assert.equal(new Set(h).size,h.length);}});
test('sureau : replis et vent borné',()=>{const {creer}=charger();const d=hash(creer());for(const o of [null,false,NaN,'',{}, {graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity}])assert.equal(hash(creer(o)),d);assert.equal(hash(creer({vent:9})),hash(creer({vent:1})));assert.notEqual(hash(creer({vent:1})),d);});
test('sureau : créations indépendantes',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
