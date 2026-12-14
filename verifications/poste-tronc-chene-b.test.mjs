import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='tronc-chene-b';
const source=readFileSync(new URL('../src/poste/tronc-chene-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tronc-chene-b.js'});
const graines=[0,1,362,20261214,-17,0x7fffffff,0xffffffff,'chêne','',NaN,Infinity,null];
const saisons=['printemps','ete','automne','hiver'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin',nom]);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(), edges=new Map(), pts=new Map();let total=0,volume=0,lisses=0;
  let minY=Infinity,maxY=-Infinity,rmax=0,diamMin=[Infinity,Infinity],diamMax=[-Infinity,-Infinity];
  const id=p=>{const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);};
  for(const p of pieces){
    assert.match(p.nom,/^poste-tronc-chene-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,26);assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const t of p.tri){
      total++;assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-10,'triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>0,'normale inversée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);
      for(let i=0;i<3;i++){
        const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);
        const e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);
      }
      for(const [x,y,z] of [a,b,c]){
        minY=Math.min(minY,y);maxY=Math.max(maxY,y);rmax=Math.max(rmax,Math.hypot(x,z));
        if(y>1.10&&y<1.6){diamMin[0]=Math.min(diamMin[0],x);diamMin[1]=Math.min(diamMin[1],z);
          diamMax[0]=Math.max(diamMax[0],x);diamMax[1]=Math.max(diamMax[1],z);}
      }
    }
  }
  assert.equal(total,niveau===0?3456:576);
  assert.ok(total<=(niveau===0?3500:600));assert.ok(lisses>total/2);
  // Les pièces de teintes différentes constituent une unique peau continue.
  for(const [nb,sens] of edges.values()){assert.equal(nb,2,'peau ouverte');assert.equal(sens,0,'arête mal orientée');}
  assert.ok(volume>0);assert.equal(minY,0);assert.equal(maxY,5);
  assert.ok(rmax>.56&&rmax<=1.3,'empattement hors encombrement');
  for(let i=0;i<2;i++){const d=diamMax[i]-diamMin[i];assert.ok(d>=.54&&d<=.84,'diamètre à hauteur de poitrine : '+d);}
  return total;
}
test('enveloppe, placement et autonomie',()=>{
  const p=charger(), pl=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(pl.recul[0]>=pl.rayon&&pl.recul[1]>=pl.recul[0]);assert.ok(pl.pas>=2*pl.rayon);
  assert.equal(pl.souplesse,0);assert.equal(pl.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:Date|document|window|fetch|require|Image)\b/);
});
for(const niveau of [0,1]){
  test('maillage fermé, dimensions et budget LOD '+niveau,()=>{
    const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
  });
  test('déterminisme, saisons du bois et indépendance LOD '+niveau,()=>{
    const p=charger(), q=charger();const h=new Set();
    for(const graine of graines.slice(0,9)){
      const options=Object.freeze({graine,niveau,saison:'automne'}), a=p.creer(options), attendu=hash(a);
      h.add(attendu);p.creer({graine:999,niveau:1-niveau});
      assert.equal(hash(p.creer(options)),attendu);assert.equal(hash(q.creer(options)),attendu);
      // Pas de feuilles, fleurs ou fruits sur cette section ligneuse isolée.
      for(const saison of saisons)assert.equal(hash(p.creer({...options,saison})),attendu);
      a[0].tri[0][0][0]=999;a[0].couleur[0]=999;
      assert.equal(hash(p.creer(options)),attendu);
    }
    assert.equal(h.size,9);
  });
}
test('valeurs invalides et LOD numérique',()=>{
  const p=charger(),h=hash(p.creer());
  for(const o of [undefined,null,{},false,0,[],{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(p.creer(o)),h);
  assert.notEqual(hash(p.creer({niveau:1})),h);
});
