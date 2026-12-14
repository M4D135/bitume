import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='moteur-v6-e';
const source=readFileSync(new URL('../src/poste/moteur-v6-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/moteur-v6-e.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'v6','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw Error('Interdit : '+n);};
  const MathLocal=Object.create(Math);Object.defineProperty(MathLocal,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(MathLocal),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['moteur-v6-e'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),arr=edges.get(k)||[];
    if(arr.length)parent[root(i)]=root(arr[0][0]);arr.push([i,u<v?1:-1]);edges.set(k,arr);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' : arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const groups=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,{p:t[0],v:0});const g=groups.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,g.p));g.v+=dot(a,cross(b,c))/6;});
  for(const g of groups.values())assert.ok(g.v>0,piece.nom+' : volume sortant');
  return groups.size;
}
function verifier(pieces,niveau,placement){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let n=0,smooth=0,rayon=0;
  assert.ok(pieces.length<=14&&pieces.length>=7);
  for(const p of pieces){assert.match(p.nom,/^poste-moteur-v6-e-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7,7.25,7.375].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);n++;for(const a of t){assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));}
      for(const a of t.slice(0,3)){for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);}rayon=Math.max(rayon,Math.hypot(a[0],a[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12,p.nom+' : aire');
      for(const a of t.slice(3)){assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);assert.ok(dot(f,a)/Math.hypot(...f)>1e-8,p.nom+' : normale sortante');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }
    const comps=volumes(p);if(p.nom.endsWith('-admission'))assert.equal(comps,6,'six trompettes creuses');
    if(p.nom.endsWith('-turbos'))assert.equal(comps,niveau===0?4:2,'deux corps de turbo et sorties détaillées');
  }
  for(const suffix of ['carter','culasses','caches','admission','turbos','chaud','durites','faisceau'])assert.ok(names.has('poste-'+nom+'-'+suffix));
  assert.ok(n<=(niveau===0?4500:700));assert.ok(smooth>0);assert.ok(Math.abs(max[0]-min[0]-.75)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.40&&max[1]<.50);assert.ok(max[2]-min[2]>.55&&max[2]-min[2]<.8);assert.ok(rayon<=placement.rayon+1e-8);
  return n;
}
test('enveloppe autonome, placement et taille',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.pas>0&&placement.rayon>0);assert.equal(hash(creer()),hash(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et demi-budget LOD '+niveau,()=>{const {creer,placement}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,placement);});
test('saisons et vent sans effet mécanique, déterminisme entre VM',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:1})),ref);}});
test('graines, LOD et absence de mémoire partagée',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({graine:46,niveau}),b=creer({graine:46,niveau}),h=hash(b);assert.notEqual(hash(creer({graine:17,niveau})),h);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({graine:46,niveau})),h);}const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);assert.ok(compter(creer({niveau:1}))<compter(creer({niveau:0})));});
