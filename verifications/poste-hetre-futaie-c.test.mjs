import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='hetre-futaie-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), graines=[0,1,451,-17,0xffffffff,'futaie',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('Dependance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;return vm.runInContext('BITUME.poste["hetre-futaie-c"].creer(options)',ctx,{timeout:3000});}};
}
const compte=p=>p.reduce((s,x)=>s+x.tri.length,0);
function verifier(pieces,niveau){
  assert.ok(pieces.length>1&&pieces.length<=14);assert.ok(compte(pieces)<=[14000,3000,500][niveau]);
  const noms=new Set();let min=Infinity,max=-Infinity,rad=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-hetre-futaie-c-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>area*1e-8);}
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){min=Math.min(min,v[1]);max=Math.max(max,v[1]);rad=Math.max(rad,Math.hypot(v[0],v[2]));if(p.mat===27)assert.ok(v[1]>=9,'fut nu');if(p.nom.endsWith('charpente'))assert.ok(v[1]>=9,'depart charpente');}
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(v=>JSON.stringify(v));for(let j=0;j<3;j++){const x=ids[j],y=ids[(j+1)%3],k=x<y?x+'|'+y:y+'|'+x,s=x<y?1:-1;const e=aretes.get(k)||[0,0];e[0]++;e[1]+=s;aretes.set(k,e);}
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,'volume ferme');assert.equal(sens,0,'orientations opposees');}assert.ok(volume>0,'volume exterieur');
  }
  assert.ok(pieces.some(p=>p.nom.endsWith('tronc')));assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-8);assert.ok(max>=20&&max<=20.6,`hauteur ${max}`);assert.ok(rad<=5,`rayon ${rad}`);
}
test('module autonome et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.souplesse>=0&&p.souplesse<=1&&p.rayon===5&&p.raccord===0);verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1,2])test('geometrie, budget et cotes LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('saisons : bois identique, feuillage variable et hiver marcescent',()=>{const {creer}=charger();for(const niveau of [0,1,2]){const p=['printemps','ete','automne','hiver'].map(saison=>creer({graine:451,niveau,saison}));for(const q of p)verifier(q,niveau);const bois=q=>q.filter(x=>x.mat===26),feuilles=q=>q.filter(x=>x.mat===27);assert.equal(new Set(p.map(q=>hash(bois(q)))).size,1);assert.equal(new Set(p.map(q=>hash(feuilles(q)))).size,4);assert.ok(compte(feuilles(p[3]))<compte(feuilles(p[2]))*.35);assert.equal(hash(p[2]),hash(creer({graine:451,niveau})));}});
test('determinisme inter-VM, options invalides et vent',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:'futaie',niveau,saison:'automne',vent:.7}),h=hash(a.creer(o));a.creer({graine:1,niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(h,hash(a.creer({...o,vent:-.7})));assert.notEqual(h,hash(a.creer({...o,graine:'autre'})));}const def=hash(a.creer());for(const o of [null,NaN,{},false,{graine:NaN,niveau:Infinity,vent:Infinity,saison:'inconnue'}])assert.equal(hash(a.creer(o)),def);});
