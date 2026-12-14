import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='petit-cadran-b';
const source=readFileSync(new URL('../src/poste/petit-cadran-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/petit-cadran-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,403,20261214,-17,0xffffffff,'cadran',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
// Vérifie chaque arête et chaque composante fermée, même pour les traits disjoints.
function volumes(p){
  const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),e=edges.get(k)||[];
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,x<y?1:-1]);edges.set(k,e);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const v=new Map();p.tri.forEach((t,i)=>{const k=root(i),o=v.get(k)||{org:t[0],vol:0};const [a,b,c]=t.slice(0,3).map(q=>sub(q,o.org));o.vol+=dot(a,cross(b,c))/6;v.set(k,o);});
  for(const o of v.values())assert.ok(o.vol>0,p.nom+' volume extérieur');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=7);
  let total=0,lisses=0,traits=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([1.125,1.25,7.25,7.375,16,17,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' non dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const nb=volumes(p);if(p.nom.includes('graduations'))traits+=nb;else assert.equal(nb,1);
  }
  assert.equal(traits,20);assert.ok(lisses>0);assert.equal(total,niveau===0?2324:444);assert.ok(total<=(niveau===0?3000:450));
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.055)<1e-10);
  assert.ok(max[2]-min[2]>.0545&&max[2]-min[2]<.0555);
  assert.ok(min[0]>=-.008&&max[0]<=.0141);assert.ok(max[0]-min[0]>.019);
  assert.ok(noms.has('poste-'+nom+'-lunette')&&noms.has('poste-'+nom+'-aiguille'));
}
test('module autonome, emplacement et taille',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.0275);assert.equal(p.placement.recul.length,2);assert.ok(p.placement.pas>0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, 20 traits et budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, diversité des graines et saisons sans effet (pièce mécanique)',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(hashes.size,graines.length);
  }
});
test('repli des options invalides et créations indépendantes',()=>{
  const p=charger(),h=hash(p.creer());for(const o of [undefined,null,0,false,'cadran',{}])assert.equal(hash(p.creer(o)),h);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(p.creer({graine})),h);
  for(const niveau of [null,-1,2,'1',NaN,Infinity])assert.equal(hash(p.creer({niveau})),h);
  const a=p.creer(),b=p.creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
});
