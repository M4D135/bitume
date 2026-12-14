import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-double-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'bitume','acier',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,v)=>s+v.tri.length,0);
const eps=1e-8;
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},setTimeout:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(options){
    c.options=options;
    try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',c,{timeout:2000});}
    finally{delete c.options;}
  }};
}
// Vérifie chaque composante fermée par incidence orientée et volume signé.
function volumes(piece){
  const aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const ids=new Map();
  function id(p){const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  piece.tri.forEach((tri,i)=>{
    const v=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);
      if(l.length)parents[root(i)]=root(l[0][0]);
      l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()){
    assert.equal(l.length,2,piece.nom+' : arête non fermée');
    assert.equal(l[0][1]+l[1][1],0,piece.nom+' : orientation incohérente');
  }
  const comps=new Map();
  piece.tri.forEach((t,i)=>{
    const k=root(i);
    if(!comps.has(k))comps.set(k,{o:t[0],v:0});
    const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));
    c.v+=dot(a,cross(b,d))/6;
  });
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur positif');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,1.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : aire');
      for(const n of t.slice(3)){
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,p.nom+' : normale unitaire');
        assert.ok(dot(face,n)/aire>eps,p.nom+' : normale extérieure');
      }
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5||Math.abs(v-t[5][i])>1e-5))lisses++;
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
    const n=volumes(p);
    if(p.nom.endsWith('poteaux-h'))assert.equal(n,2);
    if(p.nom.endsWith('entretoises'))assert.equal(n,4);
    if(p.nom.endsWith('boulons'))assert.equal(n,niveau?4:12);
    if(p.nom.includes('-lisse-'))assert.equal(n,1);
  }
  assert.ok(lisses>0);
  assert.ok(total(pieces)<=(niveau?500:3500));
  assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);
  assert.ok(Math.abs(max[1]-.905)<eps);assert.ok(min[2]>-.17&&max[2]<=.22+eps);
  const posts=pieces.find(p=>p.nom.endsWith('poteaux-h'));
  for(const x of [-1,1]){
    const vertices=posts.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[0]-x)<.1);
    assert.ok(vertices.length>0);assert.ok(Math.abs(Math.min(...vertices.map(p=>p[0]))-(x-.063))<eps);
    assert.ok(Math.abs(Math.max(...vertices.map(p=>p[0]))-(x+.063))<eps);
    assert.ok(vertices.some(p=>Math.abs(p[0]-x-.006)<eps&&Math.abs(p[2]-.085)<eps),'âme du H');
  }
}
function bord(p,x){
  const pts=new Set();
  for(const t of p.tri)for(const v of t.slice(0,3))if(v[0]===x)pts.add(JSON.stringify(v.slice(1)));
  return [...pts].sort();
}

test('registre autonome, taille et placement raccordable',()=>{
  const {placement,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);
  assert.ok(placement.rayon>=2&&placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.equal(hash(creer()),hash(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('deux lisses, chacune à double onde ; jonctions exactes entre graines et LOD',()=>{
  const {creer}=charger(),a=creer({graine:46}),b=creer({graine:73,niveau:1});
  for(let i=0;i<2;i++){
    const l=a[i],m=b[i];
    assert.deepEqual(bord(l,-2),bord(l,2));assert.deepEqual(bord(l,2),bord(m,-2));
    const p=bord(l,-2).map(JSON.parse);
    const y=i===0?.750:.405;
    for(const dy of [-.101,.101])assert.ok(p.some(v=>Math.abs(v[0]-y-dy)<eps&&Math.abs(v[1]+.134)<eps));
    assert.ok(p.some(v=>Math.abs(v[0]-y)<eps&&Math.abs(v[1]+.043)<eps));
  }
  assert.ok(total(b)<total(a));
});
test('déterminisme, graines, saisons et vent sans effet sur acier rigide',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
      assert.equal(hash(b.creer(o)),h);assert.equal(hash(a.creer(o)),h);
    }
    assert.equal(variantes.size,graines.length);
  }
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{}])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const niveau of [undefined,null,-1,2,'1',NaN])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau}),b=creer({niveau}),h=hash(b);
    a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);
  }
});
