import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/vaches.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/vaches.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,130,-17,0xffffffff,20261214,'alpages',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin','vaches']);
  return c.BITUME.poste.vaches;
}
function verifier(pieces,niveau,rayon){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),verts=new Map(),edges=new Map(),faces=[];let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],triangles=0,lisses=0;
  function id(p){const k=JSON.stringify(p);if(!verts.has(k))verts.set(k,verts.size);return verts.get(k);}
  for(const p of pieces){
    assert.match(p.nom,/^poste-vaches-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'vaches');assert.ok([7,17,28,1.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);triangles++;
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3){t[i].forEach((v,a)=>{min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);});assert.ok(Math.hypot(t[i][0],t[i][2])<=rayon);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
      }
      const N=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...N);assert.ok(aire>1e-12);
      for(const n of t.slice(3))assert.ok(dot(N,n)/aire>1e-6,'normale du côté extérieur');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      const ids=t.slice(0,3).map(id),fi=faces.length;faces.push({t,voisins:[]});
      for(let i=0;i<3;i++){const a=ids[i],b=ids[(i+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);edges.get(k).push([fi,a<b?1:-1]);}
    }
  }
  // La peau pie traverse plusieurs matières : fermeture et orientation contrôlées
  // sur le maillage complet, non sur chaque parcelle de couleur isolée.
  for(const voisins of edges.values()){
    assert.equal(voisins.length,2,'arête fermée');assert.equal(voisins[0][1]+voisins[1][1],0,'arête orientée');
    faces[voisins[0][0]].voisins.push(voisins[1][0]);faces[voisins[1][0]].voisins.push(voisins[0][0]);
  }
  const seen=new Set();for(let i=0;i<faces.length;i++)if(!seen.has(i)){
    let volume=0;const origine=faces[i].t[0],pile=[i];seen.add(i);
    while(pile.length){const {t,voisins}=faces[pile.pop()];const [a,b,c]=t.slice(0,3).map(v=>sub(v,origine));volume+=dot(a,cross(b,c))/6;
      for(const v of voisins)if(!seen.has(v)){seen.add(v);pile.push(v);}}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(lisses>0);assert.ok(triangles<=(niveau===1?1100:10000));assert.ok(min[1]>=-1e-8&&min[1]<1e-8,'sol y=0');
  assert.ok(max[1]>1.45&&max[1]<1.9);assert.ok(max[0]-min[0]>4&&max[0]-min[0]<7);assert.ok(max[2]-min[2]>3&&max[2]-min[2]<6);
  for(const k of ['brune','grise','pie','creme','corne','sabot','cloche'])assert.ok(noms.has('poste-vaches-'+k));
  return triangles;
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),v=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(v.recul.length===2&&v.recul[0]>=0&&v.recul[1]>=v.recul[0]&&v.pas>2*v.rayon&&v.souplesse===0&&v.raccord===0);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|require|Date)\b|\bMath\s*\.\s*random/);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer({saison:'automne'})),hash(p.creer()));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau,p.placement.rayon);
});
test('saisons : mêmes silhouettes et éclaircissement de la robe hivernale',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=p.creer({graine:130,niveau,saison:'automne'});for(const saison of saisons){const b=p.creer({graine:130,niveau,saison});verifier(b,niveau,p.placement.rayon);assert.equal(hash(a.map(x=>x.tri)),hash(b.map(x=>x.tri)));if(saison==='hiver')assert.notEqual(hash(a),hash(b));}
  }
});
test('déterminisme, graines distinctes, options invalides et LOD réduit',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete'}),a=hash(p.creer(o));p.creer({graine:99,niveau:1-niveau});assert.equal(hash(p.creer(o)),a);assert.equal(hash(q.creer(o)),a);h.add(a);}assert.equal(h.size,graines.length);
  }
  const def=hash(p.creer());for(const graine of [null,undefined,NaN,Infinity,{}])assert.equal(hash(p.creer({graine})),def);
  for(const niveau of [null,undefined,-1,2,'1',NaN])assert.equal(hash(p.creer({niveau})),def);
  assert.equal(hash(p.creer({saison:'inconnue'})),def);
  const count=v=>v.reduce((n,x)=>n+x.tri.length,0);assert.ok(count(p.creer({niveau:1}))<count(p.creer())/5);
});
test('aucun tableau mutable partagé entre deux créations',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=0;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
