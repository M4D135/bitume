import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/elevation-profile.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
const get=(p,n)=>p.find(v=>v.nom==='poste-elevation-profile-'+n);
function load(){const math=Object.create(Math);math.random=()=>{throw Error('aléa interdit');};
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:undefined,fetch:undefined,document:undefined,Image:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['elevation-profile','temoin']);
  return c.BITUME.poste['elevation-profile'];
}
function bounds(p){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const v of p)for(const t of v.tri)for(const a of t.slice(0,3))for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a[i]);hi[i]=Math.max(hi[i],a[i]);}return [lo,hi];}
function check(p,niveau){assert.ok(p.length>0&&p.length<=14);assert.equal(new Set(p.map(v=>v.nom)).size,p.length);
  assert.equal(count(p),niveau===1?244:1876);assert.ok(count(p)<=(niveau===1?250:2000));
  let smooth=false;
  for(const v of p){assert.match(v.nom,/^poste-elevation-profile-/);assert.equal(v.groupe,'elevation-profile');assert.ok([7,7.375,16,17].includes(v.mat));assert.equal(v.couleur.length,3);assert.ok(v.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map();let volume=0;
    for(const t of v.tri){assert.equal(t.length,6);for(const a of t){assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...f);assert.ok(area>1e-13);
      for(const a of t.slice(3)){near(Math.hypot(...a),1);assert.ok(dot(f,a)/area>0);}if(dot(t[3],t[4])<.99999)smooth=true;
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      for(let i=0;i<3;i++){const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),key=a<b?a+'|'+b:b+'|'+a,dir=a<b?1:-1;const e=edges.get(key)||[0,0];e[0]++;e[1]+=dir;edges.set(key,e);}
    }for(const e of edges.values())assert.deepEqual(e,[2,0],v.nom+' : arête fermée orientée');assert.ok(volume>0,v.nom+' : volume extérieur');
  }assert.ok(smooth);const [lo,hi]=bounds(p);near(lo[0],0);near(lo[1],0);near(hi[1],.05);near(lo[2],-.075);near(hi[2],.075);assert.ok(hi[0]<=.005);
}
test('enveloppe, placement et autonomie',()=>{const p=load();assert.ok(Buffer.byteLength(source)<=14000);const q=p.placement;assert.equal(q.recul.length,2);assert.ok(q.recul.every(Number.isFinite));assert.ok(q.pas>0&&q.rayon>=.075);assert.equal(q.souplesse,0);assert.equal(q.raccord,0);const code=source.replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\.random|Date|document|window|fetch|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie, normales, cotes, budget LOD '+niveau,()=>{const p=load();for(const options of [{},{graine:'relief'},{position:0},{position:1},{altitudes:[0,100,0,200,0],position:.75},{altitudes:[5,5]},{altitudes:[-1e308,1e308,-1e308]},{altitudes:[0,NaN],position:Infinity},{altitudes:new Float32Array([0,5,-2,7])}])check(p.creer({...options,niveau}),niveau);});
test('déterminisme, valeurs invalides, saisons et isolation',()=>{const a=load(),b=load();for(const niveau of [0,1]){const opts=Object.freeze({graine:'ferro',niveau,position:.37});const attendu=hash(a.creer(opts));assert.equal(attendu,hash(b.creer(opts)));assert.notEqual(attendu,hash(a.creer({...opts,graine:'autre'})));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(attendu,hash(a.creer({...opts,saison,vent:1})));const x=a.creer(opts);x[0].tri[0][0][0]=42;assert.equal(attendu,hash(a.creer(opts)));assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,graine:NaN,position:NaN,altitudes:[1,Infinity]})));}assert.equal(hash(a.creer()),hash(a.creer(null)));});
test('curseur mobile, borné, repère sur la courbe et seules pièces mobiles changent',()=>{const p=load();for(const niveau of [0,1]){const o={niveau,altitudes:[0,100,0,200,0]};let ref;for(const position of [-1,0,.25,.5,.75,1,2]){const mesh=p.creer({...o,position}),q=Math.max(0,Math.min(1,position));const z=-.067+.134*q;const [lo,hi]=bounds([get(mesh,'curseur')]);near((lo[2]+hi[2])/2,z);const [a,b]=bounds([get(mesh,'repere')]);near((a[2]+b[2])/2,z);near((a[1]+b[1])/2,.01+.031*(q===.25?.5:q===.75?1:0));const fixed=hash(mesh.filter(v=>!v.nom.endsWith('-curseur')&&!v.nom.endsWith('-repere')));if(ref)assert.equal(fixed,ref);ref=fixed;}}});
test('un pic étroit est conservé dans les deux LOD',()=>{const p=load();const altitudes=Array.from({length:101},(_,i)=>i===37?100:0);for(const niveau of [0,1]){const mesh=p.creer({niveau,altitudes,position:.37});const [a,b]=bounds([get(mesh,'repere')]);near((a[1]+b[1])/2,.041);assert.ok(bounds([get(mesh,'courbe')])[1][1]>.041);}});
