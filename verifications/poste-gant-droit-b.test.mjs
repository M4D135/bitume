import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='gant-droit-b';
const source=readFileSync(new URL('../src/poste/gant-droit-b.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cuir patine',''];
function charger(){const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];}
// Vérifie la fermeture et l'orientation de chaque composante, y compris les coutures.
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' sens '+k);}
  const v=new Map();p.tri.forEach((t,i)=>{const j=root(i);if(!v.has(j))v.set(j,{o:t[0],s:0});const q=v.get(j),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const {s} of v.values())assert.ok(s>0,p.nom+' volume '+s);}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-gant-droit-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    n+=p.tri.length;for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[i][k]);hi[k]=Math.max(hi[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle dégénéré');for(const v of t.slice(3))assert.ok(dot(f,v)/a>1e-8,p.nom+' normale inversée');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}volumes(p);}
  assert.ok(lisses>0);assert.ok(n<=(niveau===1?1100:7000),'budget '+n);
  for(const suffixe of ['cuir','doigts','pouce','paume','rouge','ourlet'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  if(niveau===0)for(const suffixe of ['fil','surpiqure','tranche'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(Math.abs(lo[1])<1e-9);const d=hi.map((v,i)=>v-lo[i]);
  assert.ok(d[0]>.08&&d[0]<.12,'épaisseur '+d[0]);assert.ok(d[1]>.10&&d[1]<.16,'hauteur '+d[1]);assert.ok(d[2]>.15&&d[2]<.20,'longueur '+d[2]);return n;}
test('module autonome, placement et limite de taille',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.15);assert.ok(p.placement.pas>0);assert.equal(p.placement.recul.length,2);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, graines distinctes et LOD réduit',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const x=hash(a.creer(o));a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),x);assert.equal(hash(b.creer(o)),x);h.push(x);}assert.equal(new Set(h).size,h.length);}assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));});
test('saisons et vent sans effet sur le cuir, valeurs invalides stables',()=>{const p=charger(),h=hash(p.creer());for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({saison,vent:1})),h);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);for(const niveau of [null,'1',2,NaN])assert.equal(hash(p.creer({niveau})),h);});
test('créations indépendantes',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
