import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/labyrinte-frein.js',import.meta.url),'utf8');
const script=new vm.Script(source),NOM='labyrinte-frein';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,'frein','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,document:undefined,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[NOM,'temoin']);
  const poste=ctx.BITUME.poste[NOM];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext(`BITUME.poste['${NOM}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i),volumes=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let k=0;k<3;k++){
    const x=a[k],y=a[(k+1)%3],key=Math.min(x,y)+','+Math.max(x,y),dir=x<y?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,dir]);
  }});
  for(const [key,e] of edges){assert.equal(e.length,2,p.nom+' arête '+key);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+key);}
  p.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const q=volumes.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-labyrinte-frein-.+$/);assert.equal(p.groupe,NOM);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7.125,7.375,1.125,1.25,17].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-8);
    }const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' dégénérescence');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale '+JSON.stringify(t));
      if(na.some((x,k)=>Math.abs(x-nb[k])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?180:1400));assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]<.18&&min[0]>=-.35&&max[0]<=.35&&min[2]>=-.15&&max[2]<=.16);
  const tube=pieces.find(p=>p.nom.endsWith('-conduit'));
  for(const [x,y,z,ext,int] of [[.34,.085,-.075,.05,.047],[-.32,.042,.065,.042,.04]]){
    const rayons=tube.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]-x)<1e-8).map(v=>Math.hypot(v[1]-y,v[2]-z));
    assert.ok(rayons.length>=12);assert.ok(rayons.every(r=>Math.abs(r-ext)<1e-8||Math.abs(r-int)<1e-8));
    assert.ok(Math.abs(Math.max(...rayons)-ext)<1e-8);assert.ok(Math.abs(Math.min(...rayons)-int)<1e-8);
  }return total;
}
test('registre autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bimport\b/);assert.ok(poste.placement.pas>0&&poste.placement.rayon>0);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const deflecteur of [0,.48,1])verifier(creer({graine,niveau,deflecteur}),niveau);});
test('papillon mobile sans modifier le conduit, saturation des commandes',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau,deflecteur:0}),b=creer({niveau,deflecteur:1});assert.notEqual(hash(a[1].tri),hash(b[1].tri));assert.equal(hash(a[0]),hash(b[0]));assert.equal(hash(a[2]),hash(b[2]));if(niveau===0)assert.notEqual(hash(a.at(-1)),hash(b.at(-1)));assert.equal(hash(a),hash(creer({niveau,deflecteur:-1})));assert.equal(hash(b),hash(creer({niveau,deflecteur:2})));assert.equal(hash(creer({niveau})),hash(creer({niveau,deflecteur:NaN})));}});
test('déterminisme, saisons inertes (pièce mécanique), options intactes',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}});
test('LOD réduit, patine dépendante de la graine et absence de partage mutable',()=>{const {creer}=charger();assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));assert.notEqual(hash(creer({graine:1})),hash(creer({graine:2})));const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
