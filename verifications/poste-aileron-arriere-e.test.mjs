import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='aileron-arriere-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,-17,0xffffffff,20261214,'ferro',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
// Chaque arête a exactement deux voisins orientés en sens contraire ;
// le volume signé de chaque composante indépendante doit être positif.
function volumes(p){
  const edges=new Map(),parent=p.tri.map((_,i)=>i),ids=new Map();
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=[Math.min(u,v),Math.max(u,v)].join(',');
    const e=edges.get(k)||[];if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom);assert.equal(e[0][1]+e[1][1],0,p.nom);}
  const vs=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!vs.has(r))vs.set(r,{o:t[0],v:0});const q=vs.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,p.nom+' : volume extérieur');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  const noms=new Set();let total=0,lisse=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([16,17,7,7.125,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom);
      for(const n of t.slice(3)){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/a>1e-8,p.nom);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse++;
    }
    volumes(p);
  }
  assert.ok(lisse>0);assert.ok(total<=(niveau===0?2250:350));
  const {min,max}=bornes(pieces);proche(min[1],0);proche(max[2]-min[2],1.05);proche(max[0]-min[0],.45);proche(max[1],.525);
  const trouver=n=>pieces.find(p=>p.nom==='poste-'+nom+'-'+n);
  const d=bornes([trouver('derives-rouges')]);proche(d.max[1]-d.min[1],.42);proche(d.max[0]-d.min[0],.45);
  const m=bornes([trouver('plan-principal')]),v=bornes([trouver('volet')]);
  assert.ok(m.min[0]-v.max[0]>.01,'fente entre les plans');
  assert.ok(trouver('plan-principal').couleur[0]>.7&&trouver('filet-rouge').couleur[1]<.04);
  return total;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  const p=poste.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.525&&p.pas>0&&p.recul.length===2);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et demi-budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}
    assert.notEqual(hash(a.creer({graine:0,niveau})),hash(a.creer({graine:1,niveau})));
  }
  for(const o of [null,false,'',NaN,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  const p=a.creer(),q=a.creer(),h=hash(q);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
