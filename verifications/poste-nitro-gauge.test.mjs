import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/nitro-gauge.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/nitro-gauge.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,77,-17,0xffffffff,'nitro',''];
const compter=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
const trouver=(ps,nom)=>ps.find(p=>p.nom==='poste-nitro-gauge-'+nom);
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['nitro-gauge','temoin']);
  return {module:ctx.BITUME.poste['nitro-gauge'],creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['nitro-gauge'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(ps,niveau){
  assert.ok(ps.length>=3&&ps.length<=14);
  assert.ok(compter(ps)<=(niveau===1?280:2200));
  const noms=new Set();let lisses=0;
  for(const p of ps){
    assert.match(p.nom,/^poste-nitro-gauge-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'nitro-gauge');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-15,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=t.slice(0,3).map(v=>JSON.stringify(v));
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,old=edges.get(k)||[0,0];edges.set(k,[old[0]+1,old[1]+(a<b?1:-1)]);}
      for(const v of t.slice(0,3)){assert.ok(v[1]>=-1e-9&&v[1]<=.020*Math.sqrt(3)+1e-9);assert.ok(Math.abs(v[2])<=.020+1e-9);assert.ok(Math.abs(v[0])<=.0052);}
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const [n,sens] of edges.values()){assert.equal(n,2,p.nom+' : arête ouverte');assert.equal(sens,0,p.nom+' : sens incohérent');}
  }
  const carter=points(trouver(ps,'carter')),min=i=>Math.min(...carter.map(v=>v[i])),max=i=>Math.max(...carter.map(v=>v[i]));
  assert.ok(Math.abs(min(1))<1e-9);assert.ok(Math.abs(max(1)-.020*Math.sqrt(3))<1e-9);assert.ok(Math.abs(max(2)-min(2)-.040)<1e-9);
  if(trouver(ps,'bulles'))assert.ok(lisses>0);
}
test('enveloppe autonome, placement et taille',()=>{
  const {module,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);assert.ok(module.placement.rayon>=.020&&module.placement.pas>=.040);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|XMLHttpRequest|WebSocket|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const niveauLiquide of [0,.001,.01,.1,.25,.5,.50000001,.72,.95,1])verifier(creer({niveau,graine,niveauLiquide,temps:.123}),niveau);
});
test('la vidange est monotone, rapide, et le vide reste visible',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const haut=ps=>Math.max(...points(trouver(ps,'menisque')).map(v=>v[1]));
    const options={niveau,niveauLiquide:1,decharge:true};let precedent=Infinity;
    for(const temps of [0,.1,.2,.3,.4,.5]){const ps=creer({...options,temps});assert.ok(haut(ps)<precedent);precedent=haut(ps);}
    const vide=creer({...options,temps:.55});assert.equal(vide.length,3);assert.ok(!trouver(vide,'liquide')&&!trouver(vide,'menisque')&&!trouver(vide,'bulles'));verifier(vide,niveau);
    assert.equal(hash(vide),hash(creer({niveau,niveauLiquide:0})));
  }
});
test('les bulles montent et restent sous le ménisque',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]){
    const a=creer({niveau,graine:77,temps:0}),b=creer({niveau,graine:77,temps:.07});
    const p0=trouver(a,'bulles'),p1=trouver(b,'bulles'),n=niveau===1?30:144;
    const cy=p=>p.tri.slice(0,n).flatMap(t=>t.slice(0,3)).reduce((s,v)=>s+v[1],0)/(n*3);
    assert.ok(cy(p1)>cy(p0));assert.notEqual(hash(p0),hash(p1));
    for(const ps of [a,b]){const ys=points(trouver(ps,'menisque')).map(v=>v[1]),h=Math.max(...ys);assert.ok(points(trouver(ps,'bulles')).every(v=>v[1]<h));}
  }
});
test('déterminisme, saisons neutres, repli NaN et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine,temps:.2}),ps=a.creer(o),h=hash(ps);
    assert.equal(h,hash(b.creer(o)));a.creer({graine:'autre',niveau:1-niveau});assert.equal(h,hash(a.creer(o)));
    for(const saison of saisons)assert.equal(h,hash(a.creer({...o,saison,vent:.9})));
    ps[0].couleur[0]=0;ps[0].tri[0][0][0]=42;assert.equal(h,hash(a.creer(o)));
  }
  for(const o of [undefined,null,{},false,{graine:NaN,niveau:NaN,niveauLiquide:NaN,temps:Infinity}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
