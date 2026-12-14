import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pneu-avant-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pneu-avant-d.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.equal(c.BITUME.temoin,temoin);
  return c.BITUME.poste['pneu-avant-d'];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function vertex(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{
    const ids=t.slice(0,3).map(vertex);
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sign=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
      if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête ouverte');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const v=new Map();
  piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],sum:0});const e=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,e.o));e.sum+=dot(a,cross(b,c))/6;});
  for(const e of v.values())assert.ok(e.sum>0,piece.nom+' : volume négatif');
  return v.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();let nb=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-pneu-avant-d-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'pneu-avant-d');assert.equal(p.mat,7.25);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);
    nb+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12);
      for(let j=0;j<3;j++){
        const a=t[j];for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k]);max[k]=Math.max(max[k],a[k]);}
        assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-9);assert.ok(dot(f,t[j+3])>=-1e-12,p.nom+' : normale retournée');
        assert.ok(Math.hypot(a[0],a[1]-.31)<=.310000001);assert.ok(Math.abs(a[2])<=.170000001);
      }
    }
    const n=volumes(p);if(p.nom.endsWith('carcasse'))assert.equal(n,1);
  }
  assert.equal(nb,niveau===1?864:5424);assert.ok(nb<=(niveau===1?900:5500));
  for(const [a,b] of [[min[0],-.31],[max[0],.31],[min[1],0],[max[1],.62],[min[2],-.17],[max[2],.17]])assert.ok(Math.abs(a-b)<1e-9,'cote '+a+' / '+b);
  assert.ok(names.has('poste-pneu-avant-d-gomme'));assert.ok(names.has('poste-pneu-avant-d-arrachement'));
}
test('enveloppe, taille, placement',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/Math\.random|\bDate\b|\bdocument\b|\bfetch\b/);
  const p=charger().placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=.31);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
});
test('budgets, cotes, normales, volumes, NaN',()=>{
  const p=charger();for(const graine of [0,1,584,20261214,-17,0xffffffff,'slick',NaN,Infinity,''])for(const niveau of [0,1])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, niveaux et valeurs par défaut',()=>{
  const p=charger(),q=charger();
  for(const niveau of [0,1]){
    const o={graine:584,niveau},h=hash(p.creer(o));assert.equal(h,hash(q.creer(o)));assert.notEqual(h,hash(p.creer({...o,graine:585})));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(h,hash(p.creer({...o,saison,vent:.9})));
  }
  assert.equal(hash(p.creer()),hash(p.creer(null)));assert.equal(hash(p.creer({niveau:2})),hash(p.creer({niveau:0})));
});
