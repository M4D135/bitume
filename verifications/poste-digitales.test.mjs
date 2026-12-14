import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/digitales.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/digitales.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,70,20261214,-17,0xffffffff,'lisière',''];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste.digitales.creer(o)',c,{timeout:3000});}finally{delete c.o;}}};
}
function volumes(p){const vertices=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,v<w?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const components=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!components.has(k))components.set(k,{o:t[0],v:0});const c=components.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of components.values())assert.ok(c.v>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau,saison){assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);let total=0,min=Infinity,max=-Infinity,lisses=0;const noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-digitales-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'digitales');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}for(const [x,y,z] of t.slice(0,3)){min=Math.min(min,y);max=Math.max(max,y);assert.ok(Math.hypot(x,z)<=1.35);}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' triangle non dégénéré');for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' normale extérieure');}if(dot(ns[0],ns[1])<.99999)lisses++;}
    volumes(p);
  }
  assert.ok(total<=(niveau===1?320:3000),'budget '+total);assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-8);assert.ok(max>=(saison==='printemps'?1.03:1.26)&&max<=1.30,'hauteur '+max);
  const has=p=>[...noms].some(n=>n.includes(p));assert.ok(has('tiges')&&has('feuilles'));
  if(saison==='ete'||saison==='automne'){assert.ok(has('cloches-pourpres'));assert.ok(has('fleurs-roses'));}else{assert.ok(!has('cloches-pourpres')&&!has('fleurs-roses'));}
  if(saison==='printemps')assert.ok(has('boutons'));if(saison==='hiver'||saison==='automne')assert.ok(has('capsules'));if(saison==='automne'&&niveau===0)assert.ok(has('soies'));
  return total;
}
test('registre autonome, taille et placement',()=>{const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['digitales','temoin']);assert.ok(Buffer.byteLength(source)<=14000);const p=c.BITUME.poste.digitales.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b/);verifier(creer(),0,'automne');});
for(const niveau of [0,1])test('géométrie, saisons, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const saison of saisons)for(const graine of graines)for(const vent of [-1,0,1])verifier(creer({niveau,saison,graine,vent}),niveau,saison);});
test('déterminisme, diversité, paramètres invalides et valeurs par défaut',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const saison of saisons){const o=Object.freeze({graine:'lisière',niveau,saison,vent:.3});const h=hash(a.creer(o));a.creer({graine:1,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:2})),h);assert.notEqual(hash(a.creer({...o,vent:-.3})),h);}
  const h=hash(a.creer());for(const o of [null,false,0,'',{}, {graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'},{graine:[],saison:'__proto__'}])assert.equal(hash(a.creer(o)),h);
  for(const niveau of [0,1])assert.equal(new Set(saisons.map(saison=>hash(a.creer({niveau,saison})))).size,4);
});
test('pas de partage mutable entre créations',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
