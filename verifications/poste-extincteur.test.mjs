import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/extincteur.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/extincteur.js'});
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'habitacle','extincteur',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste.extincteur,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste.extincteur.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie les volumes fermés indépendants, y compris les bagues creuses.
function verifierVolumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,index)=>{const a=t.slice(0,3).map(id);for(let i=0;i<3;i++){const u=a[i],v=a[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(index)]=root(e[0][0]);e.push([index,u<v?1:-1]);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' : arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée '+k);}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-extincteur-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'extincteur');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(f,v)/a>1e-8,p.nom+' : normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    verifierVolumes(p);
  }
  for(const nom of ['cuve','brides','patins','robinet','manometre','cadran','coupe-batterie','platine','fusibles-ambre','fusibles-bleus','fusibles-rouges','gaines'])assert.ok(noms.has('poste-extincteur-'+nom),nom+' conservé');
  assert.equal(n,niveau===0?4172:424);assert.ok(n<=(niveau===0?4200:450));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.18&&max[1]<.22);
  assert.ok(min[0]>=-.32&&max[0]<=.35&&max[0]-min[0]>.58);assert.ok(min[2]>=-.21&&max[2]<=.25&&max[2]-min[2]>.37);
  return n;
}
test('extincteur : module autonome, placement et taille',()=>{const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['extincteur','temoin']);assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.pas>0&&poste.placement.rayon>=.35);assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.recul.every(Number.isFinite));assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);verifier(creer(),0);});
for(const niveau of [0,1])test('extincteur : géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('extincteur : déterminisme intercalé, saisons invariantes et options gelées',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);assert.deepEqual(o,{graine,niveau});}});
test('extincteur : replis déterministes et diversité des graines',()=>{const {creer}=charger(),def=hash(creer());for(const o of [undefined,null,false,0,'x',{}])assert.equal(hash(creer(o)),def);for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);});
test('extincteur : tableaux indépendants',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
