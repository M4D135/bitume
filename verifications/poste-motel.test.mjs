import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/motel.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/motel.js'});
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines=[0,1,146,20261214,-17,0x7fffffff,0xffffffff,'désert',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {c,poste:c.BITUME.poste.motel,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste.motel.creer(o)',c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie chaque composante fermée par arêtes et volume signé.
function volumes(piece){
  const sommets=new Map(),aretes=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);if(!aretes.has(k))aretes.set(k,[]);
    const es=aretes.get(k);if(es.length)parent[root(i)]=root(es[0][0]);es.push([i,u<v?1:-1]);}});
  for(const es of aretes.values()){assert.equal(es.length,2,piece.nom+' : arête fermée');assert.equal(es[0][1]+es[1][1],0,piece.nom+' : orientation');}
  const vs=new Map();piece.tri.forEach((tr,i)=>{const r=root(i);if(!vs.has(r))vs.set(r,{o:tr[0],v:0});const s=vs.get(r),[a,b,c]=tr.slice(0,3).map(p=>sub(p,s.o));s.v+=dot(a,cross(b,c))/6;});
  for(const s of vs.values())assert.ok(s.v>0,piece.nom+' : volume sortant');
}
function verifier(ps,n){
  assert.ok(ps.length>0&&ps.length<=14);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let lisses=0;
  for(const p of ps){assert.match(p.nom,/^poste-motel-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'motel');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(c=>Number.isFinite(c)&&c>=0&&c<=1));assert.ok(p.tri.length);
    for(const tr of p.tri){assert.equal(tr.length,6);for(let i=0;i<6;i++){const a=tr[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=tr,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');for(const v of [na,nb,nc])assert.ok(dot(v,f)/aire>1e-8,p.nom+' : normale sortante');if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;}
    volumes(p);
  }
  assert.ok(compte(ps)<=(n===0?9000:1000));assert.ok(lisses>0);assert.ok(noms.has('poste-motel-neon')&&noms.has('poste-motel-neonClair')&&noms.has('poste-motel-turquoise'));
  assert.ok(Math.abs(max[2]-min[2]-16)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>5.6&&max[1]<5.9);assert.ok(min[0]>=-3.6&&max[0]<=3.4);assert.ok(max[0]-min[0]>6.5);
}
test('motel : registre, placement et source autonome',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['motel','temoin']);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.rayon>=Math.hypot(3.6,8));assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);verifier(creer(),0);
});
for(const n of [0,1])test('motel : volumes, normales, cotes, budget niveau '+n,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau:n}),n);});
test('motel : saisons invariantes, valeurs hors domaine et déterminisme',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),h);}
    assert.equal(new Set(graines.map(graine=>hash(a.creer({graine,niveau}).map(p=>p.tri)))).size,graines.length);
    const h=hash(a.creer({niveau}));for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine,niveau})),h);
  }
  for(const o of [undefined,null,0,false,'motel',{}])assert.equal(hash(a.creer(o)),hash(a.creer()));
  for(const niveau of [null,NaN,Infinity,-1,2,'1'])assert.equal(hash(a.creer({niveau})),hash(a.creer()));
  assert.ok(compte(a.creer({niveau:1}))<compte(a.creer()));
});
test('motel : tableaux indépendants entre créations',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}});
