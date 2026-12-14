import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/clematite.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/clematite.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,57,20261214,-17,0xffffffff,'clématite',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {poste:contexte.BITUME.poste.clematite,contexte,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste.clematite.creer(options)',contexte,{timeout:3000});}finally{delete contexte.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}}
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const composantes=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!composantes.has(k))composantes.set(k,{o:t[0],v:0});const c=composantes.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;}
  for(const c of composantes.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],bois=[];
  for(const p of pieces){assert.match(p.nom,/^poste-clematite-.+$/);assert.equal(p.groupe,'clematite');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}if(/-bois(?:Gris)?$/.test(p.nom))bois.push(t[i]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.ok(total<=(niveau===1?400:3600),'budget '+total);assert.ok(lisses>0);
  assert.ok(Math.abs(Math.max(...bois.map(p=>p[0]))-Math.min(...bois.map(p=>p[0]))-3)<1e-9,'clôture 3 m');
  assert.ok(Math.abs(min[1])<1e-9,'sol '+min[1]);assert.ok(max[1]>=1.43&&max[1]<=1.65,'hauteur '+max[1]);
  assert.ok(min[0]>=-1.8&&max[0]<=1.8&&min[2]>=-.65&&max[2]<=.65,'encombrement');
  const feuille=[...noms].some(n=>/-(vert\d|or\d|roux)$/.test(n));assert.equal(feuille,saison!=='hiver');
  assert.equal(noms.has('poste-clematite-fleur'),saison==='ete');assert.equal(noms.has('poste-clematite-argent'),saison==='automne'||saison==='hiver');
  return total;
}
test('registre autonome, placement, taille et options par défaut',()=>{
  const {poste,contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['clematite','temoin']);assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>poste.placement.recul[0]);assert.ok(poste.placement.pas>0&&poste.placement.rayon>=1.5&&poste.placement.souplesse>=0&&poste.placement.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  const def=hash(creer());for(const o of [undefined,null,{},false,{graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity}])assert.equal(hash(creer(o)),def);assert.equal(hash(creer({saison:'automne'})),def);verifier(creer(),0,'automne');
});
for(const niveau of [0,1])test('géométrie, saisons, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,saison,niveau,vent}),niveau,saison);
});
test('déterminisme, vent, saison et variation de graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const saison of saisons){const options=Object.freeze({graine:57,niveau,saison,vent:.35}),h=hash(a.creer(options));a.creer({graine:1});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);assert.notEqual(hash(a.creer({...options,graine:58})),h);assert.notEqual(hash(a.creer({...options,vent:-.35})),h);}
  for(const niveau of [0,1])assert.equal(new Set(saisons.map(saison=>hash(a.creer({niveau,saison})))).size,4);
});
test('aucun tableau mutable partagé entre créations',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
