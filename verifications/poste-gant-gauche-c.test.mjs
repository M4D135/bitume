import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-gauche-c';
const source=readFileSync(new URL('../src/poste/gant-gauche-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-gauche-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'cuir',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["gant-gauche-c"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};}
// Vérifie la fermeture orientée de chaque volume, même quand les normales
// sont scindées à une couture. Compte également les quatre doigts distincts.
function volumes(piece){const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((t,i)=>{const ids=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}});
  for(const [key,e] of edges){assert.equal(e.length,2,piece.nom+' arête fermée '+key);assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' volume positif');return vs.size;}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=6);
  const names=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let n=0,smooth=0,rayon=Infinity;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' vecteur fini');
      if(i<3){v.forEach((x,j)=>{lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x);});if(p.nom.endsWith('quatre-doigts'))rayon=Math.min(rayon,Math.hypot(v[0],v[2]));}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' face non dégénérée');
      for(const v of t.slice(3))assert.ok(dot(f,v)/a>0,p.nom+' normale extérieure');if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))smooth++;}
    const comp=volumes(p);if(p.nom.endsWith('quatre-doigts'))assert.equal(comp,4,'quatre doigts fermés');}
  for(const suffix of ['dos-cuir','quatre-doigts','pouce','renfort-paume','bande-rouge','liseres-cuir'])assert.ok(names.has('poste-'+nom+'-'+suffix));
  assert.ok(n<=(niveau===0?7000:1100));assert.ok(smooth>0);assert.ok(Math.abs(lo[1])<1e-9);assert.ok(hi[1]>.10&&hi[1]<.12);
  assert.ok(hi[2]-lo[2]>.10&&hi[2]-lo[2]<.12);assert.ok(hi[0]-lo[0]>.08&&hi[0]-lo[0]<.10);
  // Diamètre 26 mm, compression admissible du cuir inférieure à 1.5 mm.
  assert.ok(rayon>.0115&&rayon<.0145,'jeu radial autour de la jante');return n;}
test('registre autonome, taille et placement',()=>{const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const placement=c.BITUME.poste[nom].placement;
  assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.10);assert.ok(placement.pas>0);assert.equal(placement.recul.length,2);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, normales, dimensions et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, options invalides, saisons neutres et variation des graines',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const opts=Object.freeze({graine:46,niveau});const h=hash(a.creer(opts));assert.equal(h,hash(b.creer(opts)));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(h,hash(a.creer({...opts,saison,vent:10})));
    for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(h,hash(a.creer({graine,niveau})));
    const variantes=graines.map(graine=>hash(a.creer({graine,niveau})));assert.equal(new Set(variantes).size,graines.length);assert.equal(h,hash(a.creer(opts)));}
  assert.equal(hash(a.creer(null)),hash(a.creer()));assert.equal(hash(a.creer({niveau:'1'})),hash(a.creer()));});
test('LOD réduit, tableaux indépendants',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b),n=p=>p.reduce((s,x)=>s+x.tri.length,0);
  assert.ok(n(creer({niveau:1}))<n(a)*.2);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
