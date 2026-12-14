import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tribune-bois-c';
const source=readFileSync(new URL('../src/poste/tribune-bois-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tribune-bois-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'tribune','bois grisé',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['temoin',nom]);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;
    try{return vm.runInContext("BITUME.poste['tribune-bois-c'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,`${piece.nom}: arête ${k} fermée`);assert.equal(e[0][1]+e[1][1],0,`${piece.nom}: orientation cohérente`);}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>0,`${piece.nom}: volume extérieur positif`);
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set(),mats=new Set();let n=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-tribune-bois-c-.+$/);assert.equal(p.groupe,nom);
    assert.ok(!names.has(p.nom));names.add(p.nom);assert.ok([26,23,1.125,29.125].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(j<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-7);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const q of [na,nb,nc])assert.ok(dot(f,q)/aire>1e-8,`${p.nom}: normale extérieure`);
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-6||Math.abs(v-nc[i])>1e-6))lisses++;
    }volumes(p);
  }
  assert.ok(mats.has(26)&&mats.has(29.125));assert.ok(lisses>0);assert.ok(n<=(niveau===1?900:6000),`budget ${n}`);
  assert.ok(Math.abs(max[0]-min[0]-8)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=3.20&&max[1]<3.32);
  assert.ok(Math.abs(max[2]-min[2]-3.34)<1e-8);assert.ok(names.has('poste-'+nom+'-toile')&&names.has('poste-'+nom+'-garde'));
  // Les huit assises (quatre hauteurs, chacune en deux blocs) restent aux deux LOD.
  for(let i=0;i<4;i++)for(const signe of [-1,1]){
    const y=.20+.30*i+.356,z=-1.47+.66*i;
    const points=pieces.filter(p=>p.nom.includes('-bois')).flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
    assert.ok(points.some(v=>Math.abs(v[1]-y)<1e-8&&v[0]*signe>3&&v[2]>z+.33&&v[2]<z+.63),`assise ${i}/${signe}`);
  }
  return n;
}

test('enregistrement autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=8&&p.rayon>=4&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test(`niveau ${niveau} : volumes, normales, cotes, assises, budget`,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : ouvrage non végétal invariant ; déterminisme et graines',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({graine,niveau,saison})),h);
    }assert.equal(empreintes.size,graines.length);
  }});
test('options invalides, indépendance des tableaux et baisse réelle du coût',()=>{
  const {creer}=charger();const h=hash(creer());for(const o of [null,false,0,'bois',{}, {graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),avant=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),avant);assert.equal(hash(creer({niveau})),avant);}
  const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);assert.ok(compter(creer({niveau:1}))<compter(creer({niveau:0}))/5);
});
