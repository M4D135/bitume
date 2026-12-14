import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='about-glissiere-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0xffffffff,'about','',NaN,Infinity,null];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,placement:contexte.BITUME.poste[nom].placement,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["about-glissiere-a"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifierVolumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const e=volumes.get(r);const [a,b,c]=t.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;});
  for(const e of volumes.values())assert.ok(e.v>0,piece.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-about-glissiere-a-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,7,7.375,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[i][k]);hi[k]=Math.max(hi[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : aire positive');for(const v of t.slice(3))assert.ok(dot(v,f)/a>1e-8,p.nom+' : normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    verifierVolumes(p);
  }
  assert.ok(n<=(niveau===1?400:2500));assert.ok(lisses>0);assert.equal(lo[1],0);assert.ok(hi[1]>=.75&&hi[1]<=.77);assert.ok(hi[0]-lo[0]>=3.85&&hi[0]-lo[0]<=4.05);assert.ok(hi[2]-lo[2]<.40);
  const rail=pieces.find(p=>p.nom.endsWith('lisse-galvanisee'));assert.ok(rail);
  const v=rail.tri.flatMap(t=>t.slice(0,3));assert.ok(v.some(p=>p[0]>1.80&&p[1]===0),'nez au sol');assert.ok(v.some(p=>p[0]===-2&&p[1]>.75),'raccord haut');
  assert.ok(noms.has('poste-'+nom+'-reflecteur'));return n;
}
test('registre autonome, placement et source bornée',()=>{
  const {contexte,placement,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]&&placement.pas>0&&placement.rayon>0);
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\.random\s*\(|\bDate\s*\(|\b(?:fetch|require|document|window)\s*\(/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur acier et graine diversifiée',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.8})),h);}assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));}});
test('LOD réduit et aucune donnée mutable partagée',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));});
