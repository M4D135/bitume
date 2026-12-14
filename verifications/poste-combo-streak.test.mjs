import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/combo-streak.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const total=p=>p.reduce((s,x)=>s+x.tri.length,0);
const matieres=new Set([1.125,7,7.375,17]);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,BITUME:{poste:{temoin},temoin}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['combo-streak','temoin']);
  return c.BITUME.poste['combo-streak'];
}
function verifier(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  let lisses=0;
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
    assert.ok(aire>1e-12,piece.nom+' : triangle dégénéré');
    for(const n of t.slice(3)){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      assert.ok(dot(face,n)/aire>1e-8,piece.nom+' : normale inversée');
    }
    if(t[3].some((v,k)=>Math.abs(v-t[4][k])>1e-6))lisses++;
    const ids=t.slice(0,3).map(v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);});
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(key))edges.set(key,[]);
      const e=edges.get(key);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : volume ouvert');assert.equal(e[0][1]+e[1][1],0);}
  const volumes=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume inversé');
  return lisses;
}
function cotes(tri){const p=tri.flatMap(t=>t.slice(0,3));return [0,1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))]);}
for(const niveau of [0,1])test('géométrie LOD '+niveau+' : 10 chiffres et 3 à 5 étoiles',()=>{
  const api=charger();let maxi=0;
  for(let combo=0;combo<10;combo++)for(let etoiles=3;etoiles<=5;etoiles++){
    const p=api.creer({niveau,combo,etoiles});assert.ok(p.length<=14);assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
    let lisses=0;
    for(const x of p){assert.match(x.nom,/^poste-combo-streak-/);assert.equal(x.groupe,'combo-streak');assert.ok(matieres.has(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));lisses+=verifier(x);}
    assert.ok(lisses>0);const n=total(p);maxi=Math.max(maxi,n);assert.ok(n<=(niveau===0?2400:300));
    const [[xmin,xmax],[ymin,ymax],[zmin,zmax]]=cotes(p.flatMap(x=>x.tri));
    assert.ok(xmin>=-.01600001&&xmax<=.011);assert.ok(Math.abs(ymin)<1e-8&&ymax<=.04400001);assert.ok(zmin>=-.02500001&&zmax<=.02500001);
    const chiffre=p.find(x=>x.nom.endsWith('-chiffre'));const [, [a,b]]=cotes(chiffre.tri);assert.ok(Math.abs(b-a-.025)<1e-8,'chiffre 25 mm');
    const stars=p.find(x=>x.nom.endsWith('-etoiles'));assert.equal(stars.tri.length,etoiles*(niveau===0?120:20));
  }
  assert.equal(maxi,niveau===0?1592:284);
});
test('décroissance de saturation et géométrie inchangée',()=>{
  const api=charger();for(const niveau of [0,1]){
    const p=[0,.25,.5,.75,1].map(decay=>api.creer({niveau,decay}));
    for(const q of p)assert.equal(hash(q.map(x=>x.tri)),hash(p[0].map(x=>x.tri)));
    for(const id of ['chiffre','etoiles']){
      let prev=Infinity,lum;
      for(const q of p){const c=q.find(x=>x.nom.endsWith('-'+id)).couleur,s=Math.max(...c)-Math.min(...c),l=dot(c,[.2126,.7152,.0722]);assert.ok(s<prev);if(lum!==undefined)assert.ok(Math.abs(l-lum)<1e-12);prev=s;lum=l;}
      assert.ok(prev<1e-12);
    }
  }
});
test('déterminisme, saisons neutres, options invalides et autonomie',()=>{
  const a=charger(),b=charger(),p=a.placement;assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(p.rayon>=.03&&p.pas>0);
  const def=hash(a.creer());for(const o of [null,undefined,NaN,false,{}, {combo:NaN,etoiles:Infinity,decay:NaN,niveau:'1'}])assert.equal(hash(a.creer(o)),def);
  for(const niveau of [0,1])for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-7,'bitume',NaN]){
    const o=Object.freeze({niveau,saison,graine,combo:17,etoiles:4,decay:.35});const h=hash(a.creer(o));a.creer({combo:2});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.equal(h,hash(a.creer({niveau,combo:7,etoiles:4,decay:.35})));
  }
  const x=a.creer(),y=a.creer(),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\/[^\n]*/g,'');assert.doesNotMatch(code,/Math\.random|\b(?:Date|document|window|fetch|Image|require)\b/);
});
