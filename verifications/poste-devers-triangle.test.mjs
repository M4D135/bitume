import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/devers-triangle.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/devers-triangle.js'});
const graines=[0,1,222,20261214,-17,0x7fffffff,0xffffffff,'carbone','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['devers-triangle','temoin']);
  return {poste:c.BITUME.poste['devers-triangle'],creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['devers-triangle'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
}
// Vérifie le sens et la fermeture de chaque composante, indépendamment des plis de normales.
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const vol=new Map();
  piece.tri.forEach((t,i)=>{
    const r=root(i);if(!vol.has(r))vol.set(r,{o:t[0],v:0});const q=vol.get(r);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vol.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>0);
  const noms=new Set();let nb=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-devers-triangle-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'devers-triangle');assert.ok([7.125,7.25,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/aire>1e-8,p.nom);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(nb<=(niveau===1?220:1800));assert.equal(nb,niveau===1?218:1784);assert.ok(lisses>0);
  const {min,max}=bornes(pieces);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[0]-min[0]-.4)<1e-8);
  assert.ok(max[1]>.145&&max[1]<.165);assert.ok(max[2]-min[2]>.25&&max[2]-min[2]<.31);
  const mat=pieces.find(p=>p.nom.endsWith('monocoque'));assert.equal(mat.mat,7.125);
  const pivot=bornes(pieces.filter(p=>p.nom.endsWith('paliers'))),rotule=bornes(pieces.filter(p=>p.nom.endsWith('cuvette-rotule')));
  assert.ok((rotule.min[0]+rotule.max[0])/2>.04,'déport longitudinal de la rotule');
  assert.ok(rotule.min[1]>pivot.max[1]+.025,'rotule surélevée');
  assert.ok(rotule.min[2]>pivot.max[2]+.15,'déport transversal');
  const boot=pieces.find(p=>p.nom.endsWith('gaiter'));assert.equal(boot.mat,7.25);assert.ok(boot.couleur.every(v=>v<.05));
  assert.ok(bornes([boot]).max[1]>rotule.max[1]+.02);
  return nb;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(Buffer.byteLength(source,'utf8')<=14000,true);
  assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.2);
  assert.equal(poste.placement.recul.length,2);assert.ok(poste.placement.pas>0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date|WebSocket|XMLHttpRequest)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et repli hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:735,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:10})),h,'pièce inerte');
  }
  const h=hash(a.creer());for(const o of [null,undefined,false,0,{},'x',{graine:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('aucun partage mutable entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
