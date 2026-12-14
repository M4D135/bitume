import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='disque-etrier-a', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(), pts=new Map(), parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=p.map(v=>Math.round(v*1e10)).join(',');if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const a=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);assert.notEqual(u,v);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);}
  }
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const v=new Map();for(const [i,t] of piece.tri.entries()){const r=root(i);v.set(r,(v.get(r)||0)+dot(t[0],cross(t[1],t[2]))/6);}
  for(const s of v.values())assert.ok(s>0,piece.nom+' volume '+s);
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,minY=Infinity,maxY=-Infinity;
  const names=new Set();for(const p of pieces){assert.match(p.nom,/^poste-disque-etrier-a-.+$/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const [i,t] of p.tri.entries()){
      const msg=p.nom+' triangle '+i;assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),msg);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,msg+' aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,msg+' normale');assert.ok(dot(f,n)/a>1e-8,msg+' sens');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);assert.ok(Math.abs(v[0])<.20&&Math.abs(v[2])<.08,msg+' encombrement');}
    }
    const composants=volumes(p);if(p.nom.endsWith('quatre-pistons'))assert.equal(composants,4);
  }
  assert.ok(total<=(niveau===1?700:4500));assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY<.34);
  const d=pieces.find(p=>p.nom.endsWith('pistes-percees'));const v=d.tri.flatMap(t=>t.slice(0,3));
  assert.ok(Math.abs(Math.max(...v.map(p=>Math.hypot(p[0],p[1]-.14)))-.14)<1e-10);
  assert.ok(Math.abs(Math.max(...v.map(p=>p[2]))-.013)<1e-10);assert.ok(Math.abs(Math.min(...v.map(p=>p[2]))+.013)<1e-10);
  assert.ok(pieces.some(p=>p.nom.endsWith('ailettes')));assert.ok(pieces.some(p=>p.nom.endsWith('durite')));
  return total;
}
test('registre autonome, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.equal(p.placement.recul.length,2);assert.equal(p.placement.rayon,.20);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, budget LOD '+niveau,()=>verifier(charger().creer({niveau}),niveau));
test('déterminisme, saisons neutres, options hors domaine et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){
  const ref=empreinte(a.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,46,-17,'frein',NaN,Infinity]){const opts=Object.freeze({niveau,saison,graine,vent:1});assert.equal(empreinte(b.creer(opts)),ref);}
  const p=a.creer({niveau});p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer({niveau})),ref);
}for(const o of [undefined,null,0,false,{}, {niveau:'1'}, {niveau:NaN}])assert.equal(empreinte(a.creer(o)),empreinte(a.creer({niveau:0})));});
