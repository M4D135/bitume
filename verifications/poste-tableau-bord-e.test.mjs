import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tableau-bord-e';
const source=readFileSync(new URL('../src/poste/tableau-bord-e.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cockpit','',NaN,Infinity,null];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);math.random=interdit;
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];}
function ferme(p){const edges=new Map();let volume=0;
  for(const [a,b,c] of p.tri){volume+=dot(a,cross(b,c))/6;const pts=[a,b,c].map(v=>v.map(x=>Math.round(x*1e9)).join(','));
    for(let i=0;i<3;i++){const u=pts[i],v=pts[(i+1)%3],k=[u,v].sort().join(';'),e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);}}
  assert.ok(volume>0,p.nom+' : volume orienté');for(const [k,e] of edges){assert.deepEqual(e,[2,0],p.nom+' : arête '+k);}}
function traverse(p,z,y){let hits=0;for(const [a,b,c] of p.tri){const u=b[2]-a[2],v=c[2]-a[2],s=b[1]-a[1],t=c[1]-a[1],d=u*t-v*s;if(Math.abs(d)<1e-14)continue;
  const i=((z-a[2])*t-(y-a[1])*v)/d,j=(u*(y-a[1])-s*(z-a[2]))/d;if(i>1e-8&&j>1e-8&&i+j<1-1e-8)hits++;}return hits;}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=4);const noms=new Set();let nb=0,lisse=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([7,7.375,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12);for(const n of t.slice(3))assert.ok(dot(f,n)/a>0);if(dot(t[3],t[4])<.99999)lisse++;}
    if(!/fentes|microcraquelures/.test(p.nom))ferme(p);
  }
  assert.ok(lisse>0);assert.ok(nb<=(niveau===1?350:2250),String(nb));assert.ok(Math.abs(max[2]-min[2]-.55)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.19&&max[1]<.21);assert.ok(max[0]-min[0]<.10);
  const body=pieces.find(p=>p.nom.endsWith('coque-craquelee'));for(const [z,r] of [[-.108,.0275],[0,.055],[.108,.0275]]){
    // Les rayons traversent les évidements ; aucune fausse pastille noire.
    for(const [a,b] of [[.001,.002],[r*.67,.001],[-r*.67,.002],[.002,r*.67]])assert.equal(traverse(body,z+a,.105+b),0);
    assert.equal(traverse(body,z+.002,.105+r+.005),2);}
  assert.equal(pieces.find(p=>p.nom.endsWith('huit-vis-brunies')).tri.length,niveau===1?64:352);
  assert.equal(pieces.find(p=>p.nom.endsWith('deux-bascules')).tri.length,niveau===1?24:120);
  return nb;}
test('registre autonome, taille et placement',()=>{assert.ok(Buffer.byteLength(source)<=14000);const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.275);});
for(const niveau of [0,1])test('géométrie fermée, cotes, normales, trous et demi-budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons invariantes, options immuables',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:92,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}});
test('usure variable et données non partagées',()=>{const p=charger();assert.notEqual(hash(p.creer({graine:0})),hash(p.creer({graine:1})));assert.equal(hash(p.creer()),hash(p.creer({graine:NaN})));const a=p.creer(),b=p.creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
