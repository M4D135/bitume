import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='arbre-penche-b';
const source=readFileSync(new URL('../src/poste/arbre-penche-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/arbre-penche-b.js'});
const graines=[0,1,359,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau,saison,placement){
  assert.ok(pieces.length>1&&pieces.length<=14);
  assert.ok(pieces.some(p=>p.nom.includes('tronc')&&p.mat===26));
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let bas=Infinity,lisses=0,rayon=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-arbre-penche-b-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);
    const edges=new Map(),vertices=new Map();let volume=0;
    function id(v){const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);}
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}rayon=Math.max(rayon,Math.hypot(v[0],v[2]));if(p.mat===27&&v[2]<-4)bas=Math.min(bas,v[1]);}
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],key=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;const [n,s]=edges.get(key)||[0,0];edges.set(key,[n+1,s+sens]);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [n,s] of edges.values()){assert.equal(n,2,'volume fermé');assert.equal(s,0,'orientation cohérente');}assert.ok(volume>0,'volume extérieur');
  }
  assert.ok(lisses>0);assert.ok(compter(pieces)<=[14000,3000,500][niveau]);
  assert.ok(Math.abs(min[1])<1e-8,'sol y=0');assert.ok(max[1]>=11.15&&max[1]<=12.25,'hauteur voisine de 12 m');
  assert.ok(min[2]<-6&&max[2]>-1,'port incliné');assert.ok(rayon<=placement.rayon,'rayon déclaré');
  if(saison!=='hiver'){assert.ok(bas>=4.99&&bas<=6.05,'retombée côté route à 5 m');assert.ok(pieces.some(p=>p.mat===27));}
}
test('registre autonome, taille et placement',()=>{const p=charger(),r=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(r.recul[0]>0&&r.recul[1]>=r.recul[0]);assert.ok(r.pas>0&&r.rayon>0&&r.souplesse>=0&&r.souplesse<=1);assert.equal(r.raccord,0);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:document|window|fetch|require|XMLHttpRequest|WebSocket)\b/);});
for(const niveau of [0,1,2])test('géométrie, cotes, normales, budgets LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.7}),niveau,saison,p.placement);});
test('saisons : palette, chute hivernale, débourrement et automne par défaut',()=>{const p=charger();for(const niveau of [0,1,2]){const v=saisons.map(saison=>p.creer({graine:359,niveau,saison}));assert.equal(new Set(v.map(hash)).size,4);assert.ok(compter(v[3])<compter(v[2]));assert.ok(compter(v[0])<compter(v[1]));assert.equal(hash(v[2]),hash(p.creer({graine:359,niveau})));}});
test('déterminisme, vent, graines, replis et indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const o=Object.freeze({graine:359,niveau,saison:'automne',vent:.5}),p=a.creer(o),h=hash(p);a.creer({graine:1,niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:360})),h);assert.notEqual(hash(a.creer({...o,vent:-.5})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,graine:NaN,saison:'inconnue',vent:Infinity})));}assert.equal(hash(a.creer()),hash(a.creer(null)));});
