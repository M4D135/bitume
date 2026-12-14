import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/pont-corde.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pont-corde.js'});
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,q)=>s+q.tri.length,0);
function load(){
  const blocked=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:blocked});
  const temoin=Object.freeze({});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:blocked,fetch:blocked,Image:blocked,require:blocked,XMLHttpRequest:blocked,WebSocket:blocked},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['pont-corde'];
  return {poste,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['pont-corde'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function verify(p,niveau){
  assert.ok(p.length>0&&p.length<=14);assert.ok(count(p)<=(niveau?800:7000));
  const names=new Set(), min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let smooth=0;
  for(const q of p){
    assert.match(q.nom,/^poste-pont-corde-/);assert.ok(!names.has(q.nom));names.add(q.nom);assert.equal(q.groupe,'pont-corde');
    assert.ok([26,29.125].includes(q.mat));assert.equal(q.couleur.length,3);assert.ok(q.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map();let volume=0;
    for(const t of q.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
        else for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);
      assert.ok(area>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8,`${q.nom}: normale orientée`);
      if(Math.hypot(...sub(na,nb))>1e-5)smooth++;
      for(let j=0;j<3;j++){
        const u=JSON.stringify(t[j]),v=JSON.stringify(t[(j+1)%3]),key=u<v?u+'|'+v:v+'|'+u;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [n,s] of edges.values()){assert.equal(n,2,`${q.nom}: fermé`);assert.equal(s,0,`${q.nom}: arête orientée`);}
    assert.ok(volume>0,`${q.nom}: volume positif`);
  }
  assert.ok(smooth>0);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=3.68&&max[1]<=3.75);
  assert.ok(min[0]>=-9.08&&max[0]<=9.08&&max[0]-min[0]>=18);
  assert.ok(min[2]>=-1.6&&max[2]<=1.6);
}
// Les centres des anneaux du balayage sont reconstruits sans exporter de métadonnée.
function verifierChainette(p,niveau,vent){
  const n=niveau?4:6,s=niveau?12:35,taille=2*n*s+2*(n-2),theta=-.22*vent;
  for(const [nom,y,z] of [['porteurs',2.24,.99],['mains',3.47,1.07]]){
    const t=p.find(q=>q.nom.endsWith('-'+nom)).tri;assert.equal(t.length,2*taille);
    for(let k=0;k<2;k++)for(let i=0;i<=s;i++){
      const start=k*taille+2*n*Math.min(i,s-1),cent=[0,0,0];
      for(let j=0;j<n;j++){const v=t[start+2*j+(i===s?1:0)][i===s?2:0];for(let a=0;a<3;a++)cent[a]+=v[a]/n;}
      const x=-9+18*i/s,d=22*(Math.cosh(x/22)-Math.cosh(9/22));
      const attendu=[x,y+d*Math.cos(theta),(k===0?-z:z)+d*Math.sin(theta)];
      for(let a=0;a<3;a++)assert.ok(Math.abs(cent[a]-attendu[a])<1e-10,`${nom}: chaînette exacte`);
    }
  }
}
test('registre, autonomie et placement',()=>{
  const {poste,creer}=load();assert.equal(typeof poste.creer,'function');assert.equal(Object.keys(poste).length,2);
  assert.ok(poste.placement.recul[0]>=poste.placement.rayon);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.souplesse>=0&&poste.placement.souplesse<=1);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|require|import)\b/);verify(creer(),0);
});
for(const niveau of [0,1])test(`géométrie, cotes, budget et chaînette LOD ${niveau}`,()=>{
  const {creer}=load();for(const graine of [0,141,-17,0xffffffff,'bambou',''])for(const vent of [-1,0,.63,1]){
    const p=creer({graine,niveau,vent});verify(p,niveau);verifierChainette(p,niveau,vent);
  }
});
test('déterminisme, vent, saison et valeurs hors domaine',()=>{
  const a=load(),b=load();for(const niveau of [0,1]){
    const o=Object.freeze({graine:141,niveau,vent:.6});const h=hash(a.creer(o));
    assert.notEqual(hash(a.creer({...o,vent:-.6})),h);assert.notEqual(hash(a.creer({...o,graine:142})),h);
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h,'bambou sec récolté');
    for(const vent of [NaN,Infinity,-Infinity,null,'fort',undefined])assert.equal(hash(a.creer({...o,vent})),hash(a.creer({...o,vent:0})));
    assert.equal(hash(a.creer({...o,vent:100})),hash(a.creer({...o,vent:1})));
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer(null)),hash(a.creer()));
  assert.ok(count(a.creer({niveau:1}))<count(a.creer({niveau:0})));
});
