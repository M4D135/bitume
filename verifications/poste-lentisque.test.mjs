import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/lentisque.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/lentisque.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const seasons=['printemps','ete','automne','hiver'];
const seeds=[0,1,45,-17,0xffffffff,20261214,'garrigue',''];
function charger(){const stop=()=>{throw Error('API interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:stop});const temoin={intact:true};
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:stop,fetch:stop,Image:stop,XMLHttpRequest:stop,WebSocket:stop,require:stop},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['lentisque','temoin']);
  return {placement:ctx.BITUME.poste.lentisque.placement,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste.lentisque.creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};}
function verifier(pieces,n){let count=0,ymin=Infinity,ymax=-Infinity,lisse=false,radius=0;const noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-lentisque-/);assert.equal(p.groupe,'lentisque');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([17,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);count+=p.tri.length;
    const edges=new Map(),vertices=new Map();let volume=0;
    const id=v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);radius=Math.max(radius,Math.hypot(v[0],v[2]));}
      for(const norm of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...norm)-1)<1e-6);assert.ok(dot(f,norm)/area>1e-8);}
      lisse||=Math.hypot(...sub(na,nb))>1e-5;volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],key=Math.min(u,v)+','+Math.max(u,v),pair=edges.get(key)||[0,0];pair[0]++;pair[1]+=u<v?1:-1;edges.set(key,pair);}
    }
    for(const [key,pair] of edges){assert.deepEqual(pair,[2,0],p.nom+' arête '+key);}assert.ok(volume>0,p.nom+' volume extérieur');
  }
  assert.equal(count,n===0?3800:396);assert.ok(lisse);assert.ok(Math.abs(ymin)<1e-8);assert.ok(Math.abs(ymax-1.8)<1e-8);assert.ok(radius<=1.2);
  assert.ok([...noms].some(x=>x.endsWith('-bois')));assert.ok(pieces.some(x=>x.mat===27));return noms;
}
test('lentisque : contrat, registre et taille',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,0);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]&&placement.pas>0&&placement.souplesse>=0&&placement.souplesse<=1&&placement.rayon===1.2);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|WebSocket|XMLHttpRequest|require|import|export)\b|Math\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({saison:'automne'})));});
for(const niveau of [0,1])test('lentisque : géométrie, normales, volumes, cotes, saison et budget N'+niveau,()=>{const {creer}=charger();for(const graine of seeds)for(const saison of seasons){const noms=verifier(creer({graine,niveau,saison,vent:graine===1?-1:1}),niveau);
  const a=k=>noms.has('poste-lentisque-'+k);assert.equal(a('fleur'),saison==='printemps');assert.equal(a('jeune'),saison==='ete');assert.equal(a('rouge'),saison==='ete'||saison==='automne');assert.equal(a('noir'),saison==='automne'||saison==='hiver');}});
test('lentisque : graines, saisons, vent, isolement des appels',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'garrigue',niveau,saison:'automne',vent:.4});const attendu=hash(a.creer(opts));const p=a.creer(opts);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
  assert.equal(hash(a.creer(opts)),attendu);assert.equal(hash(b.creer(opts)),attendu);assert.equal(new Set(seeds.map(graine=>hash(a.creer({graine,niveau})))).size,seeds.length);assert.equal(new Set(seasons.map(saison=>hash(a.creer({...opts,saison})))).size,4);
  assert.notEqual(hash(a.creer({...opts,vent:0})),attendu);assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,graine:NaN,saison:'invalide',vent:Infinity})));assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,saison:'automne'})));}});
