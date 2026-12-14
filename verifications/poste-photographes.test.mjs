import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/photographes.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/photographes.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,122,20261214,-17,0xffffffff,'pluie',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste.photographes,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste.photographes.creer(options)',contexte,{timeout:4000});}finally{delete contexte.options;}}};
}
// Vérifier fermeture et orientation, y compris les capuches et pare-soleil creux.
function volumes(piece){const ids=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);});for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const comps=new Map();piece.tri.forEach((t,i)=>{const id=root(i);if(!comps.has(id))comps.set(id,{p:t[0],v:0});const c=comps.get(id);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.p));c.v+=dot(a,cross(b,d))/6;});for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=10);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;for(const p of pieces){assert.match(p.nom,/^poste-photographes-/);assert.equal(p.groupe,'photographes');assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}assert.ok(Math.hypot(t[i][0],t[i][2])<=1.55);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(f,v)/a>1e-8);if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}volumes(p);}
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?1100:9000),'budget '+n);assert.ok(Math.abs(min[1])<1e-8,'sol '+min[1]);assert.ok(max[1]>1.65&&max[1]<1.95);assert.ok(max[0]-min[0]>1&&max[0]-min[0]<1.8);assert.ok(max[2]-min[2]>1.6&&max[2]-min[2]<2.1);for(const nom of ['ocre','bleu','peau','boitier','fut','bague','verre','sac','bottes'])assert.ok(noms.has('poste-photographes-'+nom));
  const haut=k=>Math.max(...pieces.find(p=>p.nom==='poste-photographes-'+k).tri.flatMap(t=>t.slice(0,3).map(v=>v[1])));assert.ok(haut('ocre')-haut('bleu')>.35,'accroupi et debout');return n;
}
test('registre autonome, taille et placement',()=>{const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['photographes','temoin']);assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.souplesse===0&&p.raccord===0);verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('graine, saisons sans changement pour des objets non végétaux, déterminisme inter-VM',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:122,niveau});const attendu=hash(a.creer(opts));for(const saison of saisons)assert.equal(hash(a.creer({...opts,saison})),attendu);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(opts)),attendu);assert.equal(hash(b.creer(opts)),attendu);assert.notEqual(hash(a.creer({graine:123,niveau})),attendu);const p=a.creer(opts);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(opts)),attendu);}});
test('valeurs invalides et LOD numérique',()=>{const {creer}=charger(),def=hash(creer());for(const g of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(creer({graine:g})),def);for(const n of [null,NaN,'1',2,-1])assert.equal(hash(creer({niveau:n})),def);assert.notEqual(hash(creer({niveau:1})),def);});
