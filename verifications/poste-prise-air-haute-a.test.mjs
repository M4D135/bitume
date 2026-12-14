import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-air-haute-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger() {
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
function volumes(piece) {
  const edges=new Map(), ids=new Map(), parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  for(const [i,t] of piece.tri.entries()) {
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++) {
      const a=v[j],b=v[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()) {assert.equal(e.length,2,piece.nom);assert.equal(e[0][1]+e[1][1],0,piece.nom);}
  const vols=new Map();
  for(const [i,[a,b,c]] of piece.tri.entries()) {
    const r=root(i);if(!vols.has(r))vols.set(r,{origine:a,v:0});
    const o=vols.get(r);o.v+=dot(sub(a,o.origine),cross(sub(b,o.origine),sub(c,o.origine)))/6;
  }
  for(const {v} of vols.values())assert.ok(v>0,piece.nom+' : volume extérieur');
}
function verifier(pieces,niveau) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  let total=0,lisses=0;
  for(const p of pieces) {
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.125,17,1.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const [a,b,c,...ns]=t, n=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : aire');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
    }
    volumes(p);
  }
  assert.ok(total<=(niveau===0?3000:450));assert.ok(lisses>0);
  assert.equal(total,niveau===0?2944:448);
  assert.ok(Math.abs(max[0]-min[0]-.5)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.24&&max[1]<.28);
  assert.ok(max[2]-min[2]>.22&&max[2]-min[2]<.25);
  assert.ok(pieces.some(p=>p.mat===7.125)&&pieces.some(p=>p.mat===7));
  return total;
}
// Coupe de la bouche à x=.24 : aucun triangle ne doit fermer le passage central.
// Idem à la sortie x=-.245. Les deux ouvertures restent réellement creuses.
function verifierPassage(pieces,x,y,r) {
  let sections=0;
  for(const p of pieces)for(const t of p.tri) {
    const intersections=[];
    for(let i=0;i<3;i++) {
      const a=t[i],b=t[(i+1)%3];
      if((a[0]<x&&b[0]>x)||(a[0]>x&&b[0]<x)) {
        const u=(x-a[0])/(b[0]-a[0]);intersections.push([a[1]+u*(b[1]-a[1])-y,a[2]+u*(b[2]-a[2])]);
      }
    }
    if(intersections.length===2) {
      sections++;
      const [a,b]=intersections,d=sub(b,a),u=Math.max(0,Math.min(1,-dot(a,d)/dot(d,d)));
      assert.ok(Math.hypot(a[0]+u*d[0],a[1]+u*d[1])>r,'passage obstrué');
    }
  }
  assert.ok(sections>0);
}
test('module autonome, taille et placement',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const pl=p.placement;assert.equal(pl.recul.length,2);assert.ok(pl.recul.every(Number.isFinite));
  assert.ok(pl.pas>0&&pl.rayon>=.25&&pl.souplesse===0&&pl.raccord===0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random\b|\bimport\s*(?:\(|['"{*])|\bexport\s/);
});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger().creer({niveau});verifier(p,niveau);
  verifierPassage(p,.24,.174,.064);verifierPassage(p,-.245,.074,.032);
});
test('déterminisme, saisons et entrées hors domaine',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const attendu=hash(a.creer({niveau}));
    for(const graine of [0,1,46,-17,0xffffffff,'carbone',NaN,Infinity,null])for(const saison of ['printemps','ete','automne','hiver',null]) {
      const options=Object.freeze({niveau,graine,saison,vent:NaN});
      assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    }
  }
  for(const o of [undefined,null,NaN,{},'1',{niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const a=charger(),p=a.creer(),q=a.creer(),h=hash(q);
  p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;p[0].couleur[0]=42;
  assert.equal(hash(q),h);assert.equal(hash(a.creer()),h);
});
