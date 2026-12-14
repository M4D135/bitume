import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/massettes.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/massettes.js'});
const saisons=['printemps','ete','automne','hiver'];
const graines=[0,1,63,-17,20261214,0xffffffff,'fossé','',NaN,Infinity];
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true},c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['massettes','temoin']);
  return c.BITUME.poste.massettes;
}
function verifier(pieces,niveau,placement,saison){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,minY=Infinity,maxY=-Infinity,maxR=0,lisses=0;
  const noms=new Set();
  for(const p of pieces){
    assert.match(p.nom,/^poste-massettes-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'massettes');assert.ok([27,18.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    const aretes=new Map(),parents=p.tri.map((_,i)=>i),volumes=new Map();
    const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
    for(const [i,t] of p.tri.entries()){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3)){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);maxR=Math.max(maxR,Math.hypot(v[0],v[2]));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle dégénéré');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>0,'normale inversée');}
      if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),k=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
        if(!aretes.has(k))aretes.set(k,[]);const e=aretes.get(k);
        if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,sign]);
      }
    }
    for(const e of aretes.values()){assert.equal(e.length,2,'volume ouvert');assert.equal(e[0][1]+e[1][1],0,'orientation arête');}
    for(const [i,t] of p.tri.entries()){
      const id=racine(i);if(!volumes.has(id))volumes.set(id,{o:t[0],v:0});const q=volumes.get(id),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;
    }
    for(const q of volumes.values())assert.ok(q.v>0,`volume orienté vers l’extérieur: ${p.nom} ${q.v}`);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?300:2800),`budget ${total}`);
  assert.ok(Math.abs(minY)<1e-9,`sol ${minY}`);assert.ok(maxY>=2&&maxY<2.003,`hauteur ${maxY}`);assert.ok(maxR<=placement.rayon,`rayon ${maxR}`);
  assert.ok(noms.has('poste-massettes-quenouille'));assert.ok(noms.has('poste-massettes-tiges'));
  assert.equal(noms.has('poste-massettes-duvet'),saison==='automne'||saison==='hiver');
  return total;
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),r=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(r.recul[0]>=0&&r.recul[1]>=r.recul[0]&&r.pas>0&&r.rayon>0&&r.souplesse>=0&&r.souplesse<=1&&r.raccord===0);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\s*\(|\b(?:fetch|require|document|window|WebSocket|XMLHttpRequest)\b/);
});
for(const niveau of [0,1])test(`maillage niveau ${niveau}, 4 saisons, graines et vent`,()=>{
  const p=charger();for(const saison of saisons)for(const graine of graines)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,p.placement,saison);
});
test('déterminisme, valeurs de repli, variation et isolation des tableaux',()=>{
  const p=charger(),q=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'fossé',niveau,saison:'automne',vent:.4}),attendu=hash(p.creer(o));
    p.creer({graine:10,niveau:1-niveau,saison:'ete'});assert.equal(hash(p.creer(o)),attendu);assert.equal(hash(q.creer(o)),attendu);
    assert.equal(new Set(saisons.map(saison=>hash(p.creer({...o,saison})))).size,4);
    assert.notEqual(hash(p.creer({...o,graine:'autre'})),attendu);assert.notEqual(hash(p.creer({...o,vent:-.4})),attendu);
    const a=p.creer(o),b=p.creer(o);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),attendu);assert.equal(hash(p.creer(o)),attendu);
    assert.equal(hash(p.creer({niveau})),hash(p.creer({niveau,graine:NaN,saison:'inconnue',vent:Infinity})));
    assert.ok(p.creer({niveau:1}).reduce((s,p)=>s+p.tri.length,0)<p.creer({niveau:0}).reduce((s,p)=>s+p.tri.length,0));
  }
  assert.equal(hash(p.creer()),hash(p.creer({})));assert.equal(hash(p.creer(null)),hash(p.creer({})));
});
