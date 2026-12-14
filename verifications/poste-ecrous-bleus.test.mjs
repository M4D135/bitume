import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ecrous-bleus';
const source=readFileSync(new URL('../src/poste/ecrous-bleus.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ecrous-bleus.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const close=(a,b,e=1e-8)=>Math.abs(a-b)<e;
const graines=[0,1,46,20261214,-17,0xffffffff,'atelier','écrous',''];
const matieres=new Set([1.125,1.25,7,17]);

function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['ecrous-bleus'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}

// Les surfaces acier/filets partagent leur bord : la fermeture se vérifie
// sur le volume complet, pas sur une partition purement matérielle.
function verifierVolumes(tris,niveau){
  const sommets=new Map(),aretes=new Map(),parents=tris.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  tris.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      const v=aretes.get(cle);if(v.length)parents[root(i)]=root(v[0][0]);v.push([i,a<b?1:-1]);
    }
  });
  for(const [cle,v] of aretes){assert.equal(v.length,2,'arête fermée '+cle);assert.equal(v[0][1]+v[1][1],0,'arête orientée '+cle);}
  const volumes=new Map();
  tris.forEach((tri,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});const vol=volumes.get(k);const [a,b,c]=tri.slice(0,3).map(p=>sub(p,vol.o));vol.v+=dot(a,cross(b,c))/6;});
  assert.equal(volumes.size,niveau===0?49:11,'cinq corps, cinq peintures, rebord et micro-usure');
  for(const {v} of volumes.values())assert.ok(v>0,'volume orienté vers extérieur');
}

function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=6);
  const noms=new Set(),tris=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-ecrous-bleus-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const tri of p.tri){
      assert.equal(tri.length,6);for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of ns){assert.ok(close(Math.hypot(...n),1,1e-6));assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>!close(v,ns[1][i],1e-5)||!close(v,ns[2][i],1e-5)))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      tris.push(tri);
    }
  }
  assert.equal(tris.length,niveau===0?4464:500);
  assert.ok(tris.length<=(niveau===0?4500:500));assert.ok(lisses>0);
  assert.ok(close(min[0],-.027)&&close(max[0],.027)&&close(min[1],0)&&close(min[2],-.009)&&close(max[2],.009));
  assert.ok(max[1]>=.00576&&max[1]<.00578);
  verifierVolumes(tris,niveau);
  const acier=pieces.find(p=>p.nom.endsWith('-acier')),gras=pieces.find(p=>p.nom.endsWith('-filets-gras'));
  assert.equal( pieces.filter(p=>p.nom.includes('-cobalt')).length,3);
  const points=acier.tri.flatMap(t=>t.slice(0,3));
  for(let i=0;i<5;i++){
    const x=(i-2)*.010,z=-.0009,y=niveau===0?.0018:.0015;
    const ext=points.filter(p=>Math.abs(p[0]-x)<.005&&close(p[1],y));
    const R=.004/Math.cos(Math.PI/6),r=p=>Math.hypot(p[0]-x,p[2]-z);
    const coins=new Map(ext.filter(p=>close(r(p),R)).map(p=>[JSON.stringify(p),p]));assert.equal(coins.size,6);
    const angle=Math.atan2([...coins.values()][0][2]-z,[...coins.values()][0][0]-x)+Math.PI/6;
    const proj=ext.map(p=>(p[0]-x)*Math.cos(angle)+(p[2]-z)*Math.sin(angle));
    assert.ok(close(Math.max(...proj)-Math.min(...proj),.008),'8 mm sur plats');
    const centre=[...coins.values()].reduce((s,p)=>s+p[0]/6,0);assert.ok(close(centre,x),'entraxe 10 mm');
    const filet=gras.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0]-x)<.004&&p[1]>.002&&p[1]<.0053);
    if(niveau===0){assert.ok(filet.length>50);assert.ok(Math.min(...filet.map(r))<.0022&&Math.max(...filet.map(r))>.00245,'filet hélicoïdal en relief');}
    else assert.equal(filet.length,0,'alésage simplifié');
  }
  for(const p of pieces.filter(p=>p.nom.includes('-cobalt'))){assert.equal(p.mat,17);assert.ok(p.couleur[2]>3*p.couleur[1]);for(const t of p.tri)for(const v of t.slice(0,3))assert.ok(v[1]>=.0057&&v[1]<=.00576+1e-12);}
}

test('module autonome, placement et limite de 14 Ko',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.065,souplesse:0,rayon:.029,raccord:0});
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme inter-VM, options invalides, saisons et vent sans effet sur métal',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }assert.equal(hs.size,graines.length);
  }
  const h=hash(a.creer());for(const o of [null,false,{},'x',{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
});
test('alignement des LOD et absence de partage mutable entre créations',()=>{
  const {creer}=charger();for(const graine of graines){
    const a=creer({graine,niveau:0}),b=creer({graine,niveau:1});
    const acier=p=>p.find(v=>v.nom.endsWith('-acier')).tri.flatMap(t=>t.slice(0,3));
    const coins=(p,y)=>new Set(acier(p).filter(v=>close(v[1],y)&&Array.from({length:5},(_,i)=>(i-2)*.010).some(x=>close(Math.hypot(v[0]-x,v[2]+.0009),.004/Math.cos(Math.PI/6)))).map(v=>JSON.stringify([v[0],v[2]])));
    assert.deepEqual(coins(a,.0018),coins(b,.0015));
    const copie=creer({graine,niveau:0}),h=hash(copie);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(hash(copie),h);assert.equal(hash(creer({graine,niveau:0})),h);
  }
});
