import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/olivier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/olivier.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
function charger(){const math=Object.create(Math);const interdit=()=>{throw Error('appel interdit');};
  Object.defineProperty(math,'random',{value:interdit});const temoin={intact:true};
  const ctx=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,BITUME:{poste:{temoin}}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['olivier','temoin']);
  return ctx.BITUME.poste.olivier;
}
function verifier(pieces,niveau,rayon){const noms=new Set();let nb=0,min=Infinity,max=-Infinity,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>0);
  for(const p of pieces){assert.match(p.nom,/^poste-olivier-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'olivier');assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle degenere');
      for(let i=0;i<3;i++){const v=t[i],n=t[i+3];min=Math.min(min,v[1]);max=Math.max(max,v[1]);assert.ok(Math.hypot(v[0],v[2])<=rayon);assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,'normale opposee');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.ok(noms.has('poste-olivier-tronc-creux'));assert.ok(noms.has('poste-olivier-argent'));assert.ok(lisses>0);
  assert.ok(nb<=[14000,3000,500][niveau]);assert.ok(Math.abs(min)<1e-8);assert.ok(Math.abs(max-5)<1e-8);return nb;
}
test('registre autonome, taille et placement',()=>{const p=charger(),v=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(v.recul[0]>=0&&v.recul[1]>=v.recul[0]&&v.pas>0&&v.rayon>0&&v.souplesse>=0&&v.souplesse<=1);assert.equal(v.raccord,0);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|XMLHttpRequest)\b/);});
for(const niveau of [0,1,2])test('LOD '+niveau+' : cotes, normales, budgets, saisons et graines',()=>{const p=charger();for(const graine of [0,1,84,20261214,-17,0xffffffff,'olivier',''])for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.6}),niveau,p.placement.rayon);});
test('saisons : feuilles persistantes, fleurs et fruits',()=>{const p=charger(),a=saisons.map(saison=>p.creer({saison}));assert.equal(new Set(a.map(hash)).size,4);assert.ok(a[0].some(p=>p.nom.endsWith('-fleur')));assert.ok(a[1].some(p=>p.nom.endsWith('-fruit')));assert.ok(a[2].some(p=>p.nom.endsWith('-fruit')));assert.ok(!a[3].some(p=>/-(fruit|fleur)$/.test(p.nom)));for(const ps of a)assert.ok(ps.some(p=>p.nom.endsWith('-argent')));assert.equal(hash(p.creer()),hash(a[2]));});
test('determinisme entre VM, vent et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const opt=Object.freeze({graine:'mediterranee',niveau,saison:'hiver',vent:.5}),h=hash(a.creer(opt));a.creer({graine:12});assert.equal(hash(a.creer(opt)),h);assert.equal(hash(b.creer(opt)),h);assert.notEqual(hash(a.creer({...opt,graine:13})),h);assert.notEqual(hash(a.creer({...opt,vent:0})),h);assert.equal(hash(a.creer({niveau,graine:NaN,vent:Infinity,saison:'?'})),hash(a.creer({niveau})));}});
test('pas de partage mutable entre creations',()=>{const p=charger(),a=p.creer({niveau:2}),b=p.creer({niveau:2}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau:2})),h);});
