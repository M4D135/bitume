import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='diffuseur-arriere-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,418,20261214,-17,0x7fffffff,0xffffffff,'bitume','', 'carbone'];
function charger(){const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return contexte.BITUME.poste[nom];}
// Vérifie chaque composante fermée par arêtes et volume signé.
function volumes(piece){const edges=new Map(),parent=piece.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3];
    const k=Math.min(u,v)+','+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comp=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:tri[0],v:0,z:0,n:0});
    const c=comp.get(k);const [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;c.z+=tri[0][2];c.n++;});
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return [...comp.values()].map(c=>c.z/c.n);}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set(),cloisons=[];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,7.375,16,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;}
    const c=volumes(p);if(/-(cloisons|joues)$/.test(p.nom))cloisons.push(...c);
  }
  assert.ok(total<=(niveau===1?500:3500));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-1)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.24&&max[1]<.31);
  assert.ok(max[0]-min[0]>.64&&max[0]-min[0]<.70);assert.ok(min[2]>=-.500001&&max[2]<=.500001);
  assert.equal(cloisons.length,6);cloisons.sort((a,b)=>a-b);for(let i=1;i<6;i++)assert.ok(cloisons[i]-cloisons[i-1]>.14);
  const feu=pieces.find(p=>p.nom.endsWith('-lentille'));assert.equal(feu.mat,16);assert.ok(feu.couleur[0]>.25&&feu.couleur[0]>10*feu.couleur[1]);
  const vp=feu.tri.flatMap(t=>t.slice(0,3));assert.ok(Math.abs((Math.min(...vp.map(v=>v[2]))+Math.max(...vp.map(v=>v[2])))/2)<.003);
  assert.ok(vp.every(v=>v[0]<-.33&&v[1]>.21));return total;}

test('enveloppe autonome, placement et taille',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const d=p.placement;assert.equal(d.souplesse,0);assert.equal(d.raccord,0);assert.ok(d.rayon>=.5&&d.pas>0&&d.recul.length===2);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, cinq veines et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('graines, saisons inertes (pièce mécanique), déterminisme entre VM',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));variantes.add(h);
    a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}
    assert.equal(variantes.size,graines.length);}});
test('replis non finis, LOD distinct, absence de tableaux partagés',()=>{const p=charger();const h=hash(p.creer());
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);
  for(const o of [null,false,0,'',{}])assert.equal(hash(p.creer(o)),h);
  assert.ok(verifier(p.creer({niveau:1}),1)<verifier(p.creer(),0));
  const a=p.creer(),b=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
