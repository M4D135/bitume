import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='helicoptere-fin-e',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines=[0,1,707,20261214,-17,0xffffffff,'helico','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math),temoin=Object.freeze({intact:true});
  Object.defineProperty(math,'random',{value:interdit});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];
  return {placement:poste.placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["helicoptere-fin-e"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie chaque arête orientée et le volume de chaque composante fermée.
function volumes(p){
  const sommets=new Map(),aretes=new Map(),parent=p.tri.map((_,i)=>i);
  const racine=i=>{while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const cle=JSON.stringify(v);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],cle=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!aretes.has(cle))aretes.set(cle,[]);const e=aretes.get(cle);
    if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,sens]);}});
  for(const [cle,e] of aretes){assert.equal(e.length,2,p.nom+' arête '+cle);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+cle);}
  const composantes=new Map();p.tri.forEach((t,i)=>{const r=racine(i);if(!composantes.has(r))composantes.set(r,{origine:t[0],v:0});
    const c=composantes.get(r),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.origine));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composantes.values())assert.ok(c.v>1e-12,p.nom+' volume extérieur '+c.v);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let nb=0,lisses=0;
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' vecteur fini');
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale unitaire');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' aire');
      for(let i=3;i<6;i++)assert.ok(dot(f,t[i])/aire>1e-8,p.nom+' normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  for(const k of ['rouge','creme','bulle','treillis','patins','rotor','rotor-anticouple'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(nb<=(niveau===0?3500:550),'demi-budget '+nb);assert.ok(lisses>0);
  assert.ok(max[0]-min[0]>=8.8&&max[0]-min[0]<=9.05,'longueur 9 m');assert.ok(Math.abs(min[1])<1e-5,'patins au sol');
  assert.ok(max[1]>=2.9&&max[1]<=3.2,'hauteur rotor');assert.ok(max[2]-min[2]>=8&&max[2]-min[2]<=9,'diamètre rotor');
  return nb;
}
test('module autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const {placement,creer}=charger();
  assert.ok(placement.recul[0]>=placement.rayon&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>2*placement.rayon);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|import|export)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet, options non modifiées et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:10})),h);}
  const h=hash(a.creer());for(const o of [null,false,NaN,'',[],{graine:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));});
test('LOD réduit, rotors autonomes et tableaux indépendants',()=>{
  const {creer}=charger(),a=creer({graine:1}),b=creer({graine:1}),h=hash(b),loin=creer({graine:1,niveau:1});
  assert.ok(verifier(loin,1)<verifier(a,0)/2);
  for(const p of a.filter(p=>p.nom.endsWith('-rotor'))){assert.ok(p.tri.every(t=>t.slice(0,3).every(v=>v[1]>2.85)));}
  a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({graine:1})),h);});
