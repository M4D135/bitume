import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arceau-cockpit-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,20261214,0xffffffff,'atelier',''];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function verifierVolume(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((f,i)=>{const a=f.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const vols=new Map();p.tri.forEach((f,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{o:f[0],v:0});const q=vols.get(k),[a,b,c]=f.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vols.values())assert.ok(q.v>0,p.nom+' volume extérieur');
  return vols.size;
}
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);assert.ok(compter(pieces)<=(niveau?350:2400));
  for(const p of pieces){
    assert.match(p.nom,/^poste-arceau-cockpit-d-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.25,1.125,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const f of p.tri){assert.equal(f.length,6);for(let i=0;i<6;i++){
      assert.equal(f[i].length,3);assert.ok(f[i].every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],f[i][k]);max[k]=Math.max(max[k],f[i][k]);}
      else assert.ok(Math.abs(Math.hypot(...f[i])-1)<1e-8,p.nom+' normale unitaire');
    }
    const n=cross(sub(f[1],f[0]),sub(f[2],f[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' aire positive');
    for(const u of f.slice(3))assert.ok(dot(n,u)/a>1e-8,p.nom+' normale extérieure');
    if(f[3].some((v,i)=>Math.abs(v-f[4][i])>1e-5))lisses++;
    }
    const nb=verifierVolume(p);
    if(p.nom.endsWith('jambes-force'))assert.equal(nb,2);
    if(p.nom.endsWith('platines'))assert.equal(nb,4);
    if(p.nom.endsWith('boulons'))assert.equal(nb,8);
    if(p.nom.endsWith('soudures'))assert.equal(nb,6);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.42)<1e-8);
  assert.ok(max[0]-min[0]>.35&&max[0]-min[0]<.39);assert.ok(max[2]-min[2]>.42&&max[2]-min[2]<.46);
  const tube=pieces.find(p=>p.nom.endsWith('tube-chrome'));assert.ok(tube);assert.equal(tube.mat,1.25);
  const v=tube.tri.flatMap(f=>f.slice(0,3));
  const xs=v.filter(p=>Math.abs(p[1]-.4)<.002&&Math.abs(p[2])<.001).map(p=>p[0]);
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-.04)<.0002,'diamètre au sommet 40 mm');
}
test('registre, taille et placement',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(Array.from(p.placement.recul),[0,0]);assert.ok(p.placement.pas>0&&p.placement.rayon>=.29);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
});
for(const niveau of [0,1])test('géométrie, cotes, volumes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, graines et niveaux indépendants',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);}assert.equal(hashes.size,graines.length);
  }assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
test('saisons et vent sans effet sur la pièce métallique',()=>{
  const p=charger();for(const niveau of [0,1])for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({niveau,saison,vent:.9})),hash(p.creer({niveau})));
});
test('options invalides et créations indépendantes',()=>{
  const p=charger(),h=hash(p.creer());for(const o of [undefined,null,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
