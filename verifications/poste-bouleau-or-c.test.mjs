import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bouleau-or-c';
const source=readFileSync(new URL('../src/poste/bouleau-or-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bouleau-or-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,454,-17,0xffffffff,'lisière',''];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste[nom];
  return {module,creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['bouleau-or-c'].creer(options)",ctx,{timeout:2500});}finally{delete ctx.options;}}};
}
function verifierVolumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);
    if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,sens]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' arête orientée');}
  const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const c=volumes.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of volumes.values())assert.ok(c.v>0,p.nom+' volume extérieur '+c.v);
}
function verifier(pieces,L,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set();let minY=Infinity,maxY=-Infinity,radius=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-bouleau-or-c-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!names.has(p.nom));names.add(p.nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);radius=Math.max(radius,Math.hypot(v[0],v[2]));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' aire');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }verifierVolumes(p);
  }
  assert.ok(lisses>0);assert.ok(names.has('poste-bouleau-or-c-tronc'));assert.ok(names.has('poste-bouleau-or-c-lenticelles-noires'));
  assert.ok(compter(pieces)<=[14000,3000,500][L]);assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=13&&maxY<13.2,`hauteur ${maxY}`);
  assert.ok(radius<=placement.rayon,`rayon ${radius}`);
  assert.equal(pieces.some(p=>p.nom.includes('-feuille-')),saison!=='hiver');
}
test('bouleau : registre autonome, placement et source limitée',()=>{
  const {module,creer}=charger();const p=module.placement;
  assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0);
  assert.ok(p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer({saison:'inconnue'})),hash(creer({saison:'automne'})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random/);
});
for(const L of [0,1,2])test('bouleau : normales, volumes, cotes, saisons, budgets LOD '+L,()=>{
  const {module,creer}=charger();for(const graine of graines)for(const saison of saisons){
    verifier(creer({graine,niveau:L,saison,vent:graine===1?1:graine===-17?-1:0}),L,saison,module.placement);
  }
});
test('bouleau : déterminisme, saisons, vent et simplification',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:454,niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);
    a.creer({graine:'autre',niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:455})),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);
    const hS=saisons.map(saison=>hash(a.creer({...o,saison})));assert.equal(new Set(hS).size,4);
    p[0].couleur[0]=0;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  const budgets=[0,1,2].map(niveau=>compter(a.creer({graine:454,niveau})));assert.ok(budgets[0]>budgets[1]&&budgets[1]>budgets[2]);
});
