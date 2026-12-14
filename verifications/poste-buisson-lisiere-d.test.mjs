import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='buisson-lisiere-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
const feuilles=p=>count(p.filter(x=>x.mat===27));
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,fetch:interdit,document:undefined,window:undefined,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(o){ctx.options=o;return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}};
}
function verifier(p,niveau){
  assert.ok(p.length>2&&p.length<=14);assert.ok(count(p)<=(niveau?500:3500));
  const noms=new Set();let haut=0,sol=Infinity,rad=0,bas=Infinity,lisses=0;
  for(const x of p){
    assert.match(x.nom,/^poste-buisson-lisiere-d-/);assert.equal(x.groupe,nom);assert.ok(!noms.has(x.nom));noms.add(x.nom);
    assert.ok([26,27].includes(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(x.tri.length);
    const edges=new Map();let vol=0;
    for(const t of x.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      vol+=dot(a,cross(b,c));
      for(const v of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(f,v)>0);}
      if(Math.hypot(...sub(na,nb))>.001)lisses++;
      for(const v of [a,b,c]){haut=Math.max(haut,v[1]);sol=Math.min(sol,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));if(x.mat===27)bas=Math.min(bas,v[1]);}
      const ids=[a,b,c].map(v=>JSON.stringify(v));for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,old=edges.get(k)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(k,old);}
    }
    for(const [n,sens] of edges.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
    assert.ok(vol>0,'volume orienté vers extérieur');
  }
  assert.ok(Math.abs(sol)<1e-8);assert.ok(Math.abs(haut-1.6)<1e-8);assert.ok(rad<=1.55);assert.ok(bas>.22,'pied ouvert');assert.ok(lisses>0);
}
const graines=[0,1,551,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
test('enveloppe autonome, placement et taille',()=>{const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=1.3);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);assert.ok(poste.placement.souplesse>=0&&poste.placement.souplesse<=1);assert.ok(Buffer.byteLength(source)<=14000);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau);});
test('saisons : teintes, chute hivernale, fleurs et fruits',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:551,saison,niveau}));assert.equal(new Set(p.map(hash)).size,4);assert.ok(feuilles(p[3])<feuilles(p[2])*.5);assert.ok(p[0].some(x=>x.nom.endsWith('chatons')));assert.ok(p[1].some(x=>x.nom.endsWith('fruits')));assert.ok(p[2].some(x=>x.nom.endsWith('fruits')));assert.equal(hash(p[2]),hash(creer({graine:551,niveau})));}});
test('déterminisme, vent, entrées limites, LOD et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.4}),h=hash(a.creer(o));a.creer({graine:3});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);}const h=hash(a.creer({niveau}));for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({niveau,graine,saison:'x',vent:NaN})),h);assert.equal(new Set(graines.map(graine=>hash(a.creer({niveau,graine})))).size,graines.length);const p=a.creer({niveau}),q=a.creer({niveau});p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);}assert.ok(count(a.creer({niveau:1}))<count(a.creer({niveau:0})));});
