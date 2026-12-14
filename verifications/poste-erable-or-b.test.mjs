import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='erable-or-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const graines=[0,1,46,99,20261214,-17,0x7fffffff,0xffffffff,'érable',''];
const saisons=['printemps','ete','automne','hiver'];
const budgets=[14000,3000,500];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
// Vérifie chaque arête orientée, puis le volume de chaque composante fermée.
function ferme(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of piece.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[0,0,i]);const e=edges.get(k);e[0]++;e[1]+=sens;parents[root(i)]=root(e[2]);
    }
  }
  for(const [n,s] of edges.values()){assert.equal(n,2,piece.nom+' arête fermée');assert.equal(s,0,piece.nom+' orientation');}
  const volumes=new Map();
  for(const [i,t] of piece.tri.entries()){
    const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const e=volumes.get(k);
    const [a,b,c]=t.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;
  }
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' volume positif');
}
function verifier(p,niveau,saison,placement){
  assert.ok(p.length&&p.length<=14);assert.ok(count(p)<=budgets[niveau],`budget ${niveau}: ${count(p)}`);
  assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
  assert.ok(p.some(x=>x.nom.includes('tronc')&&x.mat===26));
  assert.equal(p.some(x=>x.mat===27),saison!=='hiver');
  let min=Infinity,max=-Infinity,rad=0,lisses=0;
  for(const x of p){
    assert.match(x.nom,/^poste-erable-or-b-.+$/);assert.equal(x.groupe,nom);
    assert.ok([26,27].includes(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(x.tri.length);
    for(const t of x.tri){
      assert.equal(t.length,6);for(const q of t){assert.equal(q.length,3);assert.ok(q.every(Number.isFinite));}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const q of t.slice(0,3)){min=Math.min(min,q[1]);max=Math.max(max,q[1]);rad=Math.max(rad,Math.hypot(q[0],q[2]));}
      for(const q of t.slice(3)){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6,'normale unitaire');assert.ok(dot(q,f)/aire>1e-8,'normale extérieure');}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    ferme(x);
  }
  assert.ok(Math.abs(min)<1e-8,`sol ${min}`);assert.ok(max>=13.95&&max<=14.2,`hauteur ${max}`);
  assert.ok(rad<=placement.rayon,`rayon ${rad}`);assert.ok(lisses>0);
}
test('module autonome, taille et placement',()=>{
  const a=charger();assert.equal(typeof a.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(a.placement.recul[0]>=0&&a.placement.recul[1]>=a.placement.recul[0]);
  assert.ok(a.placement.pas>0&&a.placement.rayon>0);assert.ok(a.placement.souplesse>=0&&a.placement.souplesse<=1);assert.equal(a.placement.raccord,0);
  assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g,''),/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\.random/);
});
for(const niveau of [0,1,2])test('géométrie, volumes, normales, cotes et saisons LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,niveau,saison}),niveau,saison,a.placement);
  verifier(a.creer({graine:46,niveau,vent:1}),niveau,'automne',a.placement);
});
test('saisons : même charpente, pigments et reproduction distincts',()=>{
  const a=charger();for(const niveau of [0,1,2]){
    const p=saisons.map(saison=>a.creer({graine:46,niveau,saison}));
    assert.equal(new Set(p.map(x=>hash(x.filter(q=>q.mat===26)))).size,1);
    assert.equal(new Set(p.map(hash)).size,4);
    if(niveau<2){assert.ok(p[0].some(q=>q.nom.endsWith('fleurs')));assert.ok(p[1].some(q=>q.nom.endsWith('samares')));}
  }
});
test('déterminisme, diversité, indépendance et réduction LOD',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const signatures=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const p=a.creer(o),h=hash(p);signatures.push(h);a.creer({graine:29,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=999;assert.equal(hash(a.creer(o)),h);}
    assert.equal(new Set(signatures).size,graines.length);
  }
  for(const graine of graines){const n=[0,1,2].map(niveau=>count(a.creer({graine,niveau})));assert.ok(n[0]>n[1]&&n[1]>n[2]);}
  const h=hash(a.creer());for(const o of [null,{},'x',{graine:NaN},{niveau:NaN},{saison:'x'}])assert.equal(hash(a.creer(o)),h);
  assert.notEqual(hash(a.creer({vent:1})),h);
});
