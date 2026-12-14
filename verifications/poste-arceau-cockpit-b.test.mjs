import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='arceau-cockpit-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit','', 'arceau'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};
  const c=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,document:undefined,require:interdit,BITUME:{poste:{temoin}}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.opts=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(opts)',c,{timeout:2000});}finally{delete c.opts;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;const noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const vertex=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    p.tri.forEach((tr,i)=>{
      assert.equal(tr.length,6);
      for(const v of tr){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tr,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c])for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const ids=[a,b,c].map(vertex);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);
        if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
      }
    });
    for(const e of aretes.values()){assert.equal(e.length,2,p.nom+' : volume ouvert');assert.equal(e[0][1]+e[1][1],0,p.nom+' : orientation');}
    const volumes=new Map();p.tri.forEach((tr,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tr[0],v:0});const q=volumes.get(k),[a,b,c]=tr.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume inversé');
  }
  assert.ok(total<=(niveau===1?350:2400));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9,'sol y=0');assert.ok(max[1]>=.415&&max[1]<=.423,'hauteur de 42 cm');
  assert.ok(max[2]-min[2]>.34&&max[2]-min[2]<.40,'largeur du U');
  assert.ok(min[0]>-.28&&max[0]<.08,'encombrement longitudinal');
  assert.ok(noms.has('poste-'+nom+'-tube-chrome')&&noms.has('poste-'+nom+'-jambes-force')&&noms.has('poste-'+nom+'-boulons'));
  if(niveau===0)assert.ok(noms.has('poste-'+nom+'-soudures'));
  // Deux faces latérales du tube : diamètre de 40 mm au pied.
  const tube=pieces.find(p=>p.nom.endsWith('tube-chrome')),a=tube.tri[0][0];
  const ring=tube.tri.slice(0,(niveau===1?6:16)*2).filter((_,i)=>i%2===0).map(tr=>tr[0]);
  const diam=Math.max(...ring.map(v=>Math.hypot(...sub(v,a))));
  assert.ok(diam>=.039&&diam<=.041,'diamètre nominal de 40 mm');
  return total;
}
test('registre autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const {recul,pas,souplesse,rayon,raccord}=poste.placement;
  assert.ok(recul.length===2&&recul[0]>=0&&recul[1]>=recul[0]&&pas>0&&souplesse===0&&rayon>0&&raccord===0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|require|document|window)\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('LOD '+niveau+' : géométrie fermée, cotes, normales et budget',()=>{
  const {creer}=charger();for(const graine of [...graines,NaN,Infinity,null,{}])verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, graines variées et LOD réduit',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.8})),h);
    }assert.equal(empreintes.size,graines.length);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
  for(const o of [null,undefined,{},false,{graine:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('les créations ne partagent pas de tableaux mutables',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
