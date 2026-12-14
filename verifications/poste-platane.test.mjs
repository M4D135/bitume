import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/platane.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/platane.js'});
const graines=[0,1,83,20261214,-17,0xffffffff,'route-des-platanes',''];
const saisons=['printemps','ete','automne','hiver'],budgets=[14000,3000,500];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['platane','temoin']);
  return c.BITUME.poste.platane;}
// L'écorce partage des arêtes entre plusieurs pièces-matières : vérifier la
// fermeture et l'orientation des composantes sur l'ensemble du maillage.
function volumes(pieces){const pts=new Map(),edges=new Map(),parents=[],tris=[];
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!pts.has(key))pts.set(key,pts.size);return pts.get(key);};
  for(const piece of pieces)for(const tri of piece.tri){const i=tris.length;tris.push(tri);parents.push(i);
    const ids=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(key))edges.set(key,[]);const v=edges.get(key);if(v.length)parents[root(i)]=root(v[0].i);v.push({i,sens});}}
  for(const v of edges.values()){assert.equal(v.length,2,'arête fermée');assert.equal(v[0].sens+v[1].sens,0,'orientation cohérente');}
  const composants=new Map();tris.forEach((tri,i)=>{const r=root(i);if(!composants.has(r))composants.set(r,{origine:tri[0],v:0});const c=composants.get(r);
    const [a,b,d]=tri.slice(0,3).map(p=>sub(p,c.origine));c.v+=dot(a,cross(b,d))/6;});
  for(const c of composants.values())assert.ok(c.v>0,'volume orienté vers extérieur '+c.v);}
function verifier(p,niveau,saison,placement,contexte){assert.ok(Array.isArray(p)&&p.length>0&&p.length<=14,contexte);
  assert.ok(count(p)<=budgets[niveau],contexte+' budget '+count(p));
  const noms=new Set();let minY=Infinity,maxY=-Infinity,r=0,lisse=false;
  for(const piece of p){assert.match(piece.nom,/^poste-platane-/);assert.ok(!noms.has(piece.nom));noms.add(piece.nom);
    assert.equal(piece.groupe,'platane');assert.ok([26,27].includes(piece.mat));assert.equal(piece.couleur.length,3);assert.ok(piece.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(piece.tri.length>0);
    for(const t of piece.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite),contexte+' NaN');
      if(j<3){minY=Math.min(minY,t[j][1]);maxY=Math.max(maxY,t[j][1]);r=Math.max(r,Math.hypot(t[j][0],t[j][2]));}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6,'normale unitaire');}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,'triangle dégénéré');
      for(let j=3;j<6;j++)assert.ok(dot(face,t[j])/aire>1e-8,'normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisse=true;}}
  assert.equal(minY,0);assert.ok(maxY>=14.8&&maxY<=16.01,contexte+' hauteur '+maxY);
  assert.ok(r>=5&&r<=placement.rayon,contexte+' rayon '+r);assert.ok(lisse);assert.ok([...noms].some(n=>n.includes('tronc')));
  assert.equal([...noms].some(n=>n.includes('feuille')),saison!=='hiver');assert.ok([...noms].some(n=>n.includes(saison==='printemps'?'fleurs':'boules')));
}
test('platane : autonomie, registre et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source)<=14000);
  const c=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(c,/\b(?:document|window|fetch|Date|Image|require|importScripts|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random\b/);
  assert.equal(typeof p.creer,'function');assert.equal(p.placement.recul.length,2);assert.ok(p.placement.recul[0]>=0&&p.placement.recul[1]>=p.placement.recul[0]);assert.ok(p.placement.pas>0&&p.placement.rayon>0);assert.ok(p.placement.souplesse>=0&&p.placement.souplesse<=1);assert.equal(p.placement.raccord,0);
  assert.equal(hash(p.creer()),hash(p.creer({graine:83,niveau:0,saison:'automne',vent:0})));});
for(const niveau of [0,1,2])test('platane : cotes, normales, saisons et budget LOD '+niveau,()=>{const p=charger();
  for(const graine of graines)for(const saison of saisons){const options={graine,niveau,saison,vent:graine===1?1:graine===-17?-1:0};verifier(p.creer(options),niveau,saison,p.placement,JSON.stringify(options));}});
test('platane : fermeture et orientation des volumes',()=>{const p=charger();for(const niveau of [0,1,2])for(const saison of ['ete','hiver'])volumes(p.creer({graine:83,niveau,saison,vent:.65}));});
test('platane : déterminisme, saisons, vent et réduction des LOD',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){
  const o=Object.freeze({graine:'route',niveau,saison:'ete',vent:.4}),expected=hash(a.creer(o));a.creer({graine:12,niveau:2,saison:'hiver'});assert.equal(hash(a.creer(o)),expected);assert.equal(hash(b.creer(o)),expected);
  assert.notEqual(hash(a.creer({...o,graine:'autre'})),expected);assert.notEqual(hash(a.creer({...o,vent:-.4})),expected);
  assert.equal(new Set(saisons.map(saison=>hash(a.creer({...o,saison})))).size,4);
  const x=a.creer(o);x[0].couleur[0]=99;x[0].tri[0][0][0]=99;assert.equal(hash(a.creer(o)),expected);}
  for(const saison of saisons){const c=[0,1,2].map(niveau=>count(a.creer({niveau,saison})));assert.ok(c[0]>c[1]&&c[1]>c[2]);}});
test('platane : valeurs invalides repli déterministe',()=>{const p=charger(),def=hash(p.creer());for(const o of [null,false,0,'platane',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:NaN},{niveau:'2'},{niveau:-1},{saison:'inconnue'},{vent:NaN},{vent:Infinity}])assert.equal(hash(p.creer(o)),def);});
