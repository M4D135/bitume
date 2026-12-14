import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='flaque-creux-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,481,20261214,-17,0x7fffffff,0xffffffff,'bitume','pluie',''];
const saisons=['printemps','ete','automne','hiver'];
function charger() {
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,window:undefined,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},setTimeout:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const p=c.BITUME.poste[nom];
  return {placement:p.placement,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece) {
  const edges=new Map(), points=new Map(), parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);};
  piece.tri.forEach((tri,i)=>{
    const ids=tri.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' volume fermé');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vs=new Map();
  piece.tri.forEach((tri,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:tri[0],v:0});const q=vs.get(k);
    const [a,b,c]=tri.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>0,piece.nom+' volume positif');
  return vs.size;
}
function verifier(pieces,niveau,placement) {
  const noms=new Set(),mats=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,grains=0;
  assert.ok(Array.isArray(pieces)&&pieces.length===6);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,17,23].includes(p.mat));mats.add(p.mat);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
          assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8);}
        else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);
      }
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n);
      assert.ok(d>1e-12,p.nom+' triangle non dégénéré');
      for(const v of ns)assert.ok(dot(v,n)/d>1e-8,p.nom+' normale sortante');
      if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;
    }
    const count=volumes(p);if(p.mat===23)grains+=count;
  }
  assert.equal(mats.size,3);assert.ok(lisses>0);
  assert.equal(total,niveau===0?1928:300);assert.ok(total<=(niveau===0?2000:300));
  assert.equal(grains,niveau===0?31:7);
  assert.equal(min[1],0);assert.ok(max[1]>.010&&max[1]<.030);
  const eau=pieces.find(p=>p.nom.endsWith('-eau')),humide=pieces.find(p=>p.nom.endsWith('-humide'));
  const surface=eau.tri.filter(t=>t.slice(3).every(n=>n[1]>.999999));
  assert.equal(surface.length,niveau===0?48:12);
  const pts=surface.flatMap(t=>t.slice(0,3));
  assert.ok(pts.every(p=>p[1]===.0042),'plan d’eau horizontal');
  const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-1.6)<1e-9);
  assert.ok(Math.max(...zs)-Math.min(...zs)>.65&&Math.max(...zs)-Math.min(...zs)<1.2);
  assert.ok(humide.tri.some(t=>t.slice(0,3).some(p=>p[1]===.0007)),'fond du creux sous eau');
  assert.ok(humide.tri.some(t=>t.slice(0,3).some(p=>p[1]>.010)),'lèvre surélevée');
  assert.ok(pieces.filter(p=>p.mat===23).every(p=>p.tri.some(t=>t.slice(0,3).some(v=>v[1]>.0042))),'granulats émergents');
}
test('module autonome, taille et placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s|\bexport\s/);
  const {placement,creer}=charger();assert.deepEqual(Object.keys(placement).sort(),['pas','raccord','rayon','recul','souplesse']);
  assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);
  assert.ok(placement.pas>0&&placement.rayon>0);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  verifier(creer(),0,placement);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,placement);
});
test('déterminisme, diversité, saisons stables (pas une plante)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison})),h);
      assert.equal(hash(a.creer({graine,niveau})),h);
    }assert.equal(hashes.size,graines.length);
  }
});
test('défauts, entrées non finies et absence de partage mutable',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,false,0,'',{}])assert.equal(hash(creer(o)),h);
  for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),h);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
