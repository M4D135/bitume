import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pedale-accelerateur';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'atelier',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,setTimeout:interdit,setInterval:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const poste=c.BITUME.poste[nom];
  assert.equal(typeof poste.creer,'function');
  return {poste,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["pedale-accelerateur"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifie chaque arête, l'orientation cohérente et le volume signé de chaque
// composant fermé, y compris les arbres, rondelles et nervures disjointes.
function verifierVolumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0].i);
      e.push({i,sens:a<b?1:-1});
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0].sens+e[1].sens,0,piece.nom+' orientation');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{
    const r=root(i);if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});
    const c=volumes.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.origine));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of volumes.values())assert.ok(c.v>0,piece.nom+' volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pedale-accelerateur-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7.25].includes(p.mat));mats.add(p.mat);
    assert.ok(Array.isArray(p.couleur)&&p.couleur.length===3&&p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t)assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(let j=0;j<3;j++){
        const n=t[j+3];assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale extérieure');
        for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(total<=(niveau===1?500:4500));assert.ok(lisses>0);
  for(const mat of [1.125,1.25,7.25])assert.ok(mats.has(mat));
  for(const suffixe of ['fonderie','nervures','poli','gomme','chape','axe'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  if(niveau===0)for(const suffixe of ['usure','relief','rondelles'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(Math.abs(min[0]+.05)<1e-8&&Math.abs(max[0]-.05)<1e-8);
  assert.ok(Math.abs(min[2]+.03)<1e-8&&Math.abs(max[2]-.03)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.024&&max[1]<.030);
  // Les deux îlots de gomme sont physiquement aux deux extrémités.
  const gomme=pieces.find(p=>p.nom.endsWith('-gomme'));
  const xs=gomme.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]));
  assert.ok(xs.every(x=>Math.abs(x)>=.03-1e-8));assert.ok(Math.min(...xs)<-.048&&Math.max(...xs)>.048);
  return total;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.pas>0&&p.rayon>=Math.hypot(.05,.03)&&p.souplesse===0&&p.raccord===0);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, budget et cotes LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme inter-VM, variabilité et saisons invariantes (mécanique)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));signatures.add(h);
      a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(signatures.size,graines.length);
  }
});
test('options invalides, valeurs par défaut et isolation des résultats',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const o of [undefined,null,0,false,'atelier',{}])assert.equal(hash(creer(o)),def);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,0,2,-1,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=9;a[0].tri[0][0][0]=9;a[0].tri[0][3][0]=9;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
