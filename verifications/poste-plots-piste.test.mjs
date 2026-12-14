import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/plots-piste.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/plots-piste.js'});
const graines=[0,1,94,20261214,-17,0x7fffffff,0xffffffff,'piste','gomme',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['plots-piste','temoin']);
  return {poste:c.BITUME.poste['plots-piste'],creer(o){c.opts=o;try{return vm.runInContext("BITUME.poste['plots-piste'].creer(opts)",c,{timeout:2000});}finally{delete c.opts;}}};
}
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  const sommet=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(sommet);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=aretes.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);aretes.set(k,e);}});
  for(const [k,e] of aretes){assert.equal(e.length,2,piece.nom+' : arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée '+k);}
  const composants=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const q=composants.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of composants.values())assert.ok(v>0,piece.nom+' : volume orienté vers extérieur');
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,5);const noms=new Set();let total=0,lisses=0,bas=Infinity,haut=-Infinity,rayon=0;
  for(const p of pieces){assert.match(p.nom,/^poste-plots-piste-(orange|rouge|jaune|blanc|gomme)$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'plots-piste');assert.ok([17,7.25].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : aire');for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');}if(ns[0].some((x,i)=>Math.abs(x-ns[1][i])>1e-5))lisses++;for(const v of [a,b,c]){bas=Math.min(bas,v[1]);haut=Math.max(haut,v[1]);rayon=Math.max(rayon,Math.hypot(v[0],v[2]));}}
    volumes(p);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(bas)<1e-9);assert.ok(haut>=.76&&haut<=.80);assert.ok(rayon<=1.55);assert.equal(total,niveau===1?296:2576);assert.ok(total<=(niveau===1?300:2600));
  // Les cinq objets occupent des zones distinctes, chacune touche le sol.
  const v=pieces.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
  for(const [x,z,r] of [[-.67,-.29,.29],[.11,.415,.28],[.64,-.33,.16],[-.64,.54,.18],[.80,.79,.14]])assert.ok(v.some(p=>Math.hypot(p[0]-x,p[2]-z)<r&&p[1]<1e-8),'appui au sol');
  return total;
}
test('module autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité, indépendance entre VM et saisons',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}assert.equal(hs.size,graines.length);}});
test('options invalides et tableaux indépendants',()=>{const {creer}=charger(),def=hash(creer());for(const o of [undefined,null,0,false,'piste',{}, {graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),def);for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
