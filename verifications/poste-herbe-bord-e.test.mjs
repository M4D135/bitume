import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/herbe-bord-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/herbe-bord-e.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,648,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,BITUME:{poste:{temoin}}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['herbe-bord-e','temoin']);
  return c.BITUME.poste['herbe-bord-e'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),edges=new Map();let total=0,bases=0,maxY=0,lisses=0,volume=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-herbe-bord-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'herbe-bord-e');assert.equal(p.mat,27);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){
      total++;assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12);
      volume+=dot(a,cross(b,c))/6;
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>0);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      if([a,b,c].every(v=>v[1]===0)){bases++;assert.ok(n[1]<0);}
      for(const v of [a,b,c]){assert.ok(v[1]>=0&&v[1]<=.30000001);maxY=Math.max(maxY,v[1]);assert.ok(Math.hypot(v[0],v[2])<=.30);}
      const ids=[a,b,c].map(v=>JSON.stringify(v));for(let i=0;i<3;i++){const x=ids[i],y=ids[(i+1)%3],key=x<y?x+'|'+y:y+'|'+x;const val=edges.get(key)||[0,0];val[0]++;val[1]+=x<y?1:-1;edges.set(key,val);}
    }
  }
  assert.equal(total,niveau===0?1080:150);assert.ok(total<=(niveau===0?1100:150));assert.equal(bases,niveau===0?90:30);assert.equal(maxY,.30);assert.ok(lisses>0&&volume>0);
  // La fermeture traverse les frontières de couleur, pas seulement une pièce.
  for(const v of edges.values())assert.deepEqual(v,[2,0]);
}
test('contrat, placement et taille du module',()=>{
  const p=charger(),a=p.placement;assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]);assert.ok(a.pas>0&&a.souplesse>=0&&a.souplesse<=1&&a.rayon===.30&&a.raccord===0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|import)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, brins, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau);
});
test('déterminisme, saisons, vent, options et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.4}),x=a.creer(o),h=hash(x);
    assert.equal(hash(b.creer(o)),h);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);
    assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);
    assert.notEqual(hash(a.creer({...o,vent:-1})),hash(a.creer({...o,vent:1})));
    assert.equal(new Set(graines.map(graine=>hash(a.creer({...o,graine})))).size,graines.length);
    x[0].couleur[0]=123;x[0].tri[0][0][0]=123;assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN,vent:Infinity,niveau:'1',saison:'inconnue'}])assert.equal(hash(a.creer(o)),h);
  verifier(a.creer({graine:'__proto__',saison:'__proto__',vent:NaN}),0);
});
