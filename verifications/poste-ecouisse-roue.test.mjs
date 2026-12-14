import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ecouisse-roue';
const source=readFileSync(new URL('../src/poste/ecouisse-roue.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/ecouisse-roue.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
const graines=[0,1,46,20261214,-17,0xffffffff,'roue','', 'écrou'];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('appel non autorisé');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,document:undefined,Image:interdit,WebSocket:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const creer=options=>{contexte.opts=options;try{return vm.runInContext("BITUME.poste['ecouisse-roue'].creer(opts)",contexte,{timeout:1000});}finally{delete contexte.opts;}};
  return {creer,placement:contexte.BITUME.poste[nom].placement};
}

// Les surfaces de chaque écrou sont réparties entre ses matières. Vérifier
// ensemble les arêtes, les six composantes fermées et leur orientation.
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), points=new Map(), aretes=new Map(), triangles=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-ecouisse-roue-.+$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);
    assert.ok([1.125,1.25,7,7.375].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));const aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of t.slice(3)){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      const ids=t.slice(0,3).map(v=>{const cle=JSON.stringify(v);if(!points.has(cle))points.set(cle,{id:points.size,v});return points.get(cle).id;});
      const indice=triangles.length;triangles.push({t,ids});
      for(let j=0;j<3;j++){
        const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
        if(!aretes.has(cle))aretes.set(cle,[]);aretes.get(cle).push([indice,a<b?1:-1]);
      }
    }
  }
  assert.equal(triangles.length,niveau===0?300:36);
  assert.ok(triangles.length<=(niveau===0?300:40));
  const parents=triangles.map((_,i)=>i), racine=i=>{while(parents[i]!==i)i=parents[i];return i;};
  for(const voisines of aretes.values()){
    assert.equal(voisines.length,2,'arête fermée');assert.equal(voisines[0][1]+voisines[1][1],0,'arête orientée');
    parents[racine(voisines[0][0])]=racine(voisines[1][0]);
  }
  const groupes=new Map();
  triangles.forEach(({t,ids},i)=>{const r=racine(i);if(!groupes.has(r))groupes.set(r,{origine:t[0],vol:0,pts:new Set(),n:0});
    const g=groupes.get(r);const [a,b,c]=t.slice(0,3).map(v=>sub(v,g.origine));g.vol+=dot(a,cross(b,c))/6;ids.forEach(id=>g.pts.add(id));g.n++;});
  assert.equal(groupes.size,6,'six écrous indépendants');
  const liste=[...points.values()].map(p=>p.v), centres=[];
  proche(Math.min(...liste.map(p=>p[1])),0);proche(Math.min(...liste.map(p=>p[2])),0);proche(Math.max(...liste.map(p=>p[2])),.018);
  assert.ok(Math.max(...liste.map(p=>Math.abs(p[0])))<=.075);
  for(const g of groupes.values()){
    assert.ok(g.vol>0,'volume orienté vers extérieur');assert.equal(g.n,niveau===0?50:6);
    const z=niveau===0?0:.018;
    const ring=[...g.pts].map(id=>liste[id]).filter(p=>p[2]===z);
    assert.equal(ring.length,niveau===0?6:4);
    const c=ring.reduce((a,p)=>a.map((v,k)=>v+p[k]/ring.length),[0,0,0]);centres.push(c);
    const ord=ring.sort((a,b)=>Math.atan2(a[1]-c[1],a[0]-c[0])-Math.atan2(b[1]-c[1],b[0]-c[0]));
    for(let i=0;i<ord.length;i++){
      const a=ord[i],b=ord[(i+1)%ord.length];
      proche(Math.hypot(a[0]-c[0],a[1]-c[1]),.025/Math.sqrt(3));
      if(niveau===0){const e=sub(b,a),d=sub(c,a);proche(2*Math.hypot(...cross(e,d))/Math.hypot(...e),.025);}
    }
  }
  const centre=centres.reduce((a,p)=>a.map((v,k)=>v+p[k]/6),[0,0,0]);
  for(const c of centres)proche(Math.hypot(c[0]-centre[0],c[1]-centre[1]),.060);
  if(niveau===0){
    assert.equal(pieces.find(p=>p.nom.endsWith('frein-bleu')).tri.length,36);
    assert.equal(pieces.find(p=>p.nom.endsWith('frein-stries')).tri.length,36);
    assert.equal(pieces.find(p=>p.nom.endsWith('empreintes-cle')).tri.length,12);
    assert.ok(pieces.some(p=>p.tri.some(t=>t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))), 'normales lissées');
  }
}

test('registre autonome, taille et placement',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(placement)),{recul:[0,0],pas:.16,souplesse:0,rayon:.08,raccord:0});
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons invariantes et options invalides',()=>{
  const {creer}=charger(), second=charger().creer;
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){
      const options=Object.freeze({graine,niveau}), attendu=hash(creer(options));h.add(attendu);
      creer({graine:999,niveau:1-niveau});assert.equal(hash(creer(options)),attendu);assert.equal(hash(second(options)),attendu);
      for(const saison of saisons)assert.equal(hash(creer({...options,saison,vent:.9})),attendu);
    }assert.equal(h.size,graines.length);
    for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine,niveau})),hash(creer({niveau})));
  }
  const h=hash(creer());for(const opts of [null,false,3,'roue',{}, {niveau:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(opts)),h);
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
