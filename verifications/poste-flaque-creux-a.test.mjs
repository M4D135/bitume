import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='flaque-creux-a';
const source=readFileSync(new URL('../src/poste/flaque-creux-a.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,295,20261214,0xffffffff,0x7fffffff,'pluie',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map();let volume=0;
  for(const [a,b,c] of piece.tri){
    volume+=dot(a,cross(b,c))/6;
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      const x=JSON.stringify(p),y=JSON.stringify(q),k=x<y?x+'|'+y:y+'|'+x;
      const [count,sens]=edges.get(k)||[0,0];edges.set(k,[count+1,sens+(x<y?1:-1)]);
    }
  }
  for(const e of edges.values())assert.deepEqual(e,[2,0],piece.nom+' : arête fermée orientée');
  assert.ok(volume>0,piece.nom+' : volume positif');
}
function verifier(pieces,niveau,rayon){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set();let total=0,lisses=0,hautEau=0,grainEmerge=0;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const p of pieces){
    assert.match(p.nom,/^poste-flaque-creux-a-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,16,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n);
      assert.ok(area>1e-12,p.nom+' : aire');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(n,v)/area>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const [x,y,z] of [a,b,c]){
        assert.ok(Math.hypot(x,z)<=rayon+1e-8,'rayon');minY=Math.min(minY,y);maxY=Math.max(maxY,y);
        if(p.nom.endsWith('-eau')&&y===.012){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
      }
      if(p.nom.endsWith('-eau')&&n[1]/area>.999999){hautEau++;for(const v of [a,b,c])assert.equal(v[1],.012);for(const v of ns)assert.deepEqual(Array.from(v),[0,1,0]);}
      if(p.mat===23&&[a,b,c].some(v=>v[1]>.012))grainEmerge++;
    }
    volumes(p);
  }
  assert.equal(total,niveau===1?300:1896);
  assert.ok(total<=(niveau===1?300:2000));assert.ok(lisses>0&&hautEau>0&&grainEmerge>0);
  assert.ok(Math.abs(maxX-minX-1.6)<1e-8,'longueur de la nappe');
  assert.ok(maxZ-minZ>.55&&maxZ-minZ<1.1,'largeur de la nappe');
  assert.ok(minY>=-.019&&maxY<.04,'profondeur et relief');
  return total;
}
test('module autonome, placement et limite de taille',()=>{
  const p=charger(),m=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(m.recul[0]>=0&&m.recul[1]>=m.recul[0]);assert.ok(m.pas>2*m.rayon);
  assert.equal(m.souplesse,0);assert.equal(m.raccord,0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau,p.placement.rayon);
});
test('déterminisme, saisons minérales et repli des entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variants=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));variants.add(h);
      a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({graine,niveau,saison})),h);
    }
    assert.equal(variants.size,graines.length);
  }
  const h=hash(a.creer());for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const niveau of [null,NaN,2,-1,'1'])assert.equal(hash(a.creer({niveau})),h);
});
test('créations indépendantes et niveau simplifié',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
  assert.ok(p.creer({niveau:1}).reduce((s,v)=>s+v.tri.length,0)<p.creer().reduce((s,v)=>s+v.tri.length,0));
});
