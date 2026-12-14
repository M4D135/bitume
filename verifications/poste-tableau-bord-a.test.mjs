import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tableau-bord-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,20261214,0xffffffff,'tableau de bord',''];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw Error('dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('temps')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const [i,t] of piece.tri.entries())for(let j=0;j<3;j++){
    const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête non fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête mal orientée');}
  const vs=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>0,piece.nom+' : volume orienté positivement');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=6);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let nb=0,lisses=0;const comps=new Map();
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-tableau-bord-a-.+$/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.ok(matieres.has(piece.mat));assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(piece.tri.length>0);nb+=piece.tri.length;
    for(const t of piece.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'ni NaN ni infini');}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,piece.nom+' : normale intérieure');}
      for(const v of [a,b,c])for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
    comps.set(piece.nom.slice(('poste-'+nom+'-').length),volumes(piece));
  }
  assert.ok(nb<=(niveau===0?4500:700));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-.55)<.0002,'largeur 55 cm');assert.ok(Math.abs(min[1])<1e-8,'point bas à y=0');
  assert.ok(max[1]>.145&&max[1]<.165);assert.ok(max[0]-min[0]<.065);
  assert.equal(comps.get('tole'),1,'tôle monobloc fermée');assert.equal(comps.get('vis'),8);
  for(const k of ['rondelles','ecrous','leviers','embouts'])assert.equal(comps.get(k),2,k);
  if(niveau===0){assert.equal(comps.get('fentes'),8);assert.equal(comps.get('relief')+comps.get('cretes'),330);}
  return nb;
}
// Vérifie le passage suivant x dans les trois alésages, et la matière entre eux.
function touche(tri,z,y){
  const [a,b,c]=tri,u=b[2]-a[2],v=c[2]-a[2],r=b[1]-a[1],s=c[1]-a[1],det=u*s-v*r;
  if(Math.abs(det)<1e-13)return false;
  const k=((z-a[2])*s-(y-a[1])*v)/det,l=(u*(y-a[1])-r*(z-a[2]))/det;
  return k>=-1e-9&&l>=-1e-9&&k+l<=1+1e-9;
}
test('enveloppe autonome, placement rigide et source sous 14 Ko',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.equal(Buffer.byteLength(source,'utf8')<=14000,true);
  const pl=poste.placement;assert.equal(pl.souplesse,0);assert.equal(pl.raccord,0);assert.ok(pl.rayon>=.275);assert.equal(pl.pas,.55);
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1]){
  test('maillage fermé, normales, cotes, composants et budget LOD '+niveau,()=>{
    const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
  });
  test('trois alésages traversants, gabarits et entraxes LOD '+niveau,()=>{
    const {creer}=charger(),t=creer({niveau}).find(p=>p.nom.endsWith('-tole')).tri;
    for(const [cz,cy,r] of [[0,.073,.0525],[-.089,.071,.026],[.089,.071,.026]]){
      assert.ok(!t.some(q=>touche(q,cz,cy)));
      for(let j=0;j<32;j++){const a=j*Math.PI/16;assert.ok(!t.some(q=>touche(q,cz+.93*r*Math.cos(a),cy+.93*r*Math.sin(a))),'ouverture non obturée');assert.ok(t.some(q=>touche(q,cz+1.045*r*Math.cos(a),cy+1.045*r*Math.sin(a))),'diamètre maximal');}
    }
    for(const [z,y] of [[-.060,.073],[.060,.073],[.20,.06]])assert.ok(t.some(q=>touche(q,z,y)));
  });
}
test('déterminisme, options non modifiées et saisons sans effet mécanique',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,-17,'tableau']){
    const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [undefined,null,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('créations indépendantes et LOD réduit',()=>{
  const {creer}=charger(),a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));
});
