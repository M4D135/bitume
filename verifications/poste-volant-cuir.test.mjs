import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/volant-cuir.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/volant-cuir.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,237,20261214,-17,0xffffffff,'cuir',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,document:undefined,setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin','volant-cuir']);
  return {poste:ctx.BITUME.poste['volant-cuir'],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['volant-cuir'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// Vérification des arêtes orientées, composantes fermées et volumes positifs.
function topologie(piece){
  const vs=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const vid=p=>{const k=JSON.stringify(p);if(!vs.has(k))vs.set(k,vs.size);return vs.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const ids=t.slice(0,3).map(vid);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const arr=edges.get(key);if(arr.length)parents[root(i)]=root(arr[0].i);arr.push({i,s:a<b?1:-1});
    }
  }
  for(const arr of edges.values()){assert.equal(arr.length,2,piece.nom+' arête fermée');assert.equal(arr[0].s+arr[1].s,0,piece.nom+' orientation');}
  const vols=new Map();for(const [i,t] of piece.tri.entries()){
    const r=root(i);if(!vols.has(r))vols.set(r,{o:t[0],v:0});
    const v=vols.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,v.o));v.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of vols.values())assert.ok(v>0,piece.nom+' volume extérieur');
  return {composantes:vols.size,euler:vs.size-edges.size+piece.tri.length};
}
function verifier(pieces,niveau){
  const budget=niveau===0?4500:500;assert.ok(pieces.length<=14&&pieces.length>=4);
  const noms=new Set(),mats=new Set();let count=0,smooth=0;
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-volant-cuir-/);assert.equal(p.groupe,'volant-cuir');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([28,1.125,1.25,7.375,29.125].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    count+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(let i=0;i<6;i++){
        const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' aire');
      for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale sortante');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }
    const topo=topologie(p);
    if(p.nom.endsWith('jante-cuir')){assert.equal(topo.composantes,1);assert.equal(topo.euler,0);}
    if(p.nom.endsWith('rayons-ajoures')){assert.equal(topo.composantes,6);assert.equal(topo.euler,0,'six trous traversants');}
    if(p.nom.endsWith('boulons-hexagonaux'))assert.equal(topo.composantes,6);
  }
  assert.ok(count<=budget);assert.equal(count,niveau===0?4456:500);assert.ok(smooth>0);
  for(const m of [28,1.125,1.25])assert.ok(mats.has(m));
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.34)<1e-9);
  assert.ok(Math.abs(max[2]-min[2]-.34)<1e-9);assert.ok(min[0]>=-.045&&max[0]<=.05);
  const jante=pieces.find(p=>p.nom.endsWith('jante-cuir'));
  const pts=jante.tri.flatMap(t=>t.slice(0,3));
  const proche=(p,a)=>Math.abs(Math.atan2(p[2],p[1]-.17)-a)<.08;
  const rayon=p=>Math.hypot(p[1]-.17,p[2]);
  const haut=Math.min(...pts.filter(p=>proche(p,0)).map(rayon));
  const cote=Math.min(...pts.filter(p=>proche(p,Math.PI/2)).map(rayon));
  assert.ok(haut-cote>.012,'prises latérales épaissies vers l’intérieur');
}
test('volant cuir : module isolé, limites et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=.17&&p.souplesse===0&&p.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('volant cuir : géométrie, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('volant cuir : saisons et vent sans effet, déterminisme et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    for(const graine of graines){const o=Object.freeze({niveau,graine}),ref=hash(a.creer(o));
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
      a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    }
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
  }
  const ref=hash(a.creer());for(const o of [null,false,{},NaN,'1',{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(a.creer(o)),ref);
});
test('volant cuir : créations sans état mutable partagé',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),ref=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer({niveau})),ref);}
});
