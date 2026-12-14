import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='gant-droit-c',source=readFileSync(new URL('../src/poste/gant-droit-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-droit-c.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw new Error('dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
// Distance exacte de l'axe vertical de la jante au triangle projeté dans xz.
function distanceJante(tri){
  const p=tri.slice(0,3).map(v=>[v[0]-.025,v[2]-.012]),signes=[];let d=Infinity;
  for(let i=0;i<3;i++){
    const a=p[i],b=p[(i+1)%3],v=sub(b,a),m=dot(v,v),u=m?Math.max(0,Math.min(1,-dot(a,v)/m)):0;
    signes.push(a[0]*b[1]-a[1]*b[0]);d=Math.min(d,Math.hypot(a[0]+u*v[0],a[1]+u*v[1]));
  }
  return signes.every(s=>s>0)||signes.every(s=>s<0)?0:d;
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let total=0,lisses=0;
  assert.ok(pieces.length>=7&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-gant-droit-c-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;const edges=new Map(),vertices=new Map(),parents=p.tri.map((_,i)=>i);
    const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/aire>0);}
      if(ns[0].some((v,j)=>Math.abs(v-ns[1][j])>1e-5))lisses++;
      for(const v of [a,b,c])for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      assert.ok(distanceJante(t)>=.013,p.nom+' : interférence avec jante '+distanceJante(t));
      const ids=[a,b,c].map(id);
      for(let j=0;j<3;j++){const v=ids[j],w=ids[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w),s=v<w?1:-1;
        if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0].i);e.push({i,s});}
    }
    for(const e of edges.values()){assert.equal(e.length,2,p.nom+' : arête ouverte');assert.equal(e[0].s+e[1].s,0,p.nom+' : arête inversée');}
    const volumes=new Map();for(const [i,t] of p.tri.entries()){const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;}
    for(const q of volumes.values())assert.ok(q.v>0,p.nom+' : orientation du volume');
    if(p.nom.endsWith('doigts-patines'))assert.equal(volumes.size,4,'quatre doigts distincts');
  }
  assert.ok(lisses>0);assert.equal(min[1],0);const [x,y,z]=max.map((v,i)=>v-min[i]);
  assert.ok(x>=.16&&x<=.19&&y>=.095&&y<=.13&&z>=.085&&z<=.11,`cotes ${x},${y},${z}`);
  assert.ok(total<=(niveau===0?7000:1100));assert.equal(total,niveau===0?6968:1096);
  assert.ok([...noms].some(n=>n.endsWith('pouce'))&&[...noms].some(n=>n.endsWith('renfort-paume'))&&[...noms].some(n=>n.endsWith('bande-rouge')));
}
test('enveloppe autonome, placement et taille du module',()=>{
  const g=charger();assert.equal(typeof g.creer,'function');assert.equal(g.placement.raccord,0);assert.equal(g.placement.souplesse,0);assert.ok(g.placement.rayon>=.13);assert.ok(g.placement.pas>0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|require|document|window)\s*\(/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, jante, budget LOD '+niveau,()=>{
  const g=charger();for(const graine of [0,1,499,20261214,-17,0xffffffff,'cuir',''])verifier(g.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons sans effet, options robustes et diversité',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'cuir',niveau}),h=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    assert.notEqual(hash(a.creer({graine:4,niveau})),h);
    const p=a.creer(o),q=a.creer(o);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);
  }
  const h=hash(a.creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),h);
});
