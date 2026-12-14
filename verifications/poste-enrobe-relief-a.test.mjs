import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='enrobe-relief-a';
const source=readFileSync(new URL('../src/poste/enrobe-relief-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/enrobe-relief-a.js'});
const graines=[0,1,291,20261214,-17,0x7fffffff,0xffffffff,'enrobé','FerroView',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste[nom],creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['enrobe-relief-a'].creer(options)",contexte,{timeout:3000});}finally{delete contexte.options;}}};
}
// Composantes connexes par aretes, fermeture, orientation et dimensions reelles.
function volumes(piece){
  const aretes=new Map(), parent=piece.tri.map((_,i)=>i), pts=new Map();
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],key=Math.min(u,v)+','+Math.max(u,v);
    if(!aretes.has(key))aretes.set(key,[]);const e=aretes.get(key);
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const groupes=new Map();piece.tri.forEach((tri,i)=>{const k=root(i);if(!groupes.has(k))groupes.set(k,{origin:tri[0],p:new Map(),v:0});
    const g=groupes.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,g.origin));g.v+=dot(a,cross(b,c))/6;
    for(const p of tri.slice(0,3))g.p.set(JSON.stringify(p),p);
  });
  for(const g of groupes.values())assert.ok(g.v>0,piece.nom+' : volume extérieur');
  return [...groupes.values()];
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=3&&pieces.length<=14);let total=0,granulats=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-enrobe-relief-a-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,23].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-7);
    }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' : aire positive');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      if(p.nom.endsWith('-liant')&&f[1]>1e-12)for(let i=0;i<3;i++)if(Math.abs(t[i][0])===1||Math.abs(t[i][2])===1){assert.equal(t[i][1],.014);assert.equal(JSON.stringify(t[i+3]),'[0,1,0]');}
    }
    const vs=volumes(p);
    if(p.nom.endsWith('-liant')){assert.equal(vs.length,1);const dessus=p.tri.filter(t=>cross(sub(t[1],t[0]),sub(t[2],t[0]))[1]>0).flatMap(t=>t.slice(0,3));assert.ok(dessus.some(v=>v[1]<.011),'creux réels');}
    else if(p.nom.endsWith('-fissures')){assert.equal(vs.length,2);for(const v of vs){const a=[...v.p.values()];assert.ok(Math.max(...a.map(q=>q[0]))-Math.min(...a.map(q=>q[0]))>.9);assert.ok(a.every(q=>Math.abs(q[0])<1&&Math.abs(q[2])<1));}}
    else for(const v of vs){const a=[...v.p.values()];let d=0;for(const x of a)for(const y of a)d=Math.max(d,Math.hypot(x[0]-y[0],x[2]-y[2]));assert.ok(d>=.008-1e-10&&d<=.014+1e-10,'granulat de 8–14 mm');granulats++;}
  }
  assert.ok(total<=(niveau===1?700:5000));assert.ok(lisses>0);assert.ok(granulats>=(niveau===1?35:600));
  assert.equal(min[0],-1);assert.equal(max[0],1);assert.equal(min[2],-1);assert.equal(max[2],1);assert.equal(min[1],0);assert.ok(max[1]<.024);
  return total;
}
test('enrobé : autonomie, taille et placement raccordable dans les deux axes',()=>{
  const {contexte,poste}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(poste.placement.pas,2);assert.equal(poste.placement.raccord,2);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.rayon,Math.SQRT2);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|Date|XMLHttpRequest|WebSocket|require)\b/);
});
for(const niveau of [0,1])test('enrobé : topologie, relief, granulats, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('enrobé : reproductibilité, graines, saisons minérales et niveaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(empreintes.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [null,undefined,NaN,Infinity,-Infinity,{}])assert.equal(hash(a.creer({graine})),h);
  assert.equal(hash(a.creer({niveau:'1'})),h);assert.notEqual(hash(a.creer({niveau:1})),h);
});
test('enrobé : résultats indépendants et LOD réduit',()=>{
  const {creer}=charger();const a=creer({graine:291}),b=creer({graine:291}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({graine:291})),h);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer(),0));
});
