import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/rhododendron.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rhododendron.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,50,-17,0xffffffff,20261214,'alpes',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['rhododendron','temoin']);
  return ctx.BITUME.poste.rhododendron;}
function verifier(pieces,niveau,saison,placement){let tris=0,lisses=0,rayon=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-rhododendron-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'rhododendron');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);tris+=p.tri.length;const edges=new Map();let volume=0;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const v of [a,b,c]){for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0);}
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(v=>JSON.stringify(v));for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],key=u<v?u+'|'+v:v+'|'+u,prior=edges.get(key)||[0,0];prior[0]++;prior[1]+=u<v?1:-1;edges.set(key,prior);}
    }
    assert.ok(volume>0);for(const [count,sens] of edges.values()){assert.equal(count,2);assert.equal(sens,0);}
  }
  assert.ok(tris<=(niveau===0?3800:400),`budget ${tris}`);assert.ok(lisses>0);
  for(const i of [0,2]){assert.ok(Math.abs(max[i]-min[i]-2.5)<1e-8);assert.ok(Math.abs(max[i]+min[i])<1e-8);}
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-1)<1e-8);assert.ok(rayon<=placement.rayon,`rayon ${rayon}`);
  assert.equal(pieces.some(p=>p.nom.includes('corolle')),saison==='printemps'||saison==='ete');
  assert.equal(pieces.some(p=>p.nom.includes('capsules')),saison==='automne');assert.ok(pieces.some(p=>p.nom.includes('feuille')));return tris;}

test('module autonome, taille et placement',()=>{const p=charger(),o=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(o.recul[0]>=0&&o.recul[1]>=o.recul[0]);assert.ok(o.pas>=2.5&&o.souplesse>=0&&o.souplesse<=1);assert.equal(o.raccord,0);assert.equal(hash(p.creer()),hash(p.creer({saison:'automne'})));assert.equal(hash(p.creer({graine:NaN,saison:'invalide',vent:Infinity})),hash(p.creer()));});
for(const niveau of [0,1])test('normales, volumes, cotes, saisons, budget LOD '+niveau,()=>{const p=charger();for(const saison of saisons)for(const graine of graines)verifier(p.creer({niveau,saison,graine,vent:graine===50?1:-1}),niveau,saison,p.placement);});
test('déterminisme inter-VM, variations, absence de mutation',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:'alpes',niveau,saison:'ete'}),ref=hash(a.creer(opts));const variantes=graines.map(graine=>hash(a.creer({graine,niveau,saison:'ete'})));assert.equal(new Set(variantes).size,graines.length);assert.equal(hash(a.creer(opts)),ref);assert.equal(hash(b.creer(opts)),ref);const mut=a.creer(opts);mut[0].couleur[0]=99;mut[0].tri[0][0][0]=99;assert.equal(hash(a.creer(opts)),ref);assert.equal(new Set(saisons.map(saison=>hash(a.creer({...opts,saison})))).size,4);}});
