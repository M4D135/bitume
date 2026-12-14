import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='about-glissiere-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=4);
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,7.375,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i)i=parents[i];return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    p.tri.forEach((t,index)=>{
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);assert.ok(area>1e-12);
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>area*1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){
        const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);
        if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(index)]=root(es[0][0]);es.push([index,u<v?1:-1]);
      }
    });
    for(const es of edges.values()){assert.equal(es.length,2);assert.equal(es[0][1]+es[1][1],0);}
    const vols=new Map();p.tri.forEach(([a,b,c],i)=>{const r=root(i);vols.set(r,(vols.get(r)||0)+dot(a,cross(b,c))/6);});
    for(const vol of vols.values())assert.ok(vol>0,'volume orienté '+p.nom);
  }
  assert.equal(total,niveau===1?196:804);assert.ok(total<=(niveau===1?200:1250));assert.ok(lisses>0);
  assert.deepEqual(min.map(x=>Math.round(x*1000)/1000),[-2,0,-.088]);
  assert.ok(Math.abs(max[0]-2)<1e-9&&Math.abs(max[1]-.75)<1e-9&&max[2]<.21);
  const rail=pieces.find(p=>p.nom.endsWith('-lisse'));assert.ok(rail.tri.some(t=>t.slice(0,3).some(v=>v[0]>1.9&&v[1]===0)));
  assert.ok(names.has('poste-'+nom+'-bande-reflechissante'));
}
test('module autonome, taille et placement',()=>{
  const p=charger(),r=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.equal(r.souplesse,0);assert.equal(r.raccord,0);assert.equal(r.pas,4);assert.ok(r.recul[0]>0&&r.recul[1]>=r.recul[0]&&r.rayon>=2);
  assert.doesNotMatch(source,/\b(?:document|window|Math\.random|Date|fetch|require|Image)\b/);
});
for(const niveau of [0,1])test('géométrie fermée et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of [0,1,-17,46,20261214,0xffffffff,'route','',NaN,Infinity,null])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, indépendance des instances',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:46,niveau}),a=p.creer(o),b=p.creer(o),h=hash(a);
    assert.equal(hash(q.creer(o)),h);assert.notEqual(hash(p.creer({graine:47,niveau})),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);
    a[0].tri[0][0][0]=99;a[0].couleur[0]=99;assert.equal(hash(b),h);assert.equal(hash(p.creer(o)),h);
  }
  assert.equal(hash(p.creer()),hash(p.creer({graine:NaN})));assert.equal(hash(p.creer()),hash(p.creer(null)));
});
