import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-chene-e';
const source=readFileSync(new URL('../src/poste/tronc-chene-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tronc-chene-e.js'});
const graines=[0,1,46,641,20261214,-17,0x7fffffff,0xffffffff,'chêne',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), aretes=new Map(), pts=new Map();let volume=0,triangles=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let rayonPied=0,rayonFut=0;const section=[];
  const sommet=p=>{const cle=JSON.stringify(p);if(!pts.has(cle))pts.set(cle,pts.size);return pts.get(cle);};
  for(const piece of pieces){
    assert.match(piece.nom,/^poste-tronc-chene-e-.+$/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,nom);assert.equal(piece.mat,26);
    assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(piece.tri.length>0);
    for(const t of piece.tri){
      triangles++;assert.equal(t.length,6);
      for(const [i,p] of t.entries()){
        assert.equal(p.length,3);assert.ok(p.every(Number.isFinite));
        if(i>=3)assert.ok(Math.abs(Math.hypot(...p)-1)<1e-6);
        else{
          for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[a]);max[a]=Math.max(max[a],p[a]);}
          const r=Math.hypot(p[0],p[2]);assert.ok(r<=.90+1e-9);
          if(p[1]===0)rayonPied=Math.max(rayonPied,r);
          if(p[1]>.8&&p[1]<1.6){rayonFut=Math.max(rayonFut,r);section.push(p);}
        }
      }
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12);for(const m of ns)assert.ok(dot(m,n)/aire>1e-8,'normale extérieure');
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(sommet);
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],cle=[Math.min(u,v),Math.max(u,v)].join(',');
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
    }
  }
  // Les pièces sont des sous-maillages de matière, la peau entière est fermée.
  for(const [n,sens] of aretes.values()){assert.equal(n,2);assert.equal(sens,0);}
  assert.ok(volume>0&&lisses>0);
  assert.equal(min[1],0);assert.equal(max[1],5);
  assert.ok(rayonPied>rayonFut+.08,'empattement');
  assert.ok(section.length>0);
  for(const axe of [0,2]){
    const valeurs=section.map(p=>p[axe]),d=Math.max(...valeurs)-Math.min(...valeurs);
    assert.ok(d>=.60&&d<=.82,'diamètre nominal 0,7 m : '+d);
  }
  assert.ok(triangles<=(niveau===0?1750:300));
  return triangles;
}
test('enveloppe, placement et source autonome',()=>{
  const p=charger(),pl=p.placement;
  assert.ok(pl.recul[0]>=pl.rayon&&pl.recul[1]>=pl.recul[0]);
  assert.ok(pl.pas>2*pl.rayon&&pl.souplesse===0&&pl.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans feuillage et variation des graines',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:0.8})),h);
    }
    assert.equal(hashes.size,graines.length);
  }
});
test('options invalides et tableaux indépendants',()=>{
  const p=charger(),h=hash(p.creer());
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(p.creer({niveau})),h);
  const a=p.creer(),b=p.creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
