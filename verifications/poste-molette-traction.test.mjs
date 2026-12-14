import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/molette-traction.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/molette-traction.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
const get=(p,n)=>p.find(x=>x.nom==='poste-molette-traction-'+n);
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
const radial=p=>Math.hypot(p[1]-.025,p[2]);
const limite=Math.PI/4;

function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),
    Image:interdit('Image'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste['molette-traction'];
  return {ctx,module,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['molette-traction'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}

// Tous les volumes fermés, même les deux butées de la même matière.
function verifierVolume(p){
  const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const volumes=new Map();
  p.tri.forEach((t,i)=>{
    const r=root(i);if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});
    const c=volumes.get(r),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.origine));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,p.nom+' volume extérieur positif');
}

function verifier(p,niveau){
  assert.equal(p.length,5);assert.ok(p.length<=14);
  assert.equal(total(p),niveau===1?492:4288);
  assert.ok(total(p)<=(niveau===1?500:4500));
  const noms=new Set();let lisses=0;
  for(const piece of p){
    assert.match(piece.nom,/^poste-molette-traction-.+$/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,'molette-traction');assert.ok([7.25,1.125,1.25].includes(piece.mat));
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    for(const t of piece.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,piece.nom+' face non dégénérée');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,piece.nom+' normale extérieure');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;
    }
    verifierVolume(piece);
  }
  assert.ok(lisses>0);
  const gomme=get(p,'gomme-cannelee');assert.equal(gomme.mat,7.25);
  const pv=points(gomme);assert.ok(Math.abs(Math.max(...pv.map(radial))-.025)<1e-10,'diamètre 50 mm');
  const ys=pv.map(v=>v[1]);assert.ok(Math.min(...ys)>=-1e-10&&Math.min(...ys)<.001,'ancrage y=0 à la tolérance de tessellation');
  assert.ok(Math.max(...ys)<=.050+1e-10);
  const xs=pv.map(v=>v[0]);assert.ok(Math.min(...xs)<-.018&&Math.max(...xs)===.004);
  // Coupe de la tranche : dix minima à 3,6 mm au moins sous les crêtes.
  const x=niveau===1?.001:-.004;
  const coupe=new Map();for(const v of pv)if(v[0]===x)coupe.set(JSON.stringify(v),v);
  const r=[...coupe.values()].map(v=>({r:radial(v),a:Math.atan2(v[2],v[1]-.025)})).sort((a,b)=>a.a-b.a);
  assert.equal(r.length,niveau===1?30:100);
  let creux=0;for(let i=0;i<r.length;i++)if(r[i].r<r[(i+r.length-1)%r.length].r-1e-7&&r[i].r<r[(i+1)%r.length].r-1e-7)creux++;
  assert.equal(creux,10);assert.ok(Math.max(...r.map(x=>x.r))-Math.min(...r.map(x=>x.r))>=.00359);
  assert.equal(get(p,'axe-acier').mat,1.125);assert.ok(Math.max(...points(get(p,'axe-acier')).map(v=>v[0]))>=.023-1e-12);
}

test('module autonome, placement, taille et registre',()=>{
  const {ctx,module,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['molette-traction','temoin']);
  assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);
  assert.ok(module.placement.rayon>=.025&&module.placement.pas>=.05);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g,''),/\b(?:document|window|fetch|require|Image|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, dix sillons, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,46,-17,'traction',0xffffffff])for(const angle of [0,-limite,limite,.143])verifier(creer({niveau,graine,angle}),niveau);
});

test('rotation libre, butées symétriques et palier immobile aux deux LOD',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const neutre=creer({niveau,angle:0});
    for(const signe of [-1,1]){
      const angle=signe*limite,p=creer({niveau,angle});
      assert.equal(hash(p),hash(creer({niveau,angle:signe*100})));
      for(const n of ['palier-fixe','butees-fixes'])assert.equal(hash(get(p,n)),hash(get(neutre,n)));
      assert.notEqual(hash(get(p,'gomme-cannelee')),hash(get(neutre,'gomme-cannelee')));
      const doigt=points(get(p,'doigt-rotatif'));
      // Distance signée à la face de butée tangentielle au doigt (3 mm).
      const a=signe*(limite+Math.asin(.0015/.009));
      const distances=doigt.map(v=>signe*((v[2])*Math.cos(a)-(v[1]-.025)*Math.sin(a)));
      assert.ok(Math.max(...distances)<=1e-10,'pas de pénétration au cran');
      assert.ok(Math.max(...distances)>-.00025,'doigt au contact, à la tessellation près');
    }
    assert.notEqual(hash(neutre),hash(creer({niveau,angle:.19})));
  }
});

test('déterminisme, saisons neutres, repli et absence de mutation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'traction',niveau,angle:.4}),p=a.creer(o),h=hash(p);
    a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    assert.notEqual(hash(a.creer({...o,graine:1})),h);
    p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(a.creer(o)),h);
    for(const v of [NaN,Infinity,-Infinity,null,{},'45'])assert.equal(hash(a.creer({niveau,angle:v})),hash(a.creer({niveau})));
    for(const v of [NaN,Infinity,-Infinity,null,{}])assert.equal(hash(a.creer({niveau,graine:v})),hash(a.creer({niveau})));
  }
});
