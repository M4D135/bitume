import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='panneau-alcantara';
const source=readFileSync(new URL('../src/poste/panneau-alcantara.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/panneau-alcantara.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,260,-17,0xffffffff,20261214,'suede','',NaN,Infinity];
const nb=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  function creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["panneau-alcantara"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}
  return {contexte,poste,creer};
}
// Vérifier l'étanchéité du tissu assemblé, puis celle des éléments monomatière.
// La nappe est découpée par couleur, pas en volumes superposés.
function ferme(tris){
  const edges=new Map();let volume=0;const ids=new Map();
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [a,b,c] of tris){
    const v=[a,b,c].map(id);
    for(let i=0;i<3;i++){const u=v[i],w=v[(i+1)%3],k=Math.min(u,w)+','+Math.max(u,w),e=edges.get(k)||[0,0];e[0]++;e[1]+=u<w?1:-1;edges.set(k,e);}
    volume+=dot(a,cross(b,c))/6;
  }
  for(const [n,s] of edges.values()){assert.equal(n,2,'arête fermée');assert.equal(s,0,'arête orientée');}
  assert.ok(volume>0,'volume extérieur');
}
function bornes(tris){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of tris)for(const p of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
  return {min,max};
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=5);
  const noms=new Set(),tissu=[];let lisses=0,fibres=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-panneau-alcantara-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.375,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    if(/-(dos|t[0-5])$/.test(p.nom))tissu.push(...p.tri);
    else if(/-fibre[0-2]$/.test(p.nom)){
      assert.equal(p.tri.length%4,0);
      for(let i=0;i<p.tri.length;i+=4){
        const t=p.tri.slice(i,i+4);ferme(t);
        const [a,b,c]=t[0],d=t[1][1];assert.ok(d[0]>(a[0]+b[0]+c[0])/3,'poil vers +x');assert.ok(d[1]>a[1]);
        assert.ok(Math.hypot(d[0]-c[0],d[1]-c[1],d[2]-c[2])<.0012,'fibre courte');fibres++;
      }
    }else ferme(p.tri);
  }
  ferme(tissu);assert.ok(lisses>0);
  const {min,max}=bornes(tissu);const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  proche(min[0],-.15);proche(max[0],.15);proche(min[2],-.10);proche(max[2],.10);proche(min[1],0);
  assert.ok(max[1]>.006&&max[1]<.009);
  const ensemble=bornes(pieces.flatMap(p=>p.tri));proche(ensemble.min[1],0);proche(ensemble.min[0],-.15);proche(ensemble.max[0],.15);proche(ensemble.min[2],-.10);proche(ensemble.max[2],.112);assert.ok(ensemble.max[1]<.009);
  assert.ok(noms.has('poste-'+nom+'-plastique')&&noms.has('poste-'+nom+'-colle'));
  assert.ok(pieces.filter(p=>/-t[0-2]$/.test(p.nom)).some(p=>p.tri.length>0),'empreinte sombre');
  assert.equal(fibres,niveau===0?570:0);assert.equal(nb(pieces),niveau===0?4400:430);assert.ok(nb(pieces)<=(niveau===0?4500:500));
}
test('module autonome, taille et placement',()=>{
  const {contexte,poste,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  const p=poste.placement;assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=Math.hypot(.15,.112));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, valeurs invalides, saisons et vent sans effet sur la pièce',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({graine:'suede',niveau});const h=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:.9})),h);
    a.creer({graine:777,niveau:1-niveau});assert.equal(hash(a.creer(options)),h);assert.equal(hash(b.creer(options)),h);
    assert.notEqual(hash(a.creer({graine:42,niveau})),h);
    const defaut=hash(a.creer({niveau}));for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),defaut);
  }
  for(const o of [undefined,null,{},false,'suede',0])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const niveau of [2,-1,'1',NaN,Infinity,null])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('pas de partage mutable entre créations',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][1]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
