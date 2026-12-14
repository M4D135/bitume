import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='pare-brise-fume-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,'cockpit','',null,NaN];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,window:undefined,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  const module=contexte.BITUME.poste[nom];
  return {module,contexte,creer(options){
    contexte.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}
// Vérifie les arêtes et le volume signé de chaque composante fermée.
function volumes(p){
  const sommets=new Map(),aretes=new Map(),parents=p.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const sommet=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  p.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);if(l.length)parents[racine(i)]=racine(l[0][0]);
      l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()){
    assert.equal(l.length,2,p.nom+' arête fermée');assert.equal(l[0][1]+l[1][1],0,p.nom+' orientation');
  }
  const vs=new Map();
  p.tri.forEach((tri,i)=>{
    const k=racine(i);if(!vs.has(k))vs.set(k,{o:tri[0],v:0});
    const c=vs.get(k),[a,b,d]=tri.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of vs.values())assert.ok(c.v>0,p.nom+' volume extérieur');
  return vs.size;
}
function verifier(pieces,niveau){
  const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  assert.ok(pieces.length<=14&&pieces.length>=3);
  let triangles=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        const v=t[j];assert.ok(v.length===3&&v.every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale sortante');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const n=volumes(p);
    assert.equal(n,p.nom.endsWith('-coque')||p.nom.endsWith('-joint')?1:7,p.nom+' composantes');
  }
  assert.ok(lisses>0);
  assert.ok(triangles<=(niveau===1?175:1100),'demi-budget E');
  assert.ok(Math.abs(max[2]-min[2]-.55)<1e-8,'largeur .55 m');
  assert.ok(Math.abs(max[1]-.14)<1e-8&&Math.abs(min[1])<1e-8,'hauteur .14 m, sol 0');
  assert.ok(max[0]-min[0]>.16&&max[0]-min[0]<.23,'retours enveloppants');
  return triangles;
}
test('enveloppe autonome, placement et limite 14 Ko',()=>{
  const {module,contexte}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(typeof module.creer,'function');assert.equal(module.placement.souplesse,0);
  assert.equal(module.placement.raccord,0);assert.ok(module.placement.rayon>=.275);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|WebSocket|XMLHttpRequest)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), options intactes et LOD',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));
    a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
  const x=a.creer(),y=a.creer(),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
});
