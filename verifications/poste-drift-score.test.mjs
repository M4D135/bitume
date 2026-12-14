import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/drift-score.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/drift-score.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
const parNom=(p,nom)=>p.find(v=>v.nom==='poste-drift-score-'+nom);
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste['drift-score'],creer(options){
    contexte.options=options;
    try{return vm.runInContext("BITUME.poste['drift-score'].creer(options)",contexte,{timeout:2000});}
    finally{delete contexte.options;}
  }};
}
function verifierVolumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,index)=>{
    const v=t.slice(0,3).map(id);
    for(let i=0;i<3;i++){
      const a=v[i],b=v[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(index)]=root(e[0][0]);e.push([index,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const c=volumes.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of volumes.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(p,niveau){
  assert.ok(Array.isArray(p)&&p.length>0&&p.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const v of p){
    assert.match(v.nom,/^poste-drift-score-.+$/);assert.ok(!noms.has(v.nom));noms.add(v.nom);
    assert.equal(v.groupe,'drift-score');assert.ok(mats.has(v.mat));
    assert.ok(v.couleur.length===3&&v.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(v.tri.length);
    for(const t of v.tri){
      assert.equal(t.length,6);for(const q of t)assert.ok(q.length===3&&q.every(Number.isFinite));
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,v.nom+' aire');
      for(let j=0;j<3;j++){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],t[j][i]);max[i]=Math.max(max[i],t[j][i]);}
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-6);assert.ok(dot(n,t[j+3])/aire>1e-8,v.nom+' normale sortante');
      }
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    verifierVolumes(v);
  }
  assert.ok(compter(p)<=(niveau?450:3600));if(!niveau)assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.04)<1e-9);
  assert.ok(Math.abs(min[2]+.015)<1e-9&&Math.abs(max[2]-.015)<1e-9);
  assert.ok(min[0]>=-.0057-1e-9&&max[0]<=.0036+1e-9);
}
test('registre isolé, enveloppe, taille, placement',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['drift-score','temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof poste.creer,'function');
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=Math.hypot(.015,.0057));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|Image|require|import|export)\b/);
  verifier(creer(),0);
});
for(const niveau of [0,1]){
  test('cotes, normales, volumes, budget LOD '+niveau,()=>{
    const {creer}=charger();
    for(const [score,multiplicateur] of [[0,1],[123456,2],[987654,9],[888888,8],[999999,9],[NaN,NaN],[Infinity,-Infinity]]){
      verifier(creer({niveau,score,multiplicateur}),niveau);
    }
    assert.equal(compter(creer({niveau,score:888888,multiplicateur:8})),niveau?446:3520);
  });
  test('les dix chiffres, six positions et multiplicateurs 1–9, LOD '+niveau,()=>{
    const {creer}=charger(),segments=[6,2,5,5,4,5,6,3,7,6],cout=niveau?6:44;
    const empreintes=new Set();
    for(let d=0;d<=9;d++){
      const p=creer({niveau,score:d*111111,multiplicateur:Math.max(1,d)});
      assert.equal(parNom(p,'chiffres').tri.length,6*segments[d]*cout);
      empreintes.add(hash(parNom(p,'chiffres').tri));
    }
    assert.equal(empreintes.size,10);
    for(let i=1;i<=9;i++)assert.equal(parNom(creer({niveau,multiplicateur:i}),'multiplicateur').tri.length,(segments[i]+2)*cout);
    const p=creer({niveau,score:123456,multiplicateur:4});
    assert.notEqual(hash(parNom(p,'chiffres')),hash(parNom(creer({niveau,score:654321,multiplicateur:4}),'chiffres')));
    assert.equal(hash(parNom(p,'multiplicateur')),hash(parNom(creer({niveau,score:654321,multiplicateur:4}),'multiplicateur')));
  });
}
test('déterminisme, saisons neutres, aucun état ni mutation partagés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({niveau,score:4286,multiplicateur:4,graine:46}),h=hash(a.creer(o));
    a.creer({niveau:1-niveau,score:999999,multiplicateur:9});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)for(const graine of [0,-17,'ferro',NaN])assert.equal(hash(a.creer({...o,saison,graine,vent:1})),h);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
test('replis non finis, scores saturés et multiplicateur borné',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,{},false,{score:NaN,multiplicateur:Infinity},{score:-1,multiplicateur:0},{niveau:'1'}])assert.equal(hash(creer(o)),h);
  assert.equal(hash(creer({score:1e12,multiplicateur:99})),hash(creer({score:999999,multiplicateur:9})));
  assert.equal(hash(creer({score:123.9,multiplicateur:4.9})),hash(creer({score:123,multiplicateur:4})));
});
