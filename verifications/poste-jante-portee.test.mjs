import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/jante-portee.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/jante-portee.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const seeds=[0,1,46,-17,20261214,0xffffffff,0x7fffffff,'choc','', 'jante portée'];
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
const ring=p=>p.filter(v=>!/(moyeu|rayons)$/.test(v.nom)).flatMap(v=>v.tri);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['jante-portee','temoin']);
  return ctx.BITUME.poste['jante-portee'];
}
// La coque est continue au travers des frontières de matière, y compris les éclats.
function ferme(tris){
  const edges=new Map(); let volume=0;
  for(const [a,b,c] of tris){
    const v=[a,b,c].map(p=>JSON.stringify(p));
    volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){
      const x=v[i],y=v[(i+1)%3], k=x<y?x+'|'+y:y+'|'+x;
      const z=edges.get(k)||[0,0]; z[0]++; z[1]+=x<y?1:-1; edges.set(k,z);
    }
  }
  for(const [n,s] of edges.values()){assert.equal(n,2,'arête sans fissure');assert.equal(s,0,'orientation cohérente');}
  assert.ok(volume>0,'volume orienté vers extérieur');
}
function verifier(p,n){
  assert.ok(p.length>=4&&p.length<=14);
  assert.equal(new Set(p.map(v=>v.nom)).size,p.length);
  assert.ok(count(p)<=(n?280:2200));
  let min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], lisses=0;
  for(const v of p){
    assert.match(v.nom,/^poste-jante-portee-/);assert.equal(v.groupe,'jante-portee');
    assert.ok([1.125,1.25,7,17].includes(v.mat));
    assert.equal(v.couleur.length,3); assert.ok(v.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    for(const t of v.tri){
      assert.equal(t.length,6);
      for(const [i,x] of t.entries()){
        assert.equal(x.length,3);assert.ok(x.every(Number.isFinite));
        if(i<3) for(let j=0;j<3;j++){min[j]=Math.min(min[j],x[j]);max[j]=Math.max(max[j],x[j]);}
        else assert.ok(Math.abs(Math.hypot(...x)-1)<1e-6);
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), a=Math.hypot(...f);
      assert.ok(a>1e-12);for(const q of t.slice(3))assert.ok(dot(f,q)/a>1e-6);
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[1]>.34&&max[1]<.39);assert.ok(max[0]-min[0]>.34&&max[0]-min[0]<.39);
  assert.ok(max[2]-min[2]>.18&&max[2]-min[2]<.21);
  ferme(ring(p));for(const v of p.filter(v=>/(moyeu|rayons)$/.test(v.nom)))ferme(v.tri);
  const hub=p.find(v=>v.nom.endsWith('moyeu')).tri.flatMap(t=>t.slice(0,3));
  const cy=(Math.max(...hub.map(v=>v[1]))+Math.min(...hub.map(v=>v[1])))/2;
  const front=ring(p).flatMap(t=>t.slice(0,3)).filter(v=>v[2]>.06);
  const rad=v=>Math.hypot(v[0],v[1]-cy), angle=v=>Math.atan2(v[1]-cy,v[0]);
  const rear=ring(p).flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[2]+.089)<1e-9);
  const r=Math.min(...rear.map(a=>Math.max(...front.filter(v=>Math.abs(angle(v)-angle(a))<1e-7).map(rad))));
  assert.ok(Math.abs(.190-r-.05)<.001,'enfoncement radial de 50 mm : '+r);
  assert.ok(Math.max(...front.map(rad))>.189);
  assert.ok(p.some(v=>v.nom.endsWith('alu')));assert.ok(p.some(v=>v.nom.endsWith('peinture')));
}
test('module autonome, taille et placement',()=>{
  const m=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.ok(m.placement.recul[0]>=0&&m.placement.recul[1]>=m.placement.recul[0]);
  assert.ok(m.placement.pas>0&&m.placement.rayon>=.19);assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:document|window|fetch|require|Date)\b/);
});
for(const n of [0,1])test('géométrie, normales, cotes, choc et budget LOD '+n,()=>{
  const m=charger();for(const graine of seeds)verifier(m.creer({graine,niveau:n}),n);
});
test('déterminisme, saisons neutres, repli et diversité',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hs=new Set();
    for(const graine of seeds){
      const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));hs.add(h);
      a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);
    }
    assert.equal(hs.size,seeds.length);
  }
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [undefined,0,2,'1',NaN])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
  assert.ok(count(a.creer({niveau:1}))<count(a.creer()));
  const p=a.creer(), q=a.creer(), h=hash(q);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
