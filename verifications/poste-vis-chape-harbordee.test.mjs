import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='vis-chape-harbordee';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const centres=[[-.022,-.007],[0,-.007],[.022,-.007],[-.011,.007],[.011,.007]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'atelier','vis',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return ctx.BITUME.poste[nom];
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume positif');return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=3);let total=0,lisses=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([17,7,1.25,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    total+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-13,p.nom+' triangle dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale inversée');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('-chrome')||p.nom.endsWith('-contact'))assert.equal(n,5,'cinq volumes distincts');
    if(p.nom.endsWith('-chrome')){for(const [x,z] of centres){const pts=p.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.hypot(v[0]-x,v[2]-z)<.0041);
      assert.ok(pts.length>0);const r=Math.max(...pts.map(v=>Math.hypot(v[0]-x,v[2]-z)));assert.ok(Math.abs(r-.004)<1e-10,'diamètre de 8 mm');
      assert.ok(pts.some(v=>Math.abs(v[1]-.00175)<1e-10&&Math.hypot(v[0]-x,v[2]-z)<1e-10),'fond de fente réel');assert.ok(Math.max(...pts.map(v=>v[1]))>.0025,'tête bombée');}}
  }
  assert.ok(total<=(niveau===0?4500:500));assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-12);assert.ok(max[1]<.004&&max[1]>.0025);
  assert.ok(Math.abs(max[0]-min[0]-.066)<1e-10);assert.ok(Math.abs(max[2]-min[2]-.031)<1e-10);return total;
}
test('module autonome, placement et taille',()=>{const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=Math.hypot(.033,.0155));assert.ok(p.placement.pas>=.066);assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons inertes, graines et repli',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const h=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),ref=hash(a.creer(o));a.creer({graine:'intercale',niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);h.push(ref);}assert.equal(new Set(h).size,graines.length);}
  const ref=hash(a.creer());for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),ref);assert.equal(hash(a.creer(null)),ref);assert.equal(hash(a.creer({niveau:'1'})),ref);});
test('indépendance des créations',()=>{const p=charger();for(const niveau of [0,1]){const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);}});
