import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bord-cockpit-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,46,-17,0xffffffff,20261214,'cockpit',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('API interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifier les arêtes, le volume signé et le nombre de composantes par matière.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);const v=aretes.get(k);
      if(v.length)parents[racine(i)]=racine(v[0][0]);v.push([i,a<b?1:-1]);
    }
  });
  for(const [k,v] of aretes){assert.equal(v.length,2,piece.nom+' arête '+k);assert.equal(v[0][1]+v[1][1],0);}
  const composants=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const c=composants.get(k);const [a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composants.values())assert.ok(c.v>0,piece.nom+' volume positif');
  return composants.size;
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,4);let count=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-bord-cockpit-a-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,17,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale sortante');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])v.forEach((x,i)=>{min[i]=Math.min(min[i],x);max[i]=Math.max(max[i],x);});
    }
    assert.equal(volumes(p),p.nom.endsWith('rivets-affleurants')?24:1);
  }
  assert.ok(lisses>0);assert.equal(count,niveau===1?672:4224);assert.ok(count<=(niveau===1?700:4500));
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(max[1]>=.15&&max[1]<=.165);
  assert.ok(max[0]-min[0]>=1.15&&max[0]-min[0]<=1.18);
  assert.ok(max[2]-min[2]>=.80&&max[2]-min[2]<=.83);
  assert.ok(Math.abs(min[2]+max[2])<1e-8);
  const r=pieces.find(p=>p.nom.endsWith('rivets-affleurants'));assert.equal(r.tri.length,24*(niveau===1?8:32));
  return count;
}
test('enveloppe autonome, taille et placement rigide',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.60);assert.ok(poste.placement.pas>=1.18);
  assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.recul.every(Number.isFinite));
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, volumes, 24 rivets, budget et cotes LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent sans effet sur une pièce mécanique',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));
    a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('replis hors domaine et absence de partage mutable',()=>{
  const {creer}=charger(),h=hash(creer());for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
