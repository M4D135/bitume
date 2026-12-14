import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/exit-flap.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/exit-flap.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,require:interdit,
    document:undefined,performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  return ctx.BITUME.poste['exit-flap'];
}
// Vérifie chaque composante fermée par arêtes et son volume signé.
function volumes(piece){
  const edges=new Map(),parent=piece.tri.map((_,i)=>i),ids=new Map();
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let k=0;k<3;k++){
    const u=a[k],v=a[(k+1)%3],key=[Math.min(u,v),Math.max(u,v)].join(',');
    const e=edges.get(key)||[];if(e.length)parent[root(i)]=root(e[0][0]);
    e.push([i,u<v?1:-1]);edges.set(key,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const vs=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!vs.has(r))vs.set(r,{o:t[0],v:0});
    const s=vs.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,s.o));s.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>1e-13,piece.nom+' volume positif');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-exit-flap-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'exit-flap');assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
      else near(Math.hypot(...t[i]),1,1e-9);
    }
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-11);
    for(let i=3;i<6;i++)assert.ok(dot(f,t[i])>0,p.nom+' normale extérieure');
    if(dot(t[3],t[4])<.99999)lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-lamelles')){assert.equal(n,5);assert.equal(p.mat,7.125);}
  }
  assert.equal(total,niveau===1?108:876);assert.ok(total<=(niveau===1?120:900));
  if(niveau===0)assert.ok(lisses>0);
  near(min[0],-.09);near(max[0],.09);near(min[2],-.125);near(max[2],.125);near(min[1],0);
  assert.ok(max[1]>=.016&&max[1]<.04);
}
const graines=[0,1,-17,20261214,0xffffffff,'carbone','',NaN];
const saisons=['printemps','ete','automne','hiver'];
const lame=p=>p.find(x=>x.nom.endsWith('-lamelles'));
const hauteur=p=>Math.max(...lame(p).tri.flatMap(t=>t.slice(0,3).map(v=>v[1])));

test('enveloppe, placement et taille',()=>{const p=charger(),r=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof p.creer,'function');
  assert.ok(r.recul.length===2&&r.recul.every(Number.isFinite)&&r.recul[0]<=r.recul[1]);
  assert.ok(r.pas>0&&r.rayon>=Math.hypot(.09,.125));assert.equal(r.souplesse,0);assert.equal(r.raccord,0);
});
test('triangles, cotes, normales et volumes sur les deux LOD',()=>{const p=charger();
  for(const niveau of [0,1])for(const graine of graines)for(const pression of [0,360,1200])
    verifier(p.creer({niveau,graine,pression}),niveau);
});
test('pression interne, seuil, saturation et réglage direct',()=>{const p=charger();
  for(const niveau of [0,1]){const m=pression=>p.creer({niveau,pression});
    assert.equal(hash(m(-100)),hash(m(80)));assert.equal(hash(m(1200)),hash(m(100000)));
    assert.equal(hash(m(80)),hash(p.creer({niveau,angle:-5})));
    assert.equal(hash(m(1200)),hash(p.creer({niveau,angle:90})));
    const h=[0,200,460,800,1200].map(x=>hauteur(m(x)));assert.ok(h.every((v,i)=>!i||v>h[i-1]));
    assert.ok(h[4]-h[0]>.018);assert.equal(hash(m(80).find(x=>x.nom.endsWith('-cadre'))),hash(m(1200).find(x=>x.nom.endsWith('-cadre'))));
    assert.equal(hash(p.creer({niveau,pression:0,angle:25})),hash(p.creer({niveau,pression:1200,angle:25})));
  }
});
test('déterminisme, saisons inertes, entrées invalides',()=>{const p=charger(),q=charger();
  for(const niveau of [0,1])for(const graine of graines){const o={niveau,graine},h=hash(p.creer(o));
    assert.equal(h,hash(q.creer(o)));assert.equal(h,hash(p.creer({...o,pression:NaN,angle:Infinity})));
    for(const saison of saisons)assert.equal(h,hash(p.creer({...o,saison,vent:1})));}
  assert.equal(hash(p.creer()),hash(p.creer(null)));assert.notEqual(hash(p.creer({graine:1})),hash(p.creer({graine:256})));
  verifier(p.creer({niveau:1,pression:-Infinity}),1);
});
