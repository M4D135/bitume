import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pneu-arriere-c';
const source=readFileSync(new URL('../src/poste/pneu-arriere-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pneu-arriere-c.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,492,20261214,-17,0x7fffffff,0xffffffff,'slick arrière','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('API interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['pneu-arriere-c'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-arriere-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.25,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),sommets=new Map();let volume=0;
    const id=v=>{const cle=JSON.stringify(v);if(!sommets.has(cle))sommets.set(cle,sommets.size);return sommets.get(cle);};
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12);
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8);}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      for(const v of [a,b,c]){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        const r=Math.hypot(v[0],v[1]-.34);assert.ok(r<=.340000001&&r>=.179999999,'enveloppe et alésage');
      }
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [n,s] of aretes.values()){assert.equal(n,2,'volume fermé');assert.equal(s,0,'arêtes opposées');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.equal(total,niveau===1?864:5496);assert.ok(total<=(niveau===1?900:5500));assert.ok(lisses>0);
  for(const [v,c] of [[min[0],-.34],[max[0],.34],[min[1],0],[max[1],.68],[min[2],-.22],[max[2],.22]])assert.ok(Math.abs(v-c)<1e-8,'cote exacte');
  assert.ok(pieces.some(p=>p.mat===18.125),'poussière visible aux deux niveaux');
}
test('registre, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer()),hash(creer(null)));
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);
  assert.ok(poste.placement.rayon>=Math.hypot(.34,.22));assert.ok(poste.placement.pas>0);
  assert.ok(poste.placement.recul.every(Number.isFinite));
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons sans effet et variation des graines',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,graine:'slick'}),h=hash(a.creer(o));
    assert.notEqual(hash(a.creer({niveau,graine:'autre'})),h);
    assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
