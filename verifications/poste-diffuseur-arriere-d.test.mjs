import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='diffuseur-arriere-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'diffuseur','',NaN,Infinity];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérifie chaque composante fermée, même si les normales diffèrent aux plis.
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comp=new Map();p.tri.forEach((t,i)=>{
    const r=root(i);if(!comp.has(r))comp.set(r,{o:t[0],v:0});const c=comp.get(r);
    const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,p.nom+' volume positif');
  return comp.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set(),nb={};
  let count=0,smooth=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-diffuseur-arriere-d-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([7,7.125,7.375,16,17,1.125,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale sortante');}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-6))smooth++;
    }
    nb[p.nom.slice(('poste-'+nom+'-').length)]=volumes(p);
  }
  assert.equal(count,niveau===0?3064:468);assert.ok(count<=(niveau===0?3500:500));
  assert.equal(nb.cloisons,4);assert.equal(nb.joues,2);assert.equal(nb.rampe,1);
  assert.equal(nb['lentille-rouge'],1);assert.ok(smooth>0);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>=.27&&max[1]<=.28);
  assert.ok(Math.abs(max[2]-min[2]-1)<1e-9);assert.ok(min[0]<-.32&&max[0]===.29);
  const rouge=pieces.find(p=>p.nom.endsWith('lentille-rouge'));
  assert.ok(rouge.couleur[0]>.4&&rouge.couleur[1]<.04);
  assert.ok(rouge.tri.every(t=>t.slice(0,3).every(v=>v[0]<-.31&&Math.abs(v[2])<=.055&&v[1]>.2)));
  // Six parois distinctes sur la sortie ; les cinq espaces sont libres à mi-hauteur.
  const parois=pieces.filter(p=>p.nom.endsWith('cloisons')||p.nom.endsWith('joues'));
  const bords=[-1,-.60,-.21,.21,.60,1].map(f=>f*.496);
  const rear=parois.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3))).filter(v=>v[0]===-.30);
  for(const z of bords)assert.ok(rear.some(v=>Math.abs(v[2]-z)<.012));
  for(let i=0;i<5;i++){const m=(bords[i]+bords[i+1])/2;assert.ok(rear.every(v=>Math.abs(v[2]-m)>.07));}
}
test('enveloppe, placement et autonomie',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(p.pas>0&&p.rayon>=.5&&p.recul.every(Number.isFinite));
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('normales, volumes, cinq canaux, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, vent nul et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau});const ref=hash(a.creer(o));
    a.creer({graine:47,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    assert.notEqual(hash(a.creer({graine:47,niveau})),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),ref);
    const mutable=a.creer(o);mutable[0].couleur[0]=99;mutable[0].tri[0][0][0]=99;
    assert.equal(hash(a.creer(o)),ref);
  }
  for(const o of [null,false,3,'test',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
