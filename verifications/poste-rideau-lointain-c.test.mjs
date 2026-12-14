import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rideau-lointain-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,466,20261214,-17,0xffffffff,'lisière',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=v[k],b=v[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const vs=new Map();
  piece.tri.forEach((tri,i)=>{
    const r=root(i);if(!vs.has(r))vs.set(r,{origine:tri[0],v:0});
    const q=vs.get(r),[a,b,c]=tri.slice(0,3).map(p=>sub(p,q.origine));q.v+=dot(a,cross(b,c))/6;
  });
  for(const q of vs.values())assert.ok(q.v>0,'volume orienté vers extérieur');
  return vs.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,troncs=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set(),plans=[];
  for(const p of pieces){
    assert.match(p.nom,/^poste-rideau-lointain-c-plan-[123]-(tronc|feuille-[012])$/);
    assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-10);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const n=volumes(p);
    if(p.mat===26){troncs+=n;const pieds=p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[1]===0);assert.ok(pieds.length);plans.push(pieds.reduce((s,v)=>s+v[2],0)/pieds.length);}
  }
  assert.ok(total<=(niveau===1?500:3500),'budget '+total);assert.ok(lisses>0&&troncs>=31);
  assert.equal(plans.length,3);assert.ok(plans[1]-plans[0]>2.5&&plans[2]-plans[1]>2.5);
  assert.ok(Math.abs(min[0]+15)<.02&&Math.abs(max[0]-15)<.02,'longueur '+min[0]+' '+max[0]);
  assert.equal(min[1],0);assert.ok(Math.abs(max[1]-14)<1e-8,'hauteur '+max[1]);
  assert.ok(max[2]-min[2]>8&&max[2]-min[2]<13,'épaisseur des trois plans');
  return total;
}
test('enveloppe autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);const p=charger();
  assert.ok(p.placement.recul[0]<=80&&p.placement.recul[1]>=80);assert.equal(p.placement.pas,30);assert.equal(p.placement.raccord,30);
  assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1&&p.placement.rayon>=15);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|WebSocket|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et saisons niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison,vent:.7}),niveau);
});
test('déterminisme, valeurs invalides et vent',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau,saison:'automne',vent:.5}),h=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});
    assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,vent:-.5})),h);
  }
  assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,niveau:NaN,saison:'inconnue',vent:Infinity})));
  for(const niveau of [0,1])assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau})))).size,graines.length);
});
test('saisons effectives, défeuillaison hivernale, réduction LOD et absence de partage mutable',()=>{
  const p=charger(),compter=a=>a.reduce((n,x)=>n+x.tri.length,0);
  for(const niveau of [0,1]){
    const v=saisons.map(saison=>p.creer({graine:466,niveau,saison}));assert.equal(new Set(v.map(hash)).size,4);
    assert.ok(compter(v[3].filter(x=>x.mat===27))<compter(v[2].filter(x=>x.mat===27)));
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
  }
  assert.ok(compter(p.creer({niveau:1}))<compter(p.creer({niveau:0})));
});
