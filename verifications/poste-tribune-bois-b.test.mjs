import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tribune-bois-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,427,20261214,-17,0xffffffff,'tribune',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,window:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin',nom]);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:3000});}finally{delete c.o;}}};
}
function volumes(p){
  const ar=new Map(), id=new Map(), parents=p.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(v){const k=JSON.stringify(v);if(!id.has(k))id.set(k,id.size);return id.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!ar.has(k))ar.set(k,[]);const e=ar.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const [k,e] of ar){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const v=new Map();p.tri.forEach((t,i)=>{const k=racine(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-tribune-bois-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,23,29.125,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const q of t.slice(3))assert.ok(dot(f,q)/a>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.equal(n,niveau===0?5932:896);assert.ok(n<=(niveau===0?6000:900));assert.ok(lisses>0);
  assert.equal(min[2],-4);assert.equal(max[2],4);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>3.65&&max[1]<3.85);assert.ok(max[0]-min[0]>4&&max[0]-min[0]<4.12);
  for(const k of ['charpente','toile','rail','pierre','acier','bois0','bois1','bois2'])assert.ok(noms.has('poste-'+nom+'-'+k));
  const assises=pieces.filter(p=>/^poste-tribune-bois-b-bois/.test(p.nom)).flatMap(p=>p.tri);
  for(const y of [.61,.97,1.33,1.69])assert.ok(assises.some(t=>t.slice(0,3).every(v=>Math.abs(v[1]-y)<.065)&&Math.abs(t[0][2]-t[1][2])>1));
}
test('registre autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>=8&&placement.rayon>=4);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité des graines, saisons sans végétation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.7})),h);}assert.equal(hs.size,graines.length);}});
test('options invalides et créations indépendantes',()=>{const {creer}=charger(),h=hash(creer());for(const g of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(creer({graine:g})),h);for(const o of [null,false,2,'1'])assert.equal(hash(creer(o)),h);for(const niveau of [0,1]){const o={graine:427,niveau},p=creer(o),q=creer(o),h=hash(q);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(creer(o)),h);}});
