import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='petit-cadran-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,-17,0xffffffff,20261214,'cadran','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined,
    performance:{now:interdit},crypto:{getRandomValues:interdit},XMLHttpRequest:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}
    finally{delete ctx.options;}}};
}
// Vérifie chaque composante fermée indépendamment, y compris les vingt traits.
function volumes(piece){
  const parents=piece.tri.map((_,i)=>i),aretes=new Map(),sommets=new Map();
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(sommet);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const v=aretes.get(k);if(v.length)parents[racine(i)]=racine(v[0][0]);v.push([i,a<b?1:-1]);
    }
  });
  for(const v of aretes.values()){assert.equal(v.length,2,piece.nom+' : arête fermée');assert.equal(v[0][1]+v[1][1],0,piece.nom+' : orientation');}
  const sommes=new Map();
  piece.tri.forEach((t,i)=>{const k=racine(i);if(!sommes.has(k))sommes.set(k,{o:t[0],v:0});
    const s=sommes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,s.o));s.v+=dot(a,cross(b,c))/6;});
  for(const s of sommes.values())assert.ok(s.v>0,piece.nom+' : volume extérieur');
  return sommes.size;
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=7);
  const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let nb=0,lisses=0,traits=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-petit-cadran-c-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);
      }
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12);for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5||Math.abs(x-t[5][i])>1e-5))lisses++;
    }
    const comp=volumes(p);
    if(p.nom.endsWith('traits-longs')){assert.equal(comp,5);traits+=comp;}
    else if(p.nom.endsWith('traits-courts')){assert.equal(comp,15);traits+=comp;}
    else assert.equal(comp,1);
  }
  assert.equal(traits,20);assert.ok(lisses>0);
  assert.equal(nb,niveau===1?448:2746);assert.ok(nb<=(niveau===1?450:3000));
  assert.ok(Math.abs(min[1])<1e-9&&Math.abs(max[1]-.055)<1e-9);
  assert.ok(Math.abs(max[2]-min[2]-.055)<1e-9);
  assert.ok(Math.abs(max[0]-.018)<1e-9&&min[0]>=-.00436&&min[0]<=-.004);
  for(const s of ['lunette','fond','aiguille','moyeu','boitier'])assert.ok(noms.has('poste-'+nom+'-'+s));
  return nb;
}
test('registre autonome, taille et placement',()=>{
  const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  const p=poste.placement;assert.equal(JSON.stringify(p.recul),'[0,0]');assert.equal(p.rayon,.0275);
  assert.equal(p.pas,.055);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, volumes, normales et budget N'+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('pièce non végétale : saisons et vent sans effet',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const ref=hash(creer({graine:46,niveau}));for(const saison of saisons)assert.equal(hash(creer({graine:46,niveau,saison,vent:1})),ref);
  }
});
test('déterminisme, graines, options hors domaine et VM indépendante',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const ref=hash(a.creer({graine:46,niveau}));
    for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),ref);
    for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:123,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.notEqual(hash(a.creer({graine:1,niveau})),hash(a.creer({graine:2,niveau})));
  }
  const ref=hash(a.creer());for(const o of [null,false,0,'',{}, {niveau:'1'}, {niveau:NaN}])assert.equal(hash(a.creer(o)),ref);
});
test('créations indépendantes et LOD allégé',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
  const n=a=>a.reduce((s,p)=>s+p.tri.length,0);assert.ok(n(creer({niveau:1}))<n(creer({niveau:0})));
});
