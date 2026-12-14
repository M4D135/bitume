import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/accordion.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/accordion.js'});
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['accordion','temoin']);
  return ctx.BITUME.poste.accordion;
}
function verifierVolumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const r=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,r.o));r.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume sortant '+v);
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-accordion-/);assert.equal(p.groupe,'accordion');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    if(p.nom.endsWith('-verre')&&!p.nom.includes('chants'))assert.equal(p.alpha,.42);
    for(const t of p.tri){
      assert.equal(t.length,6);total++;
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=Math.hypot(...n);assert.ok(l>1e-15,p.nom+' : triangle dégénéré');
      for(const v of t.slice(3)){proche(Math.hypot(...v),1,1e-6);assert.ok(dot(v,n)/l>1e-8,p.nom+' : normale inversée');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(total<=(niveau===1?300:2400));if(niveau===0)assert.ok(lisses>0);
  const {min,max}=bornes(pieces);proche(min[1],0);proche(max[2]-min[2],.12);assert.ok(max[0]-min[0]<.007);assert.ok(max[1]<=.084+1e-9);
  const headers=pieces.find(p=>p.nom==='poste-accordion-cadres-bronze');
  assert.equal(headers.tri.length,niveau===1?36:384);
  return total;
}
test('registre, taille et placement',()=>{
  const a=charger();assert.equal(a.dureeMs,200);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(a.placement.recul.length,2);assert.equal(a.placement.souplesse,0);assert.equal(a.placement.raccord,0);assert.ok(a.placement.pas>=.12&&a.placement.rayon>=.06);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const a=charger();let max=0;
  for(const ouverte of [-1,0,1,2])for(const precedente of [-1,0,1,2])for(const tempsMs of [0,.001,1,15,80,150,199,200,300,NaN]){
    const p=a.creer({niveau,ouverte,precedente,tempsMs});max=Math.max(max,verifier(p,niveau));
  }
  assert.equal(max,niveau===1?252:2156);
});
test('ressort 200 ms, ouverture, fermeture et bascule',()=>{
  const a=charger(),f=a.hauteurExpansion;proche(f(0),0);proche(f(200),.036);proche(f(201),.036);proche(f(-10),0);proche(f(0,1,0),.036);proche(f(200,1,0),0);
  assert.ok(f(10)<f(50)&&f(50)<f(100)&&f(100)<f(199));
  for(const niveau of [0,1]){
    const hauteur=o=>bornes(a.creer({niveau,...o})).max[1];
    proche(hauteur({ouverte:-1}),.048);proche(hauteur({ouverte:0}),.084);proche(hauteur({ouverte:1,precedente:0,tempsMs:80}),.084);
    proche(hauteur({ouverte:2,precedente:-1,tempsMs:80}),.048+f(80));
    proche(hauteur({ouverte:-1,precedente:2,tempsMs:80}),.048+f(80,1,0));
  }
});
test('déterminisme, saisons neutres, options invalides, indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,ouverte:1,precedente:2,tempsMs:73,graine:17});const h=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    a.creer({niveau,ouverte:0});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN,niveau:NaN,ouverte:NaN,precedente:Infinity,tempsMs:NaN}])assert.equal(hash(a.creer(o)),h);
});
