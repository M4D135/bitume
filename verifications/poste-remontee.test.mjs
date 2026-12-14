import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/remontee.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/remontee.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const graines=[0,46,-17,0xffffffff,'col','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['remontee','temoin']);
  return c.BITUME.poste.remontee;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-remontee-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'remontee');assert.ok([1.125,7,7.25,16,17,18.125,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);volume+=dot(a,cross(b,c))/6;
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const keys=[a,b,c].map(v=>JSON.stringify(v));
      for(let j=0;j<3;j++){const a=keys[j],b=keys[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,old=aretes.get(k)||[0,0];
        old[0]++;old[1]+=a<b?1:-1;aretes.set(k,old);}
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : arête fermée');assert.equal(sens,0,p.nom+' : orientation');}
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?900:7000));
  proche(min[1],0);proche(max[1],14);proche(min[0],-24);proche(max[0],24);
  assert.ok(min[2]>=-2.25&&max[2]<=2.93);
  return total;
}
function cable(pieces,niveau){
  const tri=pieces.find(p=>p.nom==='poste-remontee-cables').tri,n=niveau===1?6:30,k=niveau===1?3:8;
  const count=4*n*k+2*(k-2),mean=a=>[0,1,2].map(j=>a.reduce((s,v)=>s+v[j],0)/a.length);
  assert.equal(tri.length,2*count);
  for(let lane=0;lane<2;lane++)for(let i=0;i<=2*n;i++){
    const last=i===2*n,j=last?i-1:i,ring=Array.from({length:k},(_,l)=>tri[lane*count+2*(j*k+l)][last?2:0]);
    const c=mean(ring),x=24*(i-n)/n,y=13.55+150*(Math.cosh((Math.abs(x)-24)/150)-Math.cosh(24/150));
    proche(c[0],x);proche(c[1],y);proche(c[2],lane?1.85:-1.85);
    for(const v of ring)proche(Math.hypot(...sub(v,c)),.041);
    if(i===0||last)for(const v of ring)proche(v[0],x); // raccord horizontal
  }
}
test('remontée : autonomie, placement et taille',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.pas,48);assert.equal(p.placement.raccord,48);assert.equal(p.placement.souplesse,0);
  assert.ok(p.placement.rayon>=24&&p.placement.recul[0]>0);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer(null)));
  assert.doesNotMatch(source,/Math\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|importScripts)\b/);
});
for(const niveau of [0,1])test('remontée : géométrie, cotes, chaînette et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines){const pieces=p.creer({niveau,graine});verifier(pieces,niveau);cable(pieces,niveau);}
});
test('remontée : déterminisme, saisons non végétales et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:'col'}),ref=hash(a.creer(o));
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.8})),ref);
    a.creer({niveau:1-niveau,graine:17});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    assert.notEqual(hash(a.creer({niveau,graine:17})),ref);
    const p=a.creer(o);p[0].tri[0][0][0]=999;p[0].couleur[0]=999;assert.equal(hash(a.creer(o)),ref);
  }
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));
});
