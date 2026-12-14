import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='buisson-lisiere-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,458,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];return {poste,creer:o=>{c.options=o;return vm.runInContext('BITUME.poste["buisson-lisiere-c"].creer(options)',c,{timeout:2000});}};
}
function verifier(pieces,niveau,saison){
  let count=0,ymax=0,ymin=Infinity,rmax=0,feuilles=0,lisses=0;const noms=new Set();
  assert.ok(Array.isArray(pieces)&&pieces.length>=2&&pieces.length<=14);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);count+=p.tri.length;if(p.mat===27)feuilles+=p.tri.length;
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),ids=new Map();
    function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12);
      for(const v of [a,b,c]){ymax=Math.max(ymax,v[1]);ymin=Math.min(ymin,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));if(p.mat===27)assert.ok(v[1]>.22,'pied ouvert');}
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/area>1e-8);}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      const v=[a,b,c].map(id);for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const es=aretes.get(k);if(es.length)parents[root(i)]=root(es[0].i);es.push({i,sens});}
    }
    for(const e of aretes.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0].sens+e[1].sens,0,'orientation des arêtes');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});const q=volumes.get(r),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  }
  assert.ok(count<=(niveau===0?3500:500));assert.ok(lisses>0);assert.ok(ymin===0&&ymax>=1.45&&ymax<=1.72&&rmax<=1.15);
  if(saison!=='hiver')assert.equal(feuilles,niveau===0?2772:320);
  return {count,feuilles};
}
test('module autonome, placement et valeurs par défaut',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon===1.15&&p.raccord===0&&p.souplesse>=0&&p.souplesse<=1);
  const def=hash(creer());for(const o of [null,false,{}, {graine:NaN},{graine:Infinity},{saison:'inconnue'},{niveau:'1'}])assert.equal(hash(creer(o)),def);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et saisons LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau,saison);
});
test('déterminisme, diversité des graines, saisons et réduction LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:13,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hs.add(h);}assert.equal(hs.size,graines.length);
    const ss=saisons.map(saison=>a.creer({niveau,saison}));assert.equal(new Set(ss.map(hash)).size,4);assert.ok(ss[3].reduce((n,p)=>n+(p.mat===27?p.tri.length:0),0)<ss[2].reduce((n,p)=>n+(p.mat===27?p.tri.length:0),0));
    const x=a.creer({niveau}),y=a.creer({niveau}),h=hash(y);x[0].couleur[0]=42;x[0].tri[0][0][0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer({niveau})),h);
  }assert.ok(a.creer({niveau:1}).reduce((n,p)=>n+p.tri.length,0)<a.creer({niveau:0}).reduce((n,p)=>n+p.tri.length,0));
});
