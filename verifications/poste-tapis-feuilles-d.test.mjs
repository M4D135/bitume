import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tapis-feuilles-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,46,553,-17,0xffffffff,0x7fffffff,'lisière','',20261214];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,feuilles=0,tiges=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-tapis-feuilles-d-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([27,18.125,26].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    total+=p.tri.length;
    p.tri.forEach((tri,i)=>{
      assert.equal(tri.length,6);for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);assert.ok(dot(v,n)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-6))lisses++;
      for(const v of [a,b,c])for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      for(let j=0;j<3;j++){
        const u=JSON.stringify(tri[j]),v=JSON.stringify(tri[(j+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
        if(!aretes.has(cle))aretes.set(cle,[]);const voisin=aretes.get(cle);if(voisin.length)parents[racine(i)]=racine(voisin[0][0]);voisin.push([i,u<v?1:-1]);
      }
    });
    for(const a of aretes.values()){assert.equal(a.length,2,'volume fermé');assert.equal(a[0][1]+a[1][1],0,'arêtes opposées');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0,n:0});const q=volumes.get(k);q.v+=dot(sub(t[0],q.o),cross(sub(t[1],q.o),sub(t[2],q.o)))/6;q.n++;});
    for(const q of volumes.values()){assert.ok(q.v>0,'volume orienté');assert.ok((p.mat===26?[4]:niveau===1?[10]:[12,14,16]).includes(q.n));}
    if(p.mat===26)tiges+=volumes.size;else feuilles+=volumes.size;
  }
  assert.equal(total,niveau===1?500:3500);assert.equal(feuilles,niveau===1?50:250);assert.equal(tiges,niveau===1?0:30);assert.ok(lisses>0);
  for(const a of [0,2]){assert.ok(Math.abs(min[a]+1)<1e-8);assert.ok(Math.abs(max[a]-1)<1e-8);}
  assert.ok(min[1]>=0&&min[1]<.001);assert.ok(max[1]>.01&&max[1]<.15);
  return total;
}
test('enveloppe autonome, taille et placement raccordable',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(poste.placement.raccord,2);assert.equal(poste.placement.pas,2);assert.ok(poste.placement.rayon>=Math.SQRT2);
  assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:fetch|document|window|require|importScripts)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : même géométrie de litière, vieillissement des pigments',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const automne=creer({graine:46,niveau});const empreintes=new Set();
    for(const saison of ['printemps','ete','automne','hiver']){const p=creer({graine:46,niveau,saison});verifier(p,niveau);assert.equal(hash(p.map(x=>x.tri)),hash(automne.map(x=>x.tri)));empreintes.add(hash(p.map(x=>x.couleur)));}
    assert.equal(empreintes.size,4);assert.equal(hash(automne),hash(creer({graine:46,niveau,saison:'inconnue'})));
  }
});
test('déterminisme, graines et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);variantes.add(h);}assert.equal(variantes.size,graines.length);
    const def=hash(a.creer({niveau}));for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine})),def);
  }
  const def=hash(a.creer());for(const o of [null,false,0,'x',{},undefined])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),def);
});
test('créations indépendantes et ancrage sans plaque de sol',()=>{
  const {creer}=charger(),a=creer(),b=creer();const h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
  // Somme des aires projetées supérieures, majorant la couverture réelle.
  const aire=b.reduce((s,p)=>s+p.tri.reduce((q,t)=>q+Math.max(0,cross(sub(t[1],t[0]),sub(t[2],t[0]))[1])/2,0),0);
  assert.ok(aire>.9&&aire<3.6,'terre visible entre feuilles');
});
