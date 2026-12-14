import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/breadcrumb.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/breadcrumb.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['breadcrumb','temoin']);
  return ctx.BITUME.poste.breadcrumb;
}
function verifier(pieces,niveau,actif){
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();let count=0,lisses=0;
  assert.equal(pieces.length,niveau===1?3:6);
  for(const p of pieces){
    assert.match(p.nom,/^poste-breadcrumb-(niveau|assise)-[123]$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'breadcrumb');assert.ok([17,1.125,7.375].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    count+=p.tri.length;
    const aretes=new Map();let volume=0;
    for(const tri of p.tri){
      assert.equal(tri.length,6);
      for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of ns){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      const pts=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){
        const x=pts[i],y=pts[(i+1)%3], k=x<y?x+'|'+y:y+'|'+x;
        const a=aretes.get(k)||[0,0];a[0]++;a[1]+=x<y?1:-1;aretes.set(k,a);
      }
    }
    assert.ok(volume>0);
    for(const [n,sens] of aretes.values()){assert.equal(n,2);assert.equal(sens,0);}
  }
  assert.equal(count,niveau===1?96:312);assert.ok(count<=(niveau===1?100:800));assert.ok(lisses>0);
  proche(min[0],0);proche(min[1],0);proche(max[1],.01);proche(min[2],-.06);proche(max[2],.06);
  assert.ok(max[0]<=.002);
  const niveaux=pieces.filter(p=>p.nom.includes('-niveau-'));
  const amp=p=>Math.max(...p.couleur);
  for(let i=0;i<3;i++){
    const p=niveaux[i];assert.equal(p.mat,i+1===actif?17:1.125);
    assert.ok(i+1===actif?amp(p)>.9:i+1<actif?amp(p)>.1&&amp(p)<.3:amp(p)<.1);
    const xs=p.tri.flatMap(t=>t.slice(0,3));
    const barre=xs.filter(v=>v[2]<(-.06+i*.04+.025));
    proche(Math.max(...barre.map(v=>v[1]))-Math.min(...barre.map(v=>v[1])),i+1===actif?.0024:.0014);
  }
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  assert.ok(p.placement.rayon>=Math.hypot(.06,.005,.002));
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Math\.random|Date)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget et états LOD '+niveau,()=>{
  const p=charger();for(const actif of [1,2,3])verifier(p.creer({niveau,actif}),niveau,actif);
});
test('déterminisme, saisons neutres, options invalides et indépendance',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1])for(const actif of [1,2,3]){
    const base=hash(p.creer({niveau,actif}));
    for(const graine of [0,1,-17,0xffffffff,'ferro',NaN,Infinity])for(const saison of ['printemps','ete','automne','hiver']){
      const o=Object.freeze({graine,niveau,actif,saison,vent:Infinity});
      assert.equal(hash(p.creer(o)),base);assert.equal(hash(q.creer(o)),base);
    }
    const a=p.creer({niveau,actif});a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(p.creer({niveau,actif})),base);
  }
  const defaut=hash(p.creer());for(const o of [null,false,{},NaN,{actif:0},{actif:4},{actif:NaN},{actif:'2'},{niveau:NaN}])assert.equal(hash(p.creer(o)),defaut);
});
test('cibles élargies 40 x 18 mm, limites sans recouvrement',()=>{
  const p=charger();for(const y of [-.004,0,.005,.01,.014]){
    for(const [z,n] of [[-.06,1],[-.020001,1],[-.02,2],[0,2],[.019999,2],[.02,3],[.06,3]])assert.equal(p.cible(z,y),n);
  }
  for(const [z,y] of [[-.061,0],[.061,0],[0,-.00401],[0,.01401],[NaN,0],[0,Infinity],[null,0]])assert.equal(p.cible(z,y),0);
});
