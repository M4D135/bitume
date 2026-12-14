import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='appuie-tete-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,395,20261214,-17,0xffffffff,'bitume','',NaN,Infinity];
const hash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),nom+',temoin');
  return ctx.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=5);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], noms=new Set();
  let count=0, lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-appuie-tete-b-/);assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,7.375,28,29.125,1.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map(), parents=p.tri.map((_,i)=>i), root=i=>{while(parents[i]!==i)i=parents[i];return i;};
    assert.ok(p.tri.length>0);count+=p.tri.length;
    p.tri.forEach((t,index)=>{
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.ok(t[j].length===3&&t[j].every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);
        else for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}
      }
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), area=Math.hypot(...f);
      assert.ok(area>1e-12,p.nom+' : triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/area>1e-8,p.nom+' : normale inversée');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
        if(!edges.has(key))edges.set(key,[]);
        const arr=edges.get(key);if(arr.length)parents[root(index)]=root(arr[0][0]);arr.push([index,sign]);
      }
    });
    for(const arr of edges.values()){assert.equal(arr.length,2,p.nom+' : arête ouverte');assert.equal(arr[0][1]+arr[1][1],0,p.nom+' : sens des arêtes');}
    const volumes=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k);q.v+=dot(sub(t[0],q.o),cross(sub(t[1],q.o),sub(t[2],q.o)))/6;});
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : volume extérieur');
    if(p.nom.endsWith('-fixations')||p.nom.endsWith('-pattes'))assert.equal(volumes.size,2);
  }
  assert.ok(lisses>0);assert.ok(count<=(niveau===0?2400:350));
  for(const part of ['coque','coussin','passepoil','pattes','fixations'])assert.ok(noms.has('poste-'+nom+'-'+part));
  assert.equal(noms.has('poste-'+nom+'-coutures'),niveau===0);
  assert.ok(Math.abs(min[1])<1e-8,'pied y=0');
  assert.ok(max[1]>.29&&max[1]<.32,'hauteur');
  assert.ok(max[2]-min[2]>.26&&max[2]-min[2]<.31,'largeur');
  assert.ok(max[0]-min[0]>.12&&max[0]-min[0]<.20,'épaisseur');
  assert.ok(min[0]<0&&max[0]>0,'orientation');
  return count;
}
test('registre et placement autonomes',()=>{
  const a=charger();assert.equal(typeof a.creer,'function');assert.equal(a.placement.raccord,0);assert.equal(a.placement.souplesse,0);assert.ok(a.placement.rayon>=.19);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Date|Image|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)assert.equal(verifier(a.creer({graine,niveau}),niveau),niveau?344:2184);
});
test('déterminisme, saisons et graines',()=>{
  const a=charger(),b=charger();
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer()),hash(a.creer({graine:NaN})));
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines.slice(0,8)){
      const o=Object.freeze({graine,niveau});const p=a.creer(o), empreinte=hash(p);h.add(empreinte);
      a.creer({graine:6,niveau:1-niveau});assert.equal(hash(a.creer(o)),empreinte);assert.equal(hash(b.creer(o)),empreinte);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),empreinte);
      p[0].couleur[0]=1;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),empreinte);
    }assert.equal(h.size,8);
  }
});
