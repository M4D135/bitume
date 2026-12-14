import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ailerons-braques';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const graines=[0,46,-17,0xffffffff,'nez',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin={};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,
    Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  const module=ctx.BITUME.poste[nom];
  return {module,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierVolume(p){
  const edges=new Map();let vol=0;
  for(const [a,b,c,na,nb,nc] of p.tri){
    const face=cross(sub(b,a),sub(c,a));const aire=Math.hypot(...face);
    assert.ok(aire>1e-12);
    for(const n of [na,nb,nc]){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(face,n)/aire>1e-8);}
    for(const [x,y] of [[a,b],[b,c],[c,a]]){
      const u=JSON.stringify(x),v=JSON.stringify(y),cle=u<v?u+'|'+v:v+'|'+u;
      const r=edges.get(cle)||[0,0];r[0]++;r[1]+=u<v?1:-1;edges.set(cle,r);
    }
    vol+=dot(a,cross(b,c))/6;
  }
  for(const [n,sens] of edges.values()){assert.equal(n,2,p.nom+' arête fermée');assert.equal(sens,0,p.nom+' orientation');}
  assert.ok(vol>0,p.nom+' volume positif');
}
function verifier(pieces,niveau){
  const noms=new Set();let nb=0,bas=Infinity;
  assert.ok(pieces.length<=14 && pieces.length>=4);
  for(const p of pieces){
    assert.match(p.nom,/^poste-ailerons-braques-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom); assert.ok([7.125,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}for(const v of t.slice(0,3))bas=Math.min(bas,v[1]);}
    nb+=p.tri.length;verifierVolume(p);
  }
  proche(bas,0);assert.ok(nb<=(niveau===0?2400:300));
  const alpha=3*Math.PI/180, c=Math.cos(alpha),s=Math.sin(alpha);
  for(const [cote,lib] of [[-1,'gauche'],[1,'droite']]){
    const carbone=pieces.find(p=>p.nom.endsWith(lib+'-carbone'));
    const inox=pieces.find(p=>p.nom.endsWith(lib+'-attaque-inox'));
    assert.equal(carbone.mat,7.125);assert.ok(carbone.couleur.every(x=>x<.04));assert.equal(inox.mat,1.125);
    const pts=[...carbone.tri,...inox.tri].flatMap(t=>t.slice(0,3));
    const z=pts.map(p=>p[2]*cote);proche(Math.min(...z),.32);proche(Math.max(...z),.92);
    const coupe=pts.filter(p=>Math.abs(p[2]*cote-.62)<1e-8);
    const q=p=>c*p[0]+s*p[1];const min=Math.min(...coupe.map(q)),max=Math.max(...coupe.map(q));
    proche(max-min,.30);const av=coupe.find(p=>Math.abs(q(p)-max)<1e-9);
    const ar=coupe.filter(p=>Math.abs(q(p)-min)<1e-9);const y0=Math.min(...ar.map(p=>p[1])),y1=Math.max(...ar.map(p=>p[1]));
    const x0=ar.find(p=>p[1]===y0)[0],x1=ar.find(p=>p[1]===y1)[0];
    proche(Math.atan2(av[1]-(y0+y1)/2,av[0]-(x0+x1)/2),alpha);
    assert.ok(pts.every(p=>p[1]<.06));
    const ac=new Set(carbone.tri.flatMap(t=>t.slice(0,3)).map(JSON.stringify));
    const ai=new Set(inox.tri.flatMap(t=>t.slice(0,3)).map(JSON.stringify));
    assert.ok([...ai].filter(k=>ac.has(k)).length>=6,'jonction sans fente');
  }
  return nb;
}
test('registre autonome, taille et placement fixe',()=>{
  const {module,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  const p=module.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.92);assert.ok(p.pas>0);assert.equal(p.recul.length,2);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, incidence, matières, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et options hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const opt=Object.freeze({graine,niveau});const ref=hash(a.creer(opt));a.creer({graine:2026,niveau:1-niveau});
    assert.equal(hash(b.creer(opt)),ref);assert.equal(hash(a.creer(opt)),ref);
    for(const saison of saisons)assert.equal(hash(a.creer({...opt,saison,vent:1})),ref);
  }
  const ref=hash(a.creer());for(const opt of [null,undefined,NaN,{},'x',{graine:NaN},{niveau:NaN},{graine:Infinity}])assert.equal(hash(a.creer(opt)),ref);
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
test('LOD réduit, tableaux indépendants',()=>{
  const {creer}=charger();assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
  const a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
