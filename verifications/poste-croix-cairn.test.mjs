import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/croix-cairn.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const seasons=['printemps','ete','automne','hiver'];
const seeds=[0,1,46,-17,0xffffffff,20261214,'col',''];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},ctx=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(ctx.BITUME.poste).length,2);
  return ctx.BITUME.poste['croix-cairn'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set(),mats=new Set();let count=0,ymin=Infinity,ymax=-Infinity;
  for(const p of pieces){assert.match(p.nom,/^poste-croix-cairn-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'croix-cairn');assert.ok([23,26,1.125,7,18.125].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map();let volume=0;assert.ok(p.tri.length>0);count+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...normals]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);
      for(const n of normals){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/area>0);}
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);assert.ok(Math.hypot(v[0],v[2])<=2.1);}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);}
    }
    assert.ok(volume>0,p.nom);for(const [count,sens] of edges.values()){assert.equal(count,2,p.nom);assert.equal(sens,0,p.nom);}
  }
  assert.ok(mats.has(23)&&mats.has(26)&&mats.has(7));assert.ok(count<=(niveau===1?350:3000));
  assert.equal(ymin,0);assert.ok(ymax>=1.78&&ymax<=1.85);
  return count;
}
test('contrat, taille, placement, autonomie',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.equal(p.placement.rayon,2.1);assert.ok(p.placement.recul[0]>=0&&p.placement.pas>0);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|import)\b/);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons, budget L'+niveau,()=>{const p=charger();for(const graine of seeds)for(const saison of seasons)verifier(p.creer({graine,niveau,saison}),niveau);});
test('déterminisme, valeurs par défaut, LOD et saisons',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:46,niveau,saison:'automne'});const baseline=hash(a.creer(opts));a.creer({graine:7,niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(opts)),baseline);assert.equal(hash(b.creer(opts)),baseline);assert.equal(new Set(seeds.map(graine=>hash(a.creer({graine,niveau})))).size,seeds.length);assert.equal(new Set(seasons.map(saison=>hash(a.creer({graine:46,niveau,saison})))).size,4);assert.equal(hash(a.creer({graine:46,niveau})),baseline);}assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,saison:'?',niveau:2})));assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));});
