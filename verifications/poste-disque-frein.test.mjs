import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/disque-frein.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.25,17]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,document:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['disque-frein','temoin']);
  const poste=c.BITUME.poste['disque-frein'];return poste;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  const noms=new Set();let nb=0,lisse=false,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-disque-frein-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'disque-frein');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map(),vertices=new Set();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);nb++;for(const a of t)assert.ok(a.length===3&&a.every(Number.isFinite));
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7,p.nom);assert.ok(dot(v,n)/aire>1e-7,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisse=true;
      const ids=t.slice(0,3).map(v=>JSON.stringify(v.map(x=>Math.round(x*1e10))));
      for(let i=0;i<3;i++){
        const v=ids[i],w=ids[(i+1)%3];vertices.add(v);assert.notEqual(v,w);
        const cle=v<w?v+'|'+w:w+'|'+v,e=edges.get(cle)||[0,0];e[0]++;e[1]+=v<w?1:-1;edges.set(cle,e);
        for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}
      }
      volume+=dot(a,cross(b,c))/6;
    }
    for(const e of edges.values())assert.ok(e[0]===2&&e[1]===0,p.nom+' : arête fermée orientée '+e);
    assert.ok(volume>0,p.nom+' : volume signé');
    // Euler des deux anneaux : 40 (ou 8) perforations + alésage par plateau.
    if(p.nom.endsWith('pistes-percees'))assert.equal(vertices.size-edges.size+p.tri.length,niveau===0?-160:-32);
  }
  assert.ok(lisse);assert.ok(nb<=(niveau===0?7000:700));assert.ok(Math.abs(min[1])<1e-8);
  assert.ok(max[1]>=.34-1e-8&&max[1]<=.345);assert.ok(max[0]>=.17-1e-8&&min[0]>=-.25);
  assert.ok(min[2]>=-.055&&max[2]<=.065);return nb;
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.25);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer(null)),hash(p.creer()));
});
for(const niveau of [0,1])test('géométrie, topologie, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,1,-17,0xffffffff,'frein',NaN])verifier(p.creer({niveau,graine}),niveau);
});
test('chaleur : émission bornée, progressive et localisée aux pistes',()=>{
  const p=charger();for(const niveau of [0,1]){
    const cold=p.creer({niveau}),warm=p.creer({niveau,chaleur:.5}),hot=p.creer({niveau,chaleur:1});
    assert.equal(cold[0].emission,0);assert.ok(warm[0].emission>0&&warm[0].emission<hot[0].emission&&hot[0].emission<=1);
    assert.ok(hot[0].couleur[0]>cold[0].couleur[0]&&hot[0].couleur[1]<cold[0].couleur[1]);
    assert.equal(hash(hot.map(x=>x.tri)),hash(cold.map(x=>x.tri)));assert.equal(hash(hot.slice(1)),hash(cold.slice(1)));
    assert.equal(hash(p.creer({niveau,chaleur:99})),hash(hot));
    for(const chaleur of [-1,NaN,Infinity,'1',undefined])assert.equal(hash(p.creer({niveau,chaleur})),hash(cold));
  }
});
test('déterminisme, saisons inertes (mécanique), options immuables',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'frein',niveau,chaleur:.73}),a=p.creer(o),b=q.creer(o),h=hash(a);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);
    p.creer({graine:2026,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(b),h);
    a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer(o)),h);
  }
  assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:2})));
});
