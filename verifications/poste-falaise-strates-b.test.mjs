import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='falaise-strates-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,422,20261214,-17,0x7fffffff,0xffffffff,'schiste','falaise','',...Array.from({length:24},(_,i)=>i*7919+71)];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const p=c.BITUME.poste[nom];
  return {p,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  let lisses=0;
  piece.tri.forEach((tri,i)=>{
    assert.equal(tri.length,6);
    for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const [a,b,c,...ns]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
    assert.ok(aire>1e-12,'triangle dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7,'normale unitaire');assert.ok(dot(n,face)/aire>1e-8,'normale extérieure');}
    if(ns.some(n=>Math.hypot(...sub(n,ns[0]))>1e-5))lisses++;
    const ids=[a,b,c].map(id);
    for(let k=0;k<3;k++){
      const x=ids[k],y=ids[(k+1)%3],key=Math.min(x,y)+','+Math.max(x,y),sens=x<y?1:-1;
      if(!edges.has(key))edges.set(key,[]);
      const voisins=edges.get(key);if(voisins.length)parents[root(i)]=root(voisins[0][0]);voisins.push([i,sens]);
    }
  });
  for(const voisins of edges.values()){assert.equal(voisins.length,2,'volume fermé');assert.equal(voisins[0][1]+voisins[1][1],0,'orientation cohérente');}
  const volumes=new Map();
  piece.tri.forEach((tri,i)=>{
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tri[0],v:0});const s=volumes.get(k);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,s.o));s.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>1e-10,'volume signé positif');
  return lisses;
}
function verifierScene(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-falaise-strates-b-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);n+=p.tri.length;lisses+=verifier(p);
    for(const tri of p.tri)for(const v of tri.slice(0,3)){
      for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      assert.ok(Math.hypot(v[0],v[2])<=2.5+1e-8,'rayon de placement');
    }
  }
  assert.ok(lisses>0);assert.equal(n,niveau===0?2928:440);assert.ok(n<=(niveau===0?3000:450));
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8,'longueur 4 m');
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-2)<1e-8,'hauteur 2 m');
  assert.ok(max[2]-min[2]<2.5,'épaisseur maîtrisée');
}
test('enveloppe autonome, taille et placement',()=>{
  const {p,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(typeof p.creer,'function');assert.equal(p.placement.raccord,0);assert.equal(p.placement.souplesse,0);
  assert.ok(p.placement.pas>=2*p.placement.rayon&&p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifierScene(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons minérales, variation et absence de mutation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines.slice(0,10)){
      const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);variantes.add(h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
      assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);p[0].tri[0][0][0]=99;p[0].couleur[0]=99;assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(variantes.size,10);
  }
  for(const graine of [NaN,Infinity,-Infinity,null,{},undefined])assert.equal(hash(a.creer({graine})),hash(a.creer()));
});
