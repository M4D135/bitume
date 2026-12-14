import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/renard-lievre.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/renard-lievre.js'});
const animaux=['renard','lievre','ecureuil'];
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,46,-17,0xffffffff,20261214,'lisière',''];
const poses=['arret','fuite'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw Error('interdit '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['renard-lievre','temoin']);
  return {placement:ctx.BITUME.poste['renard-lievre'].placement,creer(o){ctx.o=o;try{return vm.runInContext("BITUME.poste['renard-lievre'].creer(o)",ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
function verifierVolumes(tris){
  // Les frontières entre teintes appartiennent au même volume ; souder par coordonnées.
  const sommets=new Map(),aretes=new Map(),parent=tris.map((_,i)=>i);
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  tris.forEach((t,i)=>{
    const ids=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const v=aretes.get(k);if(v.length)parent[racine(i)]=racine(v[0][0]);v.push([i,a<b?1:-1]);
    }
  });
  for(const v of aretes.values()){assert.equal(v.length,2,'volume fermé');assert.equal(v[0][1]+v[1][1],0,'arêtes opposées');}
  const volumes=new Map();
  tris.forEach((t,i)=>{const k=racine(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
}
function verifier(pieces,niveau,rayon,topologie=false){
  assert.ok(Array.isArray(pieces)&&pieces.length>=12&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  assert.ok(total(pieces)<=(niveau?900:8000));
  for(const p of pieces){
    assert.match(p.nom,/^poste-renard-lievre-(renard|lievre|ecureuil)-(pelage|ventre|extremites|regard|jarres)$/);
    assert.equal(p.groupe,'renard-lievre');assert.equal(p.mat,7);
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);assert.ok(t.every(v=>v.length===3&&v.every(Number.isFinite)));
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');assert.ok(dot(v,n)/aire>0,'normale extérieure');}
      for(const v of t.slice(0,3)){assert.ok(v[1]>=-1e-9);assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-9,'rayon de placement');}
    }
  }
  const bornes={renard:[.4,1.55,.30,.75],lievre:[.28,.8,.25,.72],ecureuil:[.18,.75,.16,.55]};
  for(const animal of animaux){
    const lot=pieces.filter(p=>p.nom.startsWith('poste-renard-lievre-'+animal+'-'));
    for(const suffixe of ['pelage','ventre','extremites','regard'])assert.ok(lot.some(p=>p.nom.endsWith('-'+suffixe)));
    const tris=lot.flatMap(p=>p.tri),pts=tris.flatMap(t=>t.slice(0,3));
    const min=[0,1,2].map(i=>Math.min(...pts.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...pts.map(p=>p[i])));
    const [l0,l1,h0,h1]=bornes[animal];assert.ok(max[0]-min[0]>=l0&&max[0]-min[0]<=l1,animal+' longueur');assert.ok(Math.abs(min[1])<1e-8,animal+' appui au sol');assert.ok(max[1]>=h0&&max[1]<=h1,animal+' hauteur');
    if(topologie)verifierVolumes(tris);
  }
  assert.ok(pieces.some(p=>p.tri.some(t=>dot(t[3],t[4])<.99999)),'normales lissées');
}
test('registre autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]&&placement.pas>0&&placement.rayon>0&&placement.raccord===0&&placement.souplesse===0);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  verifier(creer(),0,placement.rayon,true);
});
for(const niveau of [0,1])test('géométrie, cotes, budget et poses niveau '+niveau,()=>{
  const {placement,creer}=charger();
  for(const pose of poses)for(const graine of graines)verifier(creer({niveau,pose,graine}),niveau,placement.rayon,graine===46);
});
test('saisons : teintes distinctes, géométrie préservée, automne par défaut',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const pose of poses){
    const ps=saisons.map(saison=>creer({niveau,pose,saison,graine:128}));
    assert.equal(new Set(ps.map(hash)).size,4);assert.equal(new Set(ps.map(p=>hash(p.map(v=>v.tri)))).size,1);
    assert.equal(hash(ps[2]),hash(creer({niveau,pose,graine:128})));assert.equal(hash(ps[2]),hash(creer({niveau,pose,graine:128,saison:'invalide'})));
  }
});
test('déterminisme, diversité des graines, poses et LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=[];for(const graine of graines){const o=Object.freeze({niveau,graine,pose:'fuite'}),p=a.creer(o),h=hash(p);hs.push(h);a.creer({graine:333,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(h,hash(a.creer({...o,pose:'arret'})));}
    assert.equal(new Set(hs).size,graines.length);
  }
  assert.ok(total(a.creer({niveau:1}))<total(a.creer({niveau:0})));assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,pose:null,niveau:'1'})));
});
test('créations indépendantes et vent sans effet sur la pose statique',()=>{
  const {creer}=charger(),a=creer({graine:1}),b=creer({graine:1}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer({graine:1,vent:1})),h);
});
