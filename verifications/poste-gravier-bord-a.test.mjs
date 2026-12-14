import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='gravier-bord-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,294,20261214,-17,0x7fffffff,0xffffffff,'gravier','',NaN,Infinity];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:c.BITUME.poste[nom],creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:3000});}finally{delete c.o;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const cle=JSON.stringify(p);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],cle=Math.min(u,v)+','+Math.max(u,v);if(!aretes.has(cle))aretes.set(cle,[]);const ar=aretes.get(cle);if(ar.length)parents[racine(i)]=racine(ar[0].i);ar.push({i,s:u<v?1:-1});}});
  for(const a of aretes.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0].s+a[1].s,0,'arête orientée');}
  const groupes=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!groupes.has(k))groupes.set(k,[]);groupes.get(k).push(t);});
  return [...groupes.values()].map(tri=>{
    const origine=tri[0][0];let volume=0;const points=new Map();
    for(const t of tri){const [a,b,c]=t.slice(0,3).map(p=>sub(p,origine));volume+=dot(a,cross(b,c))/6;for(const p of t.slice(0,3))points.set(JSON.stringify(p),p);}
    assert.ok(volume>0,'faces extérieures');return {tri,points:[...points.values()]};
  });
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,4);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;const pierres=[];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([7,23].includes(p.mat));assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);for(const v of t.slice(3))assert.ok(dot(v,n)>aire*1e-8,'normale extérieure');if(hash(t[3])!==hash(t[4]))lisses++;
    }
    const vs=volumes(p);if(p.mat===7){assert.equal(vs.length,1);continue;}
    for(const {tri,points} of vs){let d=0;for(const a of points)for(const b of points)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));assert.ok(d>=.01-1e-9&&d<=.04+1e-9,'diamètre '+d);assert.ok([10,12,14].includes(tri.length));pierres.push(hash(tri));}
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?3500:450),'budget');assert.equal(min[1],0);assert.ok(max[1]<=.04);assert.ok(Math.abs(min[0]+1)<1e-9&&Math.abs(max[0]-1)<1e-9);assert.ok(Math.abs(min[2]+.3)<1e-9&&Math.abs(max[2]-.3)<1e-9);
  assert.ok(niveau===0?pierres.length===260:pierres.length>=25&&pierres.length<45,'nombre de pierres');return {total,pierres};
}
test('module autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,.08],pas:2,souplesse:0,rayon:Math.hypot(1,.3),raccord:0});assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('volumes, NaN, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('LOD conserve une sous-sélection géométriquement identique',()=>{const {creer}=charger();for(const graine of [0,294,20261214]){const a=verifier(creer({graine,niveau:0}),0),b=verifier(creer({graine,niveau:1}),1);const proches=new Set(a.pierres);for(const h of b.pierres)assert.ok(proches.has(h));}});
test('saisons et vent sans effet sur la roche, graines distinctes et déterminisme',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=hash(a.creer({graine:294,niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({graine:294,niveau,saison,vent:1})),h);assert.notEqual(hash(a.creer({graine:295,niveau})),h);assert.equal(hash(b.creer({graine:294,niveau})),h);assert.equal(hash(a.creer({graine:294,niveau})),h);}});
test('créations indépendantes et options invalides',()=>{const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[1].couleur[0]=100;a[1].tri[0][0][0]=100;a[1].tri[0][3][0]=100;assert.equal(hash(b),h);for(const o of [null,NaN,'x',{}, {graine:Infinity}, {graine:294,niveau:'1'}])assert.equal(hash(creer(o)),h);});
