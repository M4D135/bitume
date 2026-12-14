import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/housse-phare.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/housse-phare.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.375,17]);
function charger(){
  const interdit=nom=>()=>{throw new Error(nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['housse-phare','temoin']);
  return {placement:ctx.BITUME.poste['housse-phare'].placement,creer(options){
    ctx.options=options;try{return vm.runInContext("BITUME.poste['housse-phare'].creer(options)",ctx,{timeout:1000});}finally{delete ctx.options;}
  }};
}
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function volume(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const index=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(index);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const vols=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!vols.has(k))vols.set(k,{o:t[0],v:0});const q=vols.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vols.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau,t){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>0);
  let count=0,smooth=0;const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-housse-phare-.+$/);assert.equal(p.groupe,'housse-phare');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const tri of p.tri){
      assert.equal(tri.length,6);for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/area>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))smooth++;
    }
    volume(p);
  }
  assert.equal(count,niveau===0?592:76);assert.ok(count<=(niveau===0?600:80));assert.ok(smooth>0);
  const cap=pieces.find(p=>p.nom.endsWith('cache-carbone')),feu=pieces.find(p=>p.nom.endsWith('cerclage-poli'));
  assert.equal(cap.mat,7.125);assert.equal(feu.mat,1.25);assert.ok(pieces.some(p=>p.nom.endsWith('servo')));assert.ok(pieces.some(p=>p.nom.endsWith('tige-verin')));
  const angle=t*145*Math.PI/180,cs=Math.cos(angle),sn=Math.sin(angle);
  const local=cap.tri.flatMap(tr=>tr.slice(0,3).map(([x,y,z])=>[(x-.064)*cs+(y-.124)*sn,-(x-.064)*sn+(y-.124)*cs,z]));
  for(const [axe,cote] of [[1,.12],[2,.20]]){const vals=local.map(v=>v[axe]);assert.ok(Math.abs(Math.max(...vals)-Math.min(...vals)-cote)<1e-8,'cote cache');}
  const b=bornes(pieces);assert.ok(Math.abs(b.min[1])<1e-8,'sol y=0');assert.ok(b.max[1]<.25);assert.ok(b.min[0]>=-.07&&b.max[0]<.19);assert.ok(b.min[2]>=-.101&&b.max[2]<=.101);
  const opt=pieces.filter(p=>p.nom.endsWith('optique')||p.nom.endsWith('projecteur'));
  const cb=bornes([cap]),ob=bornes(opt);
  if(t===0){assert.ok(cb.min[0]>ob.max[0],'cache devant le feu');assert.ok(cb.min[1]<ob.min[1]&&cb.max[1]>ob.max[1]);assert.ok(cb.min[2]<ob.min[2]&&cb.max[2]>ob.max[2]);}
  if(t===1){assert.ok(cb.min[1]>ob.max[1],'feu dégagé');assert.ok(cb.max[1]>.21);}
}
test('module autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const {placement,creer}=charger();assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.19&&placement.pas>0);assert.equal(placement.recul.length,2);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'carbone',''])for(const ouverture of [0,.25,.5,.75,1])verifier(creer({niveau,graine,ouverture}),niveau,ouverture);
});
test('saisons neutres, limites et repli',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const base=hash(creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({niveau,saison,vent:10})),base);
    for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({niveau,graine})),base);
    for(const ouverture of [null,NaN,Infinity,'0'])assert.equal(hash(creer({niveau,ouverture})),base);
    assert.equal(hash(creer({niveau,ouverture:2})),base);assert.equal(hash(creer({niveau,ouverture:-1})),hash(creer({niveau,ouverture:0})));
  }
});
test('déterminisme inter-VM, isolation et graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:'essai',niveau,ouverture:.64}),p=a.creer(options),h=hash(p);
    a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);
    p[0].couleur[0]=100;p[0].tri[0][0][0]=100;p[0].tri[0][3][0]=100;assert.equal(hash(a.creer(options)),h);
    assert.notEqual(hash(a.creer({...options,graine:'autre'})),h);
  }
});
