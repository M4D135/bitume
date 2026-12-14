import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/voilier.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/voilier.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,7.375,16,17,18.125,26,29.125]);
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin','voilier']);
  return {poste:c.BITUME.poste.voilier,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste.voilier.creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const vertex=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,i)=>{const ids=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' : volume extérieur');
}
const piece=(p,k)=>p.find(x=>x.nom==='poste-voilier-'+k);
function cotes(p){const v=p.tri.flatMap(t=>t.slice(0,3));return [0,1,2].map(i=>[Math.min(...v.map(x=>x[i])),Math.max(...v.map(x=>x[i]))]);}
function verifier(ps,niveau,roulis){
  assert.ok(ps.length>0&&ps.length<=14);let total=0,lisses=0;const noms=new Set();
  for(const p of ps){assert.match(p.nom,/^poste-voilier-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'voilier');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...f)>1e-12,p.nom+' : triangle dégénéré');for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)>0,p.nom+' : normale extérieure');}if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.ok(total<=(niveau===1?900:8000));assert.ok(lisses>0);
  for(const k of ['coque','carene','filet','pont','rouf','vitres','inox','voiles','toile','cordage','bouee'])assert.ok(piece(ps,k),k);
  const [[xmin,xmax],,[zmin,zmax]]=cotes(piece(ps,'coque'));assert.ok(Math.abs(xmax-xmin-9)<1e-8);
  if(roulis===0){assert.ok(Math.abs(zmax-zmin-3.06)<.05);assert.equal(cotes(piece(ps,'carene'))[1][0],0);assert.ok(cotes(piece(ps,'inox'))[1][1]>11);}
  return total;
}
test('voilier : autonomie, placement et taille du module',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=4.5);assert.equal(p.raccord,0);assert.ok(p.souplesse>=0&&p.souplesse<=1);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('voilier : cotes, normales, volumes, budgets LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,137,-17,0xffffffff,'mouillage'])for(const roulis of [0,-.35,.35])verifier(creer({graine,niveau,roulis}),niveau,roulis);
});
test('voilier : roulis rigide, normales tournées et bouée fixe',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),r=.27,b=creer({niveau,roulis:r});for(const k of ['coque','carene','inox','voiles','toile']){const x=piece(a,k),y=piece(b,k);const len=k==='inox'?x.tri.length-(niveau===1?8:28):x.tri.length;for(let i=0;i<len;i++)for(let j=0;j<6;j++){const v=x.tri[i][j],pivot=j<3?1.42:0,expected=[v[0],(v[1]-pivot)*Math.cos(r)-v[2]*Math.sin(r)+pivot,(v[1]-pivot)*Math.sin(r)+v[2]*Math.cos(r)];assert.ok(Math.hypot(...sub(expected,y.tri[i][j]))<1e-9);}}
  assert.equal(hash(piece(a,'bouee')),hash(piece(b,'bouee')));assert.notEqual(hash(piece(a,'cordage')),hash(piece(b,'cordage')));assert.equal(hash(creer({niveau,roulis:100})),hash(creer({niveau,roulis:.35})));}
});
test('voilier : graines, saisons non végétales, entrées invalides et déterminisme',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({niveau,graine:'sloop',roulis:.12});const h=hash(a.creer(o));a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);assert.notEqual(hash(a.creer({...o,graine:'autre'})),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison})),h);for(const roulis of [NaN,Infinity,-Infinity,null,'0.2'])assert.equal(hash(a.creer({niveau,roulis})),hash(a.creer({niveau})));}
  for(const o of [null,false,'voilier',0])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('voilier : indépendance des tableaux et baisse du coût LOD',()=>{
  const {creer}=charger(),a=creer(),b=creer();const h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer()),h);assert.ok(creer({niveau:1}).reduce((n,p)=>n+p.tri.length,0)<b.reduce((n,p)=>n+p.tri.length,0));
});
