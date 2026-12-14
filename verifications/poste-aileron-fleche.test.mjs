import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='aileron-fleche';
const source=readFileSync(new URL('../src/poste/aileron-fleche.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/aileron-fleche.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,-17,0xffffffff,'carbone','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw Error('Dependance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function verifierVolumes(piece){
  const aretes=new Map(), parents=piece.tri.map((_,i)=>i), racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  piece.tri.forEach((t,i)=>{
    const p=t.slice(0,3).map(v=>JSON.stringify(v));
    for(let k=0;k<3;k++){
      const a=p[k],b=p[(k+1)%3],cle=a<b?a+'|'+b:b+'|'+a,sens=a<b?1:-1;
      if(!aretes.has(cle))aretes.set(cle,[]);
      const e=aretes.get(cle);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of aretes.values()){assert.equal(e.length,2,piece.nom+' : volume ferme');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const comp=new Map();
  piece.tri.forEach((t,i)=>{
    const k=racine(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});
    const c=comp.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' : volume positif');
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-aileron-fleche-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7.125,1.125,1.25].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);
      assert.ok(a>1e-12,p.nom+' : aire');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' : normale');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(total<=(niveau===1?400:3200));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-1.6)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]<.55);
  assert.ok(max[0]-min[0]<=.503&&max[0]-min[0]>.46);
  for(const n of ['plan-carbone','volet-gauche','volet-droit','supports-inox','boulons','verins-corps','verins-tiges'])assert.ok(noms.has('poste-'+nom+'-'+n));
  return {total,min,max};
}
test('registre autonome, placement et taille',()=>{
  const a=charger();assert.equal(typeof a.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);
  assert.deepEqual(Array.from(a.placement.recul),[0,0]);assert.equal(a.placement.souplesse,0);assert.equal(a.placement.raccord,0);assert.ok(a.placement.rayon>=.8&&a.placement.pas>0);
  assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g,''),/\b(?:document|window|Math\.random|Date|fetch|require|import|export)\b/);
});
for(const niveau of [0,1])test('niveau '+niveau+' : geometrie, budgets, saisons et angles',()=>{
  const a=charger();for(const graine of graines)verifier(a.creer({graine,niveau}),niveau);
  const v=verifier(a.creer({niveau,voletGauche:0,voletDroit:0}),niveau);
  assert.ok(Math.abs(v.max[0]-v.min[0]-.5)<1e-9);
  for(const saison of saisons)assert.equal(hash(a.creer({niveau,saison})),hash(a.creer({niveau})));
  for(const [g,d] of [[-8,32],[32,-8],[NaN,Infinity],[-999,999]])verifier(a.creer({niveau,voletGauche:g,voletDroit:d}),niveau);
});
test('actionnement independant, butees et repli NaN',()=>{
  const a=charger();const p=a.creer({voletGauche:0,voletDroit:0}),q=a.creer({voletGauche:22,voletDroit:0});
  const h=(v,n)=>hash(v.find(p=>p.nom.endsWith(n)));
  assert.notEqual(h(p,'volet-gauche'),h(q,'volet-gauche'));assert.equal(h(p,'volet-droit'),h(q,'volet-droit'));assert.equal(h(p,'plan-carbone'),h(q,'plan-carbone'));assert.notEqual(h(p,'verins-tiges'),h(q,'verins-tiges'));
  assert.equal(hash(a.creer({voletGauche:999,voletDroit:-999})),hash(a.creer({voletGauche:32,voletDroit:-8})));
  assert.equal(hash(a.creer({voletGauche:NaN,voletDroit:Infinity})),hash(a.creer()));
});
test('determinisme, LOD et absence de partage mutable',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const x=a.creer(o),h=hash(x);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    x[0].couleur[0]=1;x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  assert.ok(verifier(a.creer({niveau:1}),1).total<verifier(a.creer(),0).total);
});
