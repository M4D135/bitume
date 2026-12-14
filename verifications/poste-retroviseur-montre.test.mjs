import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='retroviseur-montre';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(piece){
  const aretes=new Map(), sommets=new Map();let volume=0,lisses=0;
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  assert.match(piece.nom,/^poste-retroviseur-montre-/);assert.equal(piece.groupe,nom);
  assert.ok([1.125,1.25,7.375].includes(piece.mat));
  assert.ok(piece.couleur.length===3&&piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  for(const t of piece.tri){
    assert.equal(t.length,6);
    for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
    const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,piece.nom+' triangle dégénéré');
    for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/aire>1e-8,piece.nom+' normale inversée');}
    if(Math.hypot(...sub(ns[0],ns[1]))>1e-5)lisses++;
    const ids=[a,b,c].map(id);
    for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
    volume+=dot(a,cross(b,c))/6;
  }
  for(const e of aretes.values()){assert.equal(e[0],2,piece.nom+' arête fermée');assert.equal(e[1],0,piece.nom+' arête orientée');}
  assert.ok(volume>0&&lisses>0,piece.nom+' volume extérieur, normales lisses');
}
const points=p=>p.tri.flatMap(t=>t.slice(0,3));
const extent=(p,i)=>{const a=points(p).map(v=>v[i]);return Math.max(...a)-Math.min(...a);};
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
const proche=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b);
const graines=[0,1,46,-17,0xffffffff,'montre','',NaN,Infinity,null];
for(const niveau of [0,1]){
  test('maillages fermés, normales, cotes et budget LOD '+niveau,()=>{
    const poste=charger();
    for(const graine of graines)for(const [lacet,tangage] of [[0,0],[.5,.3],[-.5,-.3],[NaN,Infinity]]){
      const p=poste.creer({graine,niveau,lacet,tangage});
      assert.ok(p.length<=14&&p.length>=3);assert.equal(new Set(p.map(v=>v.nom)).size,p.length);
      assert.equal(total(p),niveau?80:592);assert.ok(total(p)<=(niveau?80:600));
      p.forEach(verifier);
      const all=p.flatMap(points);proche(Math.min(...all.map(v=>v[1])),0);
      assert.ok(Math.max(...all.map(v=>v[1]))<.32);
      assert.ok(all.every(v=>Math.hypot(v[0],v[2])<=poste.placement.rayon));
      if(!lacet&&!tangage){
        const coque=p.find(v=>v.nom.endsWith('-coque')), miroir=p.find(v=>v.nom.endsWith('-miroir'));
        proche(extent(coque,1),.12);proche(extent(coque,2),.12);
        proche(extent(miroir,1),.113);proche(extent(miroir,2),.113);
        const hampe=points(p[0]);const a=[0,.115,0],b=[-.022,.115+Math.sqrt(.085**2-.022**2),0];
        for(const v of [[0,0,0],a,b])assert.ok(hampe.some(q=>Math.hypot(...sub(q,v))<1e-9));
        proche(Math.hypot(...a)+Math.hypot(...sub(b,a)),.2);
      }
    }
  });
}
test('réglage borné, axe arrière, pivot et hampe fixes',()=>{
  const p=charger(), a=p.creer(),b=p.creer({lacet:.3,tangage:.2});
  assert.notEqual(hash(a.at(-1)),hash(b.at(-1)));assert.equal(hash(a[1]),hash(b[1]));
  assert.equal(hash(p.creer({lacet:9,tangage:-9})),hash(p.creer({lacet:Math.PI/6,tangage:-Math.PI/9})));
  assert.ok(a.at(-1).tri.some(t=>t.slice(3).some(n=>n[0]<-.99)));
  for(const niveau of [0,1])assert.notEqual(hash(p.creer({niveau})),hash(p.creer({niveau,lacet:.3,tangage:.2})));
});
test('déterminisme, saisons inertes, options invalides et indépendance',()=>{
  const a=charger(),b=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const def=hash(a.creer());for(const o of [undefined,null,{},false,{graine:NaN,niveau:NaN,lacet:NaN,tangage:Infinity}])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({niveau,graine}), x=a.creer(o), empreinte=hash(x);
    assert.equal(hash(b.creer(o)),empreinte);a.creer({niveau:1-niveau,graine:'autre'});
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),empreinte);
    x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(a.creer(o)),empreinte);
  }
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
  assert.deepEqual(JSON.parse(JSON.stringify(a.placement)),{recul:[0,0],pas:1,souplesse:0,rayon:.16,raccord:0});
});
