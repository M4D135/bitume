import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/sequoia.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/sequoia.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,90,20261214,-17,0xffffffff,'pacifique',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['sequoia','temoin']);
  return c.BITUME.poste.sequoia;
}
function verifier(pieces,L,placement){let count=0,ymin=Infinity,ymax=-Infinity,rmax=0,baseMin=Infinity,baseMax=-Infinity,lisses=0;
  const noms=new Set();assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-sequoia-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'sequoia');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const aretes=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
    assert.ok(p.tri.length);count+=p.tri.length;
    p.tri.forEach((tri,i)=>{assert.equal(tri.length,6);for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=tri,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/area>0);}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));
        if(p.nom.endsWith('tronc')&&v[1]===0){baseMin=Math.min(baseMin,v[0]);baseMax=Math.max(baseMax,v[0]);}}
      const ids=[a,b,c].map(id);for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);}
    });
    for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
    p.tri.forEach(([a,b,c],i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:a,v:0});const q=volumes.get(k);q.v+=dot(sub(a,q.o),cross(sub(b,q.o),sub(c,q.o)))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,'volume extérieur '+p.nom);
  }
  assert.ok(lisses>0);assert.ok(noms.has('poste-sequoia-tronc'));assert.ok(pieces.some(p=>p.mat===27));
  assert.ok(count<=[14000,3000,500][L]);assert.ok(Math.abs(ymin)<1e-8);assert.ok(Math.abs(ymax-45)<.02,`hauteur ${ymax}`);
  assert.ok(Math.abs(baseMax-baseMin-4)<1e-8);assert.ok(rmax<=placement.rayon,`rayon ${rmax}`);return count;
}
test('séquoia : autonomie, registre et placement',()=>{const p=charger(),q=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(q.recul[0]>=q.rayon&&q.recul[1]>=q.recul[0]);assert.ok(q.pas>0&&q.souplesse>=0&&q.souplesse<=1&&q.raccord===0);
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer()),hash(p.creer({graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity})));});
for(const L of [0,1,2])test('séquoia : géométrie, cotes, normales, volumes, budget L'+L,()=>{const p=charger();for(let i=0;i<graines.length;i++)verifier(p.creer({graine:graines[i],niveau:L,saison:saisons[i%4],vent:i%2?1:-1}),L,p.placement);});
test('séquoia : saisons persistantes, cônes, vent et déterminisme',()=>{const p=charger(),q=charger();for(const niveau of [0,1,2]){
  const o=Object.freeze({graine:90,niveau,saison:'automne',vent:.5}),ref=hash(p.creer(o));
  assert.equal(new Set(saisons.map(saison=>hash(p.creer({...o,saison}).filter(x=>x.mat===27).map(x=>x.couleur)))).size,4);
  assert.notEqual(hash(p.creer({...o,vent:-.5})),ref);assert.notEqual(hash(p.creer({...o,graine:91})),ref);
  assert.equal(hash(p.creer(o)),ref);assert.equal(hash(q.creer(o)),ref);const a=p.creer(o);a[0].couleur[0]=0;a[0].tri[0][0][0]=999;assert.equal(hash(p.creer(o)),ref);}
  assert.ok(p.creer({saison:'automne'}).some(x=>x.nom.endsWith('cones')));assert.ok(!p.creer({saison:'ete'}).some(x=>x.nom.endsWith('cones')));});
