import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pompe-air.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pompe-air.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'compresseur','',NaN];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche=(a,b)=>Math.abs(a-b)<1e-8;
function charger(){
  const interdit=nom=>()=>{throw new Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['pompe-air','temoin']);
  return {poste:contexte.BITUME.poste['pompe-air'],creer(options){
    contexte.options=options;try{return vm.runInContext('BITUME.poste["pompe-air"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}
  }};
}
// Chaque composante fermee doit posseder deux demi-aretes opposees et un volume positif.
function verifierVolumes(piece){
  const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arete '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' sens');}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!volumes.has(r))volumes.set(r,{o:t[0],v:0});
    const c=volumes.get(r),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of volumes.values())assert.ok(c.v>1e-13,piece.nom+' volume '+c.v);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-pompe-air-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'pompe-air');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite),p.nom+' NaN');
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);}}
      else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6,p.nom+' normale unitaire');
    }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' triangle non degenere');for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale exterieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }verifierVolumes(p);
  }
  assert.equal(total,niveau===0?3192:400);assert.ok(total<=(niveau===0?3200:400));assert.ok(lisses>0);
  assert.ok(proche(min[0],-.15)&&proche(max[0],.15)&&proche(min[1],0));
  assert.ok(max[1]>=.19&&max[1]<=.21&&min[2]>=-.101&&max[2]<=.12);
  for(const nom of ['carter','flasques','poulie','courroie','ouies','support'])assert.ok(noms.has('poste-pompe-air-'+nom));
  if(niveau===0)assert.ok(noms.has('poste-pompe-air-nervures'));
  const poulie=pieces.find(p=>p.nom.endsWith('-poulie'));
  const rayons=poulie.tri.flatMap(t=>t.slice(0,3)).map(v=>Math.hypot(v[1]-.107,v[2]+.027)).filter(r=>r<.051);
  assert.ok(proche(Math.max(...rayons),.05),'diametre poulie 100 mm');
  const courroie=pieces.find(p=>p.nom.endsWith('-courroie'));assert.equal(courroie.mat,7.25);
  const xs=courroie.tri.flatMap(t=>t.slice(0,3)).map(v=>v[0]);assert.ok(proche(Math.max(...xs)-Math.min(...xs),.015));
  return total;
}
test('pompe-air : module autonome, format, placement et taille',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.deepEqual(Array.from(p.recul),[0,0]);assert.equal(p.souplesse,0);assert.ok(p.pas>=.30&&p.rayon>=.15);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('pompe-air : volumes, normales, cotes et budget LOD'+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('pompe-air : saisons et vent sans effet sur la mecanique',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const h=hash(creer({graine:46,niveau}));for(const saison of saisons)for(const vent of [0,1,NaN])assert.equal(hash(creer({graine:46,niveau,saison,vent})),h);}
});
test('pompe-air : graines reproductibles, options intactes et repli',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines.slice(0,-1)){
    const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.add(h);
  }assert.ok(hashes.size>1);}
  const h=hash(a.creer());for(const o of [null,false,undefined,{},0,'pompe', {graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),h);
});
test('pompe-air : creations independantes et LOD effectivement reduit',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));
});
