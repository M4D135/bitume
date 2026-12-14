import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='plancher-metallique';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+" != "+String(b));
const graines=[0,1,46,-17,0xffffffff,20261214,'atelier',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=9);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],sommets=new Map();
  let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,7,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const n of t.slice(3)){proche(Math.hypot(...n),1);assert.ok(dot(f,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;
      for(const v of t.slice(0,3)){
        for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        if(Math.abs(v[1]-.005)<1e-9)sommets.set(v.join(','),v);
      }
    }
  }
  assert.equal(total,niveau===1?448:4460);assert.ok(total<=(niveau===1?500:4500));assert.ok(lisses>0);
  [-.3,0,-.2].forEach((v,i)=>proche(v,min[i]));[.3,.005,.2].forEach((v,i)=>proche(v,max[i]));
  assert.equal(sommets.size,niveau===1?70:1040);
  if(niveau===0){
    const xs=[...new Set([...sommets.values()].map(v=>v[0]))].sort((a,b)=>a-b);
    const zs=[...new Set([...sommets.values()].map(v=>v[2]))].sort((a,b)=>a-b);
    assert.equal(xs.length,40);assert.equal(zs.length,26);
    for(const a of [xs,zs])for(let i=1;i<a.length;i++)proche(a[i]-a[i-1],.015);
  }
  for(const k of ['tole','relief','gomme','huile','aureole'])assert.ok(noms.has('poste-'+nom+'-'+k));
  // La tôle est fermée ; reliefs et patines sont des surfaces appliquées.
  const aretes=new Map();let volume=0;
  for(const [a,b,c] of pieces.find(p=>p.nom.endsWith('-tole')).tri){
    volume+=dot(a,cross(b,c))/6;
    for(const [v,w] of [[a,b],[b,c],[c,a]]){const x=v.join(','),y=w.join(',');const k=x<y?x+'|'+y:y+'|'+x;const val=aretes.get(k)||[0,0];val[0]++;val[1]+=x<y?1:-1;aretes.set(k,val);}
  }
  assert.ok(volume>0);for(const v of aretes.values())assert.deepEqual(v,[2,0]);
}
test('contrat, isolation et taille',()=>{
  const p=charger(),q=p.placement;
  assert.deepEqual(Array.from(q.recul),[0,0]);assert.equal(q.pas,.6);assert.equal(q.souplesse,0);assert.equal(q.raccord,0);proche(q.rayon,Math.hypot(.3,.2));
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, pas, normales et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet sur le métal, repli et indépendance',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(p.creer(o));hashes.add(h);
      p.creer({graine:999,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:.9})),h);
    }
    assert.equal(hashes.size,graines.length);
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
    for(const graine of [NaN,Infinity,null,{}])assert.equal(hash(p.creer({niveau,graine})),h);
  }
});
