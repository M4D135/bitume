import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='helicoptere-fin-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);return c.BITUME.poste[nom];}
// Vérifie chaque composante fermée, même si plusieurs volumes partagent une matière.
function verifierVolume(p){const e=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;const l=e.get(k)||[];if(l.length)parents[root(i)]=root(l[0][0]);l.push([i,s]);e.set(k,l);}});
  for(const l of e.values()){assert.equal(l.length,2,p.nom+' arête fermée');assert.equal(l[0][1]+l[1][1],0,p.nom+' orientation');}
  const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const {v} of volumes.values())assert.ok(v>0,p.nom+' volume extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let tris=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);tris+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle dégénéré');for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,p.nom+' normale sortante');}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;for(const v of t.slice(0,3))for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}}
    verifierVolume(p);
  }
  for(const k of ['rouge','creme','bulle','treillis','patins','rotor','anticouple'])assert.ok(noms.has('poste-'+nom+'-'+k));assert.ok(lisses>0);assert.ok(tris<=(niveau===1?1100:7000));assert.ok(hi[0]-lo[0]>=8.85&&hi[0]-lo[0]<=9.15);assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>=3&&hi[1]<3.3);assert.ok(hi[2]-lo[2]>8.7&&hi[2]-lo[2]<9.15);return tris;}
const graines=[0,1,46,20261214,-17,0xffffffff,'hangar',''];
test('module autonome, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);const q=p.placement;assert.ok(q.recul[0]>q.rayon&&q.recul[1]>=q.recul[0]&&q.pas>2*q.rayon);assert.equal(q.souplesse,0);assert.equal(q.raccord,0);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, diversité, indépendance entre VM et saisons',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),x=hash(p);h.push(x);a.creer({niveau:1-niveau,graine:99});assert.equal(hash(a.creer(o)),x);assert.equal(hash(b.creer(o)),x);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),x);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),x);}assert.equal(new Set(h).size,h.length);}});
test('options invalides, défaut automne et simplification',()=>{const p=charger(),d=hash(p.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(p.creer(o)),d);assert.equal(hash(p.creer({saison:'automne'})),d);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));});
