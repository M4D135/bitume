import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='branche-or-b';
const source=readFileSync(new URL('../src/poste/branche-or-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/branche-or-b.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,354,46,20261214,-17,0x7fffffff,0xffffffff,'érable','automne',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){
  const interdit=n=>()=>{throw Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('timer')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];
}
// Vérifier les arêtes orientées et le volume signé de chaque composante fermée.
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+':'+Math.max(v,w);const e=edges.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,v<w?1:-1]);edges.set(k,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' volume signé positif, reçu '+q.v);
  return comp.size;
}
function verifier(pieces,niveau,saison){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=2);
  let nb=0,feuilles=0,lisse=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-branche-or-b-.+$/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}assert.ok(Math.hypot(v[0],v[2])<=1.55);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale à contre-face');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;
    }
    const n=volumes(p);if(p.nom.includes('-limbe-')){feuilles+=n;assert.equal(p.tri.length,n*(niveau===1?20:40));}
  }
  assert.ok(nb<=(niveau===1?500:3000),String(nb));assert.ok(lisse>0);assert.ok(Math.abs(max[0]-min[0]-2.6)<1e-9);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[1]>.25&&max[1]<1.4);assert.ok(max[2]-min[2]>.2&&max[2]-min[2]<1.8);
  assert.ok(saison==='hiver'?feuilles<10:niveau===0?feuilles===56:feuilles===19);return nb;
}
test('registre isolé, enveloppe, taille, placement et valeurs par défaut',()=>{
  const a=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(typeof a.creer,'function');assert.equal(a.placement.recul.length,2);assert.ok(a.placement.recul[0]>=0&&a.placement.recul[1]>=a.placement.recul[0]);assert.ok(a.placement.souplesse>=0&&a.placement.souplesse<=1);assert.ok(a.placement.pas>0&&a.placement.rayon>=1.3);assert.equal(a.placement.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  const def=hash(a.creer());for(const o of [undefined,null,0,false,{}, {graine:NaN},{graine:Infinity},{niveau:'1'},{saison:'inconnue'},{saison:'__proto__'}])assert.equal(hash(a.creer(o)),def);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, saisons, budget LOD '+niveau,()=>{
  const a=charger();for(const graine of graines)for(const saison of saisons)verifier(a.creer({graine,niveau,saison}),niveau,saison);
});
test('saisons : feuillage distinct, fruits, fleurs et bourgeons',()=>{
  const a=charger();const p=saisons.map(saison=>a.creer({graine:354,saison}));assert.equal(new Set(p.map(hash)).size,4);assert.ok(p[0].some(x=>x.nom.endsWith('fleurs-naissantes')));assert.ok(p[1].some(x=>x.nom.endsWith('samares')));assert.ok(p[2].some(x=>x.nom.endsWith('samares')));assert.ok(p[3].some(x=>x.nom.endsWith('bourgeons')));assert.equal(hash(p[2]),hash(a.creer({graine:354})));
});
test('déterminisme indépendant des appels, des VM, des options et des mutations',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),p=a.creer(o),h=hash(p);hs.push(h);a.creer({graine:'autre',niveau:1-niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);const q=b.creer(o);assert.equal(hash(q),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);assert.deepEqual(o,{graine,niveau,saison:'automne'});}assert.equal(new Set(hs).size,graines.length);}
});
