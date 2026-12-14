import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/feu-pluie-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/feu-pluie-a.js'});
const interdit=()=>{throw new Error('Dépendance interdite');};
const math=Object.create(Math);
Object.defineProperty(math,'random',{value:interdit});
const temoin=Object.freeze({intact:true});
const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,performance:{now:interdit}}, {codeGeneration:{strings:false,wasm:false}});
script.runInContext(ctx,{timeout:1000});
const poste=ctx.BITUME.poste['feu-pluie-a'];
const creer=o=>{ctx.options=o;try{return vm.runInContext("BITUME.poste['feu-pluie-a'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}};
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,-17,0xffffffff,20261214,'pluie','',NaN];
const mats=new Set([7,7.25,7.375,16,17,1.125]);
function bornes(pieces){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
  return {min,max};
}
function verifier(piece){
  assert.match(piece.nom,/^poste-feu-pluie-a-.+$/);
  assert.equal(piece.groupe,'feu-pluie-a');
  assert.ok(mats.has(piece.mat));
  assert.equal(piece.couleur.length,3);
  assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(piece.tri.length>0);
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=Math.hypot(...n);
    assert.ok(l>1e-12,piece.nom+' : triangle dégénéré');
    for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-9);assert.ok(dot(v,n)>-1e-12,piece.nom+' : normale retournée');}
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const v=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,v.o));v.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume extérieur');
}
test('enveloppe autonome, registre conservé, placement rigide',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.equal(typeof poste.creer,'function');
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.14,souplesse:0,rayon:.069,raccord:0});
});
for(const niveau of [0,1])test('géométrie fermée et cotes niveau '+niveau,()=>{
  const pieces=creer({graine:46,niveau});
  assert.ok(pieces.length<=14);assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const n=pieces.reduce((s,p)=>s+p.tri.length,0);assert.ok(n<=[1500,250][niveau]);
  for(const p of pieces)verifier(p);
  const {min,max}=bornes(pieces);
  assert.ok(Math.abs(max[2]-min[2]-.11)<1e-10);assert.equal(min[1],0);
  assert.ok(max[1]>=.075&&max[1]<=.080);assert.ok(max[0]-min[0]<.07);
  assert.ok(Math.hypot(Math.max(-min[0],max[0]),.055)<=poste.placement.rayon+1e-3);
  const lens=pieces.find(p=>p.nom.endsWith('lentille-striee'));
  assert.ok(lens&&lens.mat===16&&lens.couleur[0]>.3&&lens.couleur[0]>lens.couleur[1]*10);
  assert.ok(pieces.some(p=>p.nom.endsWith('boitier'))&&pieces.some(p=>p.nom.endsWith('support')));
  const front=lens.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1]-.045)<1e-10&&p[0]<-.016);
  const profil=[...new Map(front.map(p=>[p[2],p[0]])).entries()].sort((a,b)=>a[0]-b[0]);
  let cretes=0;for(let i=1;i<profil.length-1;i++)if(profil[i][1]<profil[i-1][1]&&profil[i][1]<profil[i+1][1])cretes++;
  assert.ok(cretes>=(niveau===0?10:2),'stries réellement géométriques');
});
test('déterminisme, saisons et entrées dégradées : pièce non végétale',()=>{
  for(const niveau of [0,1]){
    const ref=hash(creer({niveau}));
    for(const saison of saisons)for(const graine of graines)assert.equal(hash(creer({niveau,saison,graine,vent:1})),ref);
  }
  assert.equal(hash(creer()),hash(creer({niveau:0,saison:'automne'})));
  assert.equal(hash(creer(null)),hash(creer({niveau:NaN})));
});
