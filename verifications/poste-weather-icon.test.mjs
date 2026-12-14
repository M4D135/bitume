import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/weather-icon.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);math.random=interdit;
  const contexte=vm.createContext({BITUME:{poste:{temoin:true}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  return contexte.BITUME.poste;
}
const variantes=['soleil','nuage','pluie'], saisons=['printemps','ete','automne','hiver'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const json=JSON.stringify;
function verifier(pieces,niveau,statique=true){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-weather-icon-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'weather-icon');assert.equal(p.mat,17);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    total+=p.tri.length;const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-14);volume+=dot(a,n)/6;
      for(const q of ns){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(q,n)>0);}
      for(let j=0;j<3;j++){
        const q=t[j];for(let k=0;k<3;k++){min[k]=Math.min(min[k],q[k]);max[k]=Math.max(max[k],q[k]);}
        const a=json(q),b=json(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
        const old=aretes.get(cle)||[0,0];old[0]++;old[1]+=sign;aretes.set(cle,old);
      }
    }
    for(const [compte,sens] of aretes.values()){assert.equal(compte,2);assert.equal(sens,0);}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(total<=(niveau===1?70:500));
  const taille=Math.max(max[1]-min[1],max[2]-min[2]);
  assert.ok(min[1]>=-1e-9&&max[1]<=.020000001&&Math.abs(min[2]+max[2])<1e-9);
  assert.ok(max[0]-min[0]<.002&&taille<=.020000001);
  if(statique){assert.ok(Math.abs(taille-.02)<1e-9);assert.ok(Math.abs(min[1])<1e-9);}
  return {total,taille};
}

test('enveloppe autonome, registre et placement',()=>{
  const p=charger(),m=p['weather-icon'];assert.equal(p.temoin,true);assert.equal(Object.keys(p).length,2);
  assert.equal(typeof m.creer,'function');assert.equal(m.placement.rayon,.01);assert.equal(m.placement.souplesse,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budgets LOD '+niveau,()=>{
  const m=charger()['weather-icon'];
  const attendus=niveau===0?[496,432,456]:[68,66,66];
  for(let i=0;i<variantes.length;i++)assert.equal(verifier(m.creer({variante:variantes[i],niveau}),niveau).total,attendus[i]);
});
test('déterminisme, saisons neutres, options invalides et indépendance',()=>{
  const a=charger()['weather-icon'],b=charger()['weather-icon'];
  assert.equal(json(a.creer()),json(a.creer({variante:'soleil',niveau:NaN,graine:Infinity,tempsTransition:NaN})));
  for(const variante of variantes)for(const niveau of [0,1]){
    const o=Object.freeze({variante,niveau,graine:42});const attendu=json(a.creer(o));
    for(const saison of saisons)assert.equal(json(a.creer({...o,saison,vent:Infinity})),attendu);
    assert.equal(json(b.creer(o)),attendu);assert.equal(json(a.creer({...o,graine:'autre'})),attendu);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(json(a.creer(o)),attendu);
  }
});
test('swap déterministe 300 ms, tous couples, dimensions et budgets intermédiaires',()=>{
  const m=charger()['weather-icon'];
  for(const niveau of [0,1])for(const variante of variantes)for(const variantePrecedente of variantes){
    const o={niveau,variante,variantePrecedente};
    const ancien=json(m.creer({niveau,variante:variantePrecedente})),nouveau=json(m.creer({niveau,variante}));
    assert.equal(json(m.creer({...o,tempsTransition:0})),ancien);
    assert.equal(json(m.creer({...o,tempsTransition:300})),nouveau);
    assert.equal(json(m.creer({...o,tempsTransition:-1})),ancien);
    assert.equal(json(m.creer({...o,tempsTransition:Infinity})),nouveau);
    assert.equal(json(m.creer({...o,tempsTransition:999})),nouveau);
    for(const tempsTransition of [25,75,125,149,150,151,175,225,275]){
      const p=m.creer({...o,tempsTransition}),r=verifier(p,niveau,variante===variantePrecedente);
      assert.equal(json(p),json(m.creer({...o,tempsTransition})));
      if(tempsTransition===150&&variante!==variantePrecedente){assert.ok(r.taille<.001);assert.ok(p.every(q=>q.couleur.every(v=>v<.03)));}
    }
  }
});
