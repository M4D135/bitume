import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/sorbier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/sorbier.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,46,20261214,-17,0xffffffff,'sorbier',''];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste.sorbier,creer(options){ctx.o=options;try{return vm.runInContext('BITUME.poste.sorbier.creer(o)',ctx,{timeout:3000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const edges=new Map(), ids=new Map(), parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3], k=Math.min(u,v)+':'+Math.max(u,v), old=edges.get(k)||[];
    if(old.length)parents[root(i)]=root(old[0].i);old.push({i,s:u<v?1:-1});edges.set(k,old);
  }});
  for(const a of edges.values()){assert.equal(a.length,2,piece.nom+' arête fermée');assert.equal(a[0].s+a[1].s,0,piece.nom+' arête orientée');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const x=vs.get(k),a=t.slice(0,3).map(p=>sub(p,x.o));x.v+=dot(a[0],cross(a[1],a[2]))/6;});
  for(const x of vs.values())assert.ok(x.v>0,piece.nom+' volume positif');
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>0&&pieces.length<=14);let triangles=0,h=-Infinity,sol=Infinity,rayon=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-sorbier-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'sorbier');assert.ok([7,17,26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){h=Math.max(h,v[1]);sol=Math.min(sol,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/aire>0,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(triangles<=(niveau===1?550:5000),`budget ${triangles}`);
  assert.ok(Math.abs(sol)<1e-8,`sol ${sol}`);assert.ok(h>=3.9&&h<=4.16,`hauteur ${h}`);assert.ok(rayon<=placement.rayon,`rayon ${rayon}`);
  assert.ok(noms.has('poste-sorbier-tronc'));
  assert.equal([...noms].some(n=>n.includes('-feuille')),saison!=='hiver');
  assert.equal([...noms].some(n=>n.includes('-fleur')),saison==='printemps');
  assert.equal([...noms].some(n=>n.includes('-fruit')),saison==='ete'||saison==='automne');
  return triangles;
}
test('registre autonome, taille et placement',()=>{
  const {ctx,poste}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['sorbier','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, saisons et budget niveau '+niveau,()=>{
  const {creer,poste}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [0,1,-1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,poste.placement);
});
test('déterminisme, diversité, défauts et simplification',()=>{
  const a=charger(),b=charger();assert.equal(hash(a.creer()),hash(a.creer({graine:46,niveau:0,saison:'automne',vent:0})));
  for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4}), attendu=hash(a.creer(o));a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);hs.add(attendu);}
    assert.equal(hs.size,graines.length);const o={graine:46,niveau};assert.notEqual(hash(a.creer(o)),hash(a.creer({...o,vent:1})));assert.notEqual(hash(a.creer({...o,saison:'ete'})),hash(a.creer(o)));
  }
  for(const saison of saisons){const n=niveau=>a.creer({niveau,saison}).reduce((x,p)=>x+p.tri.length,0);assert.ok(n(1)<n(0));}
  assert.equal(hash(a.creer({graine:NaN,vent:Infinity,niveau:'1',saison:'x'})),hash(a.creer()));
  const o={graine:46},p=a.creer(o),q=a.creer(o),h=hash(q);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
});
