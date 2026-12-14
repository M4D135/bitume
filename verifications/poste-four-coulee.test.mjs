import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/four-coulee.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/four-coulee.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,150,-17,0x7fffffff,0xffffffff,'forge',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,17,23]);
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')},crypto:{getRandomValues:interdit('crypto')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,creer(options){c.options=options;try{return vm.runInContext("BITUME.poste['four-coulee'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
// Vérifie la fermeture orientée de chaque composante, indépendamment des plis.
function volumes(piece){
  const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' sens '+k);}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k);const [a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of vs.values())assert.ok(q.v>1e-12,piece.nom+' volume positif : '+q.v);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  let count=0,smooth=0,light=0;const names=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-four-coulee-/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,'four-coulee');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);count+=p.tri.length;
    if(p.emissive!==undefined){assert.ok(Number.isFinite(p.emissive)&&p.emissive>0&&p.emissive<=5);assert.match(p.nom,/liquide|incandescent|gouttes/);light++;}
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite),p.nom+' NaN');
      if(j<3)t[j].forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);});else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,p.nom+' normale unitaire');}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=Math.hypot(...n);assert.ok(l>1e-12,p.nom+' triangle dégénéré');
      for(const q of t.slice(3))assert.ok(dot(q,n)/l>1e-8,p.nom+' normale opposée');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))smooth++;
    }volumes(p);
  }
  for(const name of ['acier','refractaire','chassis','liquide','incandescent','scories'])assert.ok(names.has('poste-four-coulee-'+name));
  assert.ok(light>=2&&smooth>0);assert.ok(count<=(niveau===1?800:7000),'budget '+count);
  assert.ok(Math.abs(lo[0]+2.5)<1e-8&&Math.abs(hi[0]-2.5)<1e-8,'longueur 5 m');assert.ok(Math.abs(lo[1])<1e-8&&Math.abs(hi[1]-5)<1e-8,'hauteur 5 m, ancrage y=0');
  assert.ok(lo[2]>=-1.6&&hi[2]<=1.6,'largeur ≤ 3,2 m');return count;
}
test('four-coulee : registre, enveloppe, autonomie, placement et taille',()=>{
  const {c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['four-coulee','temoin']);
  const p=c.BITUME.poste['four-coulee'].placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2*p.rayon&&p.rayon>=Math.hypot(2.5,1.6));assert.equal(p.raccord,0);assert.equal(p.souplesse,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|XMLHttpRequest|Image|require|import|export)\b/);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('four-coulee : géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('four-coulee : déterminisme, saisons sans effet sur la fonte, graines et niveaux',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'});const h=hash(a.creer(o));a.creer({graine:23,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of saisons)assert.equal(hash(a.creer({graine,niveau,saison})),h);hashes.add(h);}assert.equal(hashes.size,graines.length);
  }assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));
});
test('four-coulee : valeurs hors domaine et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());for(const graine of [NaN,Infinity,-Infinity,null,{},[]])assert.equal(hash(creer({graine})),def);for(const niveau of [null,'1',NaN,2,-1])assert.equal(hash(creer({niveau})),def);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
