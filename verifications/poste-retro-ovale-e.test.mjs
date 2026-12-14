import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='retro-ovale-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,-17,0xffffffff,'ferro',null,NaN,Infinity];
const proche=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' ~ '+b);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:math,Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),nom+',temoin');
  return ctx.BITUME.poste[nom];
}
function bornes(p){
  const points=p.tri.flatMap(t=>t.slice(0,3));
  return [0,1,2].map(i=>[Math.min(...points.map(v=>v[i])),Math.max(...points.map(v=>v[i]))]);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.25,16,7.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map(),ids=new Map();let volume=0;
    const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){proche(Math.hypot(...n),1,1e-6);assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const s=[a,b,c].map(id);
      for(let j=0;j<3;j++){
        const u=s[j],v=s[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
        const ar=aretes.get(k)||[0,0];ar[0]++;ar[1]+=u<v?1:-1;aretes.set(k,ar);
      }
    }
    assert.ok(volume>0,p.nom+' : volume orienté');
    for(const ar of aretes.values())assert.deepEqual(ar,[2,0],p.nom+' : arête fermée');
  }
  assert.ok(lisses>0);assert.equal(total,niveau===0?1644:248);
  assert.ok(total<=(niveau===0?1750:250));
  const par=s=>pieces.find(p=>p.nom==='poste-'+nom+'-'+s);
  const coque=bornes(par('coque')),miroir=bornes(par('miroir')),bras=bornes(par('bras'));
  assert.equal(par('coque').mat,1.25);assert.equal(par('miroir').mat,1.25);assert.equal(par('bras').mat,16);
  proche(coque[2][1]-coque[2][0],.20);proche(coque[1][1]-coque[1][0],.13);
  proche(bras[1][0],0);proche(coque[1][0],.138);
  proche(Math.hypot(.026,.138,.075),.16,.002);
  proche(miroir[0][0]-coque[0][0],.007);
  assert.ok(miroir[2][1]-miroir[2][0]<.20);
  assert.ok(bras[1][1]>coque[1][0]);
  // La surface optique arrière conserve sa normale plane, même au LOD.
  const face=par('miroir').tri.filter(t=>t.slice(0,3).every(v=>Math.abs(v[0]+.020)<1e-10));
  assert.ok(face.length>0);for(const t of face)for(const n of t.slice(3))proche(n[0],-1);
}
test('enveloppe autonome, placement et source compacte',()=>{
  const p=charger(),a=p.placement;
  assert.equal(typeof p.creer,'function');assert.equal(a.souplesse,0);assert.equal(a.raccord,0);
  assert.ok(a.recul.length===2&&a.recul.every(Number.isFinite)&&a.pas>0&&a.rayon>=.10);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|fetch|document|window|require|Image|import|export)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, budget et saisons N'+niveau,()=>{
  const p=charger();verifier(p.creer({niveau}),niveau);
  const h=hash(p.creer({niveau}));
  for(const saison of saisons)for(const graine of graines){
    const o=Object.freeze({niveau,saison,graine,vent:1});
    assert.equal(hash(p.creer(o)),h,'pièce mécanique invariante');
  }
  assert.equal(hash(charger().creer({niveau})),h);
  p.creer({niveau:1-niveau});assert.equal(hash(p.creer({niveau})),h);
});
test('repli déterministe et isolation des tableaux',()=>{
  const p=charger();const h=hash(p.creer());
  for(const o of [undefined,null,0,false,'1',{}, {niveau:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(p.creer(o)),h);
  const a=p.creer(),b=p.creer();a[0].couleur[0]=0;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
