import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tracteur.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tracteur.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'circuit','tracteur',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function charger(){
 const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
 const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
 const temoin=Object.freeze({intact:true});
 const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
 script.runInContext(contexte,{timeout:1000});
 assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
 assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','tracteur']);
 const poste=contexte.BITUME.poste.tracteur;
 return {poste,creer:options=>{contexte.o=options;try{return vm.runInContext('BITUME.poste.tracteur.creer(o)',contexte,{timeout:2500});}finally{delete contexte.o;}}};
}
// Vérifie la fermeture des volumes, leur orientation et le volume signé.
function volumes(piece){
 const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
 function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
 function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
 for(const [i,t] of piece.tri.entries()){
  const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}
 }
 for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
 const vs=new Map();for(const [i,t] of piece.tri.entries()){const k=racine(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;}
 for(const {v} of vs.values())assert.ok(v>1e-12,piece.nom+' : volume sortant positif');
}
function verifier(pieces,niveau){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
 assert.ok(pieces.length>0&&pieces.length<=14);
 for(const p of pieces){assert.match(p.nom,/^poste-tracteur-.+$/);assert.equal(p.groupe,'tracteur');assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
  for(const t of p.tri){total++;assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
   const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale sortante');if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-6))lisses++;
  }volumes(p);
 }
 for(const k of ['jaune','gomme','acier','godet','chrome','boue','verre'])assert.ok(noms.has('poste-tracteur-'+k),k+' présent');
 assert.ok(lisses>0);assert.ok(total<=(niveau===1?1100:9000),'budget '+total);assert.ok(Math.abs(min[0]+2.5)<1e-8&&Math.abs(max[0]-2.5)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=2.7&&max[1]<=2.9);assert.ok(max[2]-min[2]>=2.2&&max[2]-min[2]<=2.5);assert.ok(Math.max(Math.hypot(min[0],min[2]),Math.hypot(max[0],max[2]))<=2.9);
 return total;
}
test('tracteur : registre isolé, placement, autonomie et taille',()=>{const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.recul[0]>=poste.placement.rayon&&poste.placement.recul[1]>=poste.placement.recul[0]&&poste.placement.pas>2*poste.placement.rayon);assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('tracteur : normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('tracteur : saisons et vent sans effet sur ce véhicule rigide',()=>{const {creer}=charger();for(const niveau of [0,1]){const h=hash(creer({niveau}));for(const saison of saisons)for(const vent of [0,1])assert.equal(hash(creer({niveau,saison,vent})),h);}});
test('tracteur : graines, déterminisme entre VM, repli et isolation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const variantes=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine}),attendu=hash(a.creer(o));a.creer({niveau:1-niveau,graine:17});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);variantes.add(attendu);}assert.equal(variantes.size,graines.length);const def=hash(a.creer({niveau}));for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),def);const x=a.creer({niveau}),y=a.creer({niveau});x[0].couleur[0]=42;x[0].tri[0][0][0]=42;x[0].tri[0][3][0]=42;assert.equal(hash(y),def);assert.equal(hash(a.creer({niveau})),def);}});
