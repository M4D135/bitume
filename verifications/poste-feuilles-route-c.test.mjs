import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const nom='feuilles-route-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const interdit=()=>{throw new Error('Dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,document:undefined,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const saisons=['printemps','ete','automne','hiver'];
function verifier(pieces,niveau,placement){
  assert.equal(pieces.length,14);let total=0,lisses=0;
  const noms=new Set(),centres=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-feuilles-route-c-\d\d$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,27);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.equal(p.tri.length,niveau===0?64:10);total+=p.tri.length;
    const aretes=new Map(),vertices=new Map(),origine=p.tri[0][0];let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>0,'normale extérieure');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
      const ids=t.slice(0,3).map(v=>{const key=JSON.stringify(v);if(!vertices.has(key))vertices.set(key,{v,id:vertices.size});return vertices.get(key).id;});
      for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b),e=aretes.get(k)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(k,e);}
    }
    for(const [n,sens] of aretes.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'orientation des arêtes');}
    assert.ok(volume>0,'volume orienté positivement');
    const v=[...vertices.values()].map(x=>x.v),ys=v.map(x=>x[1]);
    assert.ok(Math.abs(Math.min(...ys))<1e-10,'contact au sol');assert.ok(Math.max(...ys)>.002&&Math.max(...ys)<.04,'relief de la feuille');
    const diam=Math.max(...v.flatMap(a=>v.map(b=>Math.hypot(a[0]-b[0],a[2]-b[2]))));assert.ok(diam>=.08&&diam<=.14,`diamètre ${diam}`);
    for(const a of v)assert.ok(Math.hypot(a[0],a[2])<=placement.rayon,'rayon de placement');
    centres.push({x:(Math.min(...v.map(a=>a[0]))+Math.max(...v.map(a=>a[0])))/2,z:(Math.min(...v.map(a=>a[2]))+Math.max(...v.map(a=>a[2])))/2,d:diam});
  }
  assert.equal(total,niveau===0?896:140);assert.ok(total<=(niveau===0?900:150));assert.ok(lisses>0);
  for(let i=0;i<centres.length;i++)for(let j=0;j<i;j++){const a=centres[i],b=centres[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>(a.d+b.d)*.5,'feuilles isolées');}
}
test('enveloppe autonome, taille et placement',()=>{
  const p=charger(),x=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(x.recul[0]<x.recul[1]&&x.recul[1]<0&&x.pas>0&&x.souplesse>=0&&x.souplesse<=1&&x.rayon>0&&x.raccord===0);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bdocument\b/);assert.equal(hash(p.creer()),hash(p.creer({saison:'automne'})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, saisons, budget LOD '+niveau,()=>{
  const p=charger(),graines=[0,1,461,20261214,-17,0xffffffff,'érable','',...Array.from({length:24},(_,i)=>i*7919)];
  for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau,p.placement);
});
test('déterminisme inter-VM, options immuables et variation saisonnière',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:'érable',niveau,saison:'automne'}),ref=hash(a.creer(options));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(options)),ref);assert.equal(hash(b.creer(options)),ref);
    assert.notEqual(hash(a.creer({...options,graine:'autre'})),ref);assert.equal(new Set(saisons.map(saison=>hash(a.creer({...options,saison}).map(p=>p.couleur)))).size,4);
    assert.equal(hash(a.creer({...options,saison:'inconnue'})),ref);
    const p=a.creer(options);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(options)),ref);
  }
  assert.equal(hash(a.creer({graine:NaN})),hash(a.creer()));
});
