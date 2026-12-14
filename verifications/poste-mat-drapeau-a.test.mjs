import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='mat-drapeau-a';
const source=readFileSync(new URL('../src/poste/mat-drapeau-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mat-drapeau-a.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0xffffffff,'circuit',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const module=c.BITUME.poste[nom];
  return {placement:module.placement,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['mat-drapeau-a'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
// La toile est fermée globalement, ses coutures de couleur partagent leurs sommets.
function verifierFermeture(pieces){
  const triangles=pieces.flatMap(p=>p.tri),edges=new Map(),vertices=new Map();
  const parent=triangles.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  triangles.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const volumes=new Map();triangles.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const r=volumes.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,r.o));r.v+=dot(a,cross(b,c))/6;});
  for(const r of volumes.values())assert.ok(r.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  const noms=new Set(),mats=new Set([1.125,7.375,23,29.125]);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],tmin=[Infinity,Infinity,Infinity],tmax=[-Infinity,-Infinity,-Infinity];
  let count=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-mat-drapeau-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    const tissu=/-(creme|charbon)$/.test(p.nom);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);if(tissu){tmin[k]=Math.min(tmin[k],v[k]);tmax[k]=Math.max(tmax[k],v[k]);}}}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,'normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
  }
  for(const k of ['acier','poulie','drisse','ourlet','creme','charbon'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.equal(count,niveau===0?2164:344);assert.ok(count<=(niveau===0?2200:350));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-6)<1e-8,'mât 6 m, sol 0');
  assert.ok(Math.abs(tmin[0]-.118)<.002&&tmax[0]-tmin[0]>=1.43&&tmax[0]-tmin[0]<=1.503,'envergure nominale 1,5 m');
  assert.ok(tmax[1]<=5.80&&tmin[1]>=4.62,'toile suspendue');
  assert.ok(tmax[2]-tmin[2]>.10&&tmax[2]-tmin[2]<.65,'plis en volume');
  assert.ok(min[0]>=-.23&&max[0]<=1.65&&min[2]>=-.40&&max[2]<=.45,'encombrement');
  verifierFermeture(pieces);
}
test('registre autonome, placement et source bornée',()=>{
  const {placement,creer}=charger();assert.equal(Buffer.byteLength(source,'utf8')<=14000,true);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>=1.65);assert.ok(placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);
  assert.equal(hash(creer()),hash(creer({})));assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, fermeture et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const vent of [0,.65,1])verifier(creer({graine,niveau,vent}),niveau);
});
test('saisons sans effet sur une pièce non végétale, vent borné',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const o={niveau,graine:46};const ref=hash(creer(o));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({...o,saison})),ref);
    for(const vent of [NaN,Infinity,-Infinity,undefined,null,'fort'])assert.equal(hash(creer({...o,vent})),ref);
    assert.equal(hash(creer({...o,vent:-8})),hash(creer({...o,vent:0})));assert.equal(hash(creer({...o,vent:8})),hash(creer({...o,vent:1})));
    assert.notEqual(hash(creer({...o,vent:0})),hash(creer({...o,vent:1})));
  }
});
test('déterminisme inter-VM, options invalides et tableaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine,vent:.65}),ref=hash(a.creer(o));variantes.add(ref);
      a.creer({niveau:1-niveau,graine:2});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
      const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);}
    assert.ok(variantes.size>1);for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(a.creer({niveau,graine})),hash(a.creer({niveau})));
  }
});
