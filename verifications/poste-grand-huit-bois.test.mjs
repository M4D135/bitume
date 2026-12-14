import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='grand-huit-bois';
const source=readFileSync(new URL('../src/poste/grand-huit-bois.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/grand-huit-bois.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,152,20261214,-17,0xffffffff,'bois',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,document:undefined,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["grand-huit-bois"].creer(options)',c,{timeout:3000});}finally{delete c.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0);}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  let n=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-grand-huit-bois-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,23,7,18.125,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){n++;assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3){const a=t[i];assert.ok(Math.hypot(a[0],a[2])<=rayon+1e-8);for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);}}
      else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
    }
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
    for(const v of t.slice(3))assert.ok(dot(f,v)/aire>1e-8);
    if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
    }
    volumes(p);
  }
  assert.ok(n<=(niveau===1?1000:9000),'budget '+n);
  if(niveau===0){assert.ok(lisses>0);assert.ok(noms.has('poste-grand-huit-bois-fer'));assert.ok(noms.has('poste-grand-huit-bois-rouille'));}
  assert.ok(noms.has('poste-grand-huit-bois-bande'));
  assert.ok(Math.abs(min[0]+4)<1e-8&&Math.abs(max[0]-4)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-9)<1e-8);
  assert.ok(min[2]>=-2.7&&max[2]<=2.7);
  return n;
}
// Signature exacte des cinq couches longitudinales : invariance de section,
// translation d'une travée et raccord possible entre les deux LOD.
function section(pieces,x){
  const points=new Set();for(const p of pieces)if(/-(brun|traverses|lame|rail|bande)$/.test(p.nom))for(const t of p.tri)for(const v of t.slice(0,3))if(Math.abs(v[0]-x)<1e-9&&v[1]>=8.35&&Math.abs(v[2])<1){points.add(p.nom+'|'+v[1].toFixed(8)+'|'+v[2].toFixed(8));}
  return [...points].sort();
}
test('module autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(placement.raccord,8);assert.equal(placement.pas,8);assert.equal(placement.souplesse,0);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,placement.rayon);
});
test('raccord exact de la voie à ±4, indépendamment de la graine et du LOD',()=>{
  const {creer}=charger(),s=section(creer({niveau:0}),-4);assert.equal(s.length,40);
  for(const niveau of [0,1])for(const graine of graines){const p=creer({graine,niveau});assert.deepEqual(section(p,-4),s);assert.deepEqual(section(p,4),s);}
});
test('déterminisme, saisons inertes (structure non végétale), diversité et options invalides',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);a.creer({graine:9,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.7})),h);}
    assert.equal(hs.size,graines.length);
  }
  const h=hash(a.creer());for(const o of [null,false,{},NaN,{graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
});
test('pas de partage de tableaux et réduction effective du LOD',()=>{
  const {creer}=charger(),a=creer({graine:152}),b=creer({graine:152}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({graine:152})),h);
  const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);assert.ok(compter(creer({niveau:1}))<compter(b));
});
