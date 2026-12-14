import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/moyeu-roue.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/moyeu-roue.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const graines=[0,1,-17,46,20261214,0xffffffff,'moyeu','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['moyeu-roue','temoin']);
  return {poste:c.BITUME.poste['moyeu-roue'],creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['moyeu-roue'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifie le sens et l'étanchéité de chaque composante, y compris les alésages.
function volumes(piece){
  const verts=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!verts.has(k))verts.set(k,verts.size);return verts.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,sens]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,'arête fermée');assert.equal(es[0][1]+es[1][1],0,'arête orientée');}
  const groupes=new Map();
  piece.tri.forEach((t,i)=>{const r=root(i);if(!groupes.has(r))groupes.set(r,{origine:t[0],volume:0,points:[]});const g=groupes.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,g.origine));g.volume+=dot(a,cross(b,c))/6;g.points.push(...t.slice(0,3));});
  for(const g of groupes.values())assert.ok(g.volume>0,'volume orienté vers extérieur');
  return [...groupes.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let triangles=0,lisses=0;const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-moyeu-roue-/);assert.equal(p.groupe,'moyeu-roue');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,7].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12);
      for(const n of t.slice(3)){near(Math.hypot(...n),1,1e-6);assert.ok(dot(face,n)/aire>1e-8);}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
      for(const v of t.slice(0,3)){assert.ok(v[1]>=-1e-8&&v[1]<=.2+1e-8);assert.ok(Math.hypot(v[0],v[1]-.1)<=.1+1e-8);assert.ok(v[2]>=-.027-1e-8&&v[2]<=.031+1e-8);}
    }
    const composants=volumes(p);
    if(p.nom.endsWith('-forge')){
      assert.equal(composants.length,1);const pts=composants[0].points;
      near(Math.max(...pts.map(v=>v[1]))-Math.min(...pts.map(v=>v[1])),.2);near(Math.min(...pts.map(v=>v[1])),0);
      near(Math.min(...pts.map(v=>Math.hypot(v[0],v[1]-.1))),.024);
      assert.ok(Math.max(...pts.map(v=>v[2]))>=.029-1e-8);
    }else if(p.nom.endsWith('-goujons')){
      assert.equal(composants.length,5);
      for(let i=0;i<5;i++){
        const a=-Math.PI/2+i*2*Math.PI/5,x=.065*Math.cos(a),y=.1+.065*Math.sin(a),pts=composants[i].points;
        near(Math.max(...pts.map(v=>Math.hypot(v[0]-x,v[1]-y))),.01);
        near(Math.max(...pts.map(v=>v[2])),.027);
        assert.ok(pts.every(v=>Math.hypot(v[0]-x,v[1]-y)<=.01000001));
      }
    }else assert.ok(composants.every(g=>g.points.every(v=>Math.hypot(v[0],v[1]-.1)>.087)));
  }
  assert.ok(noms.has('poste-moyeu-roue-forge')&&noms.has('poste-moyeu-roue-goujons'));assert.ok(lisses>0);
  assert.equal(triangles,niveau===1?200:1564);assert.ok(triangles<=(niveau===1?200:1600));
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*/g,''),/\b(?:Math\.random|Date|document|window|fetch|Image|require|import|export)\b/);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.2,souplesse:0,rayon:.11,raccord:0});
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons et vent sans effet sur la pièce rigide',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:333,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
test('repli options invalides et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());for(const o of [null,false,0,'',undefined])assert.equal(hash(creer(o)),def);
  for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
