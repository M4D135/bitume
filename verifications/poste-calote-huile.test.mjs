import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../src/poste/calote-huile.js',import.meta.url),'utf8');
const ctx={BITUME:{poste:{temoin:123}},Math:Object.create(Math),Date:undefined,document:undefined,fetch:undefined};
ctx.Math.random=()=>{throw Error('Math.random interdit');};
runInNewContext(source,ctx);
const poste=ctx.BITUME.poste['calote-huile'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const json=JSON.stringify;
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
const mats=new Set([7,16,17,18.125]);
const graines=[0,1,145,-145,2**32-1,'huile','moteur-été',NaN,Infinity,null,undefined,...Array.from({length:64},(_,i)=>Math.imul(i+1,0x9e3779b1))];

test('enveloppe autonome, registre conservé, cotes de placement',()=>{
  assert.equal(ctx.BITUME.poste.temoin,123);
  assert.ok(poste&&typeof poste.creer==='function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\b(?:Math\.random|Date|document|window|fetch|import|require|XMLHttpRequest)\b/);
  assert.equal(json(poste.placement),json({recul:[0,0],pas:.34,souplesse:0,rayon:.20,raccord:0}));
});

test('budgets, matières, cotes, normales et volumes orientés fermés',()=>{
  for(const graine of graines)for(const niveau of [0,1]){
    const pieces=poste.creer({graine,niveau});
    assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
    assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
    assert.equal(total(pieces),niveau===0?1184:142);
    assert.ok(total(pieces)<=(niveau===0?1200:150));
    assert.ok(pieces.some(p=>p.mat===16)&&pieces.some(p=>p.mat===18.125));
    const bornes=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    let normaleInclinee=false;
    for(const p of pieces){
      assert.match(p.nom,/^poste-calote-huile-[a-z]+$/);
      assert.equal(p.groupe,'calote-huile');
      assert.ok(mats.has(p.mat));
      assert.equal(p.couleur.length,3);
      assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      assert.ok(p.tri.length>0);
      const aretes=new Map();let volume=0;
      for(const tri of p.tri){
        assert.equal(tri.length,6);
        assert.ok(tri.every(v=>v.length===3&&v.every(Number.isFinite)));
        const [a,b,c,na,nb,nc]=tri;
        const n=cross(sub(b,a),sub(c,a));
        assert.ok(Math.hypot(...n)>1e-14,'triangle dégénéré');
        for(const v of [na,nb,nc]){
          assert.ok(Math.abs(Math.hypot(...v)-1)<1e-9,'normale non unitaire');
          assert.ok(dot(n,v)>0,'normale inversée');
          normaleInclinee ||= Math.abs(v[0])+Math.abs(v[1])>1e-4;
        }
        for(const v of [a,b,c])for(let i=0;i<3;i++){
          bornes[i]=Math.min(bornes[i],v[i]);bornes[i+3]=Math.max(bornes[i+3],v[i]);
        }
        for(const [u,v] of [[a,b],[b,c],[c,a]]){
          const x=json(u),y=json(v),k=x<y?x+'|'+y:y+'|'+x;
          const e=aretes.get(k)||[0,0];e[0]++;e[1]+=x<y?1:-1;aretes.set(k,e);
        }
        volume+=dot(a,cross(b,c))/6;
      }
      assert.ok([...aretes.values()].every(([n,s])=>n===2&&s===0),'volume ouvert ou mal orienté');
      assert.ok(volume>0,'volume signé non positif');
    }
    assert.ok(normaleInclinee,'relief absent');
    assert.ok(bornes[0]>=-.19&&bornes[3]<=.19&&bornes[3]-bornes[0]>.20);
    assert.ok(bornes[1]>=0&&bornes[4]<=.24&&bornes[4]-bornes[1]>.10);
    assert.equal(bornes[2],0);assert.ok(bornes[5]<=.001&&bornes[5]>.0001);
  }
});

test('déterminisme, indépendance des appels, saisons inertes (pièce mécanique)',()=>{
  for(const niveau of [0,1]){
    const a=poste.creer({graine:145,niveau});const ref=json(a);
    assert.notEqual(ref,json(poste.creer({graine:146,niveau})));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(ref,json(poste.creer({graine:145,niveau,saison,vent:.9})));
    a[0].tri[0][0][0]=42;a[0].couleur[0]=42;
    assert.equal(ref,json(poste.creer({graine:145,niveau})));
  }
  assert.equal(json(poste.creer()),json(poste.creer({graine:145,niveau:0,saison:'automne'})));
});
