import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='portique-depart-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,-17,611,20261214,0xffffffff,'piste',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');}, math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({ok:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  return contexte.BITUME.poste[nom];
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),dir=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,dir]);
  }});
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' : volume extérieur');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,feux=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();
  for(const p of pieces){assert.equal(p.groupe,nom);assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12);
      for(const v of t.slice(3))assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const comps=volumes(p);if(p.nom.endsWith('-lentilles'))feux=comps;
  }
  assert.ok(total<=(niveau===1?800:5500));assert.ok(lisses>0);assert.equal(feux,5);
  assert.ok(names.has('poste-'+nom+'-cables'));assert.ok(names.has('poste-'+nom+'-poussiere'));
  assert.ok(Math.abs(max[2]-min[2]-14)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>6&&max[1]<6.3);
  assert.ok(max[0]-min[0]<=1.31);assert.ok(min[2]>=-7&&max[2]<=7);
  return total;
}
test('enveloppe autonome, placement et taille',()=>{const p=charger(),m=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(m.recul.length,2);assert.ok(m.recul[0]<=m.recul[1]&&m.pas>0&&m.rayon>=7&&m.raccord===0&&m.souplesse===0);assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\bDate\s*\(/);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes, cinq feux et budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur acier et graines distinctes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const opts=Object.freeze({graine:611,niveau});const ref=hash(a.creer(opts));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison,vent:.9})),ref);assert.notEqual(hash(a.creer({graine:17,niveau})),ref);assert.equal(hash(b.creer(opts)),ref);assert.equal(hash(a.creer(opts)),ref);assert.equal(hash(a.creer({graine:NaN,niveau})),hash(a.creer({niveau})));}});
test('LOD réduit et aucune donnée mutable partagée',()=>{const p=charger();const a=p.creer(),b=p.creer();const h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);assert.ok(verifier(p.creer({niveau:1}),1)<verifier(b,0));});
