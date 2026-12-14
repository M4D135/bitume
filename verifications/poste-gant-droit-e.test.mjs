import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-droit-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,685,-17,0xffffffff,'cuir',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const m=ctx.BITUME.poste[nom];
  return {placement:m.placement,creer:o=>{ctx.o=o;try{return vm.runInContext('BITUME.poste["gant-droit-e"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(p){
  const sommets=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const v=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{o:t[0],s:0});const q=v.get(r);q.s+=dot(sub(t[0],q.o),cross(sub(t[1],q.o),sub(t[2],q.o)))/6;});
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume sortant');
  return v.size;
}
function verifier(ps,n){
  assert.equal(ps.length,7);assert.equal(new Set(ps.map(p=>p.nom)).size,ps.length);
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let nb=0,lisses=0;
  for(const p of ps){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok([28,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],a[j]);}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);
    }const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non nul');
    for(const a of t.slice(3))assert.ok(dot(a,f)/aire>0,p.nom+' normale sortante');if(dot(t[3],t[4])<.99999)lisses++;
    }
    const composantes=volumes(p);if(p.nom.endsWith('-doigts'))assert.equal(composantes,4);
  }
  assert.ok(lisses>0);assert.ok(nb<=(n===0?3500:550));assert.equal(lo[1],0);
  const d=hi.map((v,i)=>v-lo[i]);assert.ok(d[0]>.15&&d[0]<.19);assert.ok(d[1]>.075&&d[1]<.12);assert.ok(d[2]>.09&&d[2]<.13);
  // Prise autour de la jante virtuelle : les doigts passent devant et derrière x=0, et des deux côtés de z=0.
  const doigts=ps.find(p=>p.nom.endsWith('-doigts')).tri.flatMap(t=>t.slice(0,3));
  for(const a of [0,2]){assert.ok(doigts.some(v=>v[a]>.023));assert.ok(doigts.some(v=>v[a]<-.020));}
  return nb;
}
test('module autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);const m=charger();assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);assert.ok(m.placement.rayon>=.13);assert.ok(m.placement.pas>0);
  assert.equal(hash(m.creer()),hash(m.creer({})));assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1])test('géométrie, cotes, budget, topologie et normales LOD '+niveau,()=>{
  const m=charger();for(const graine of graines)verifier(m.creer({graine,niveau}),niveau);
});
test('graines, saison non végétale et stabilité entre VM',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),v=hash(a.creer(o));h.push(v);a.creer({graine:37,niveau:1-niveau});assert.equal(hash(a.creer(o)),v);assert.equal(hash(b.creer(o)),v);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),v);
    }assert.equal(new Set(h).size,graines.length);
  }
});
test('options invalides et créations indépendantes',()=>{
  const m=charger(),h=hash(m.creer());for(const graine of [null,undefined,NaN,Infinity,{},[]])assert.equal(hash(m.creer({graine})),h);
  for(const niveau of [null,undefined,'1',NaN,2,-1])assert.equal(hash(m.creer({niveau})),h);
  const a=m.creer(),b=m.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(m.creer()),h);
});
