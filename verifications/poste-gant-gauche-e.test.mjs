import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gant-gauche-e';
const source=readFileSync(new URL('../src/poste/gant-gauche-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gant-gauche-e.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'cuir crème',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);}
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,v<w?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const parts=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!parts.has(k))parts.set(k,{o:tr[0],v:0});const q=parts.get(k);const [a,b,c]=tr.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of parts.values())assert.ok(q.v>0,piece.nom+' : volume extérieur');
  return parts.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let n=0,lisse=0;
  for(const p of pieces){assert.match(p.nom,/^poste-gant-gauche-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(let j=0;j<6;j++){const v=tr[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(j<3){v.forEach((x,i)=>{lo[i]=Math.min(lo[i],x);hi[i]=Math.max(hi[i],x);});}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=tr,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);for(const v of [na,nb,nc])assert.ok(dot(f,v)/area>0);if(dot(na,nb)<.9999)lisse++;
    }
    const composants=volumes(p);if(p.nom.endsWith('-doigts'))assert.equal(composants,4);
    if(p.nom.endsWith('-rouge'))assert.ok(p.couleur[0]>8*p.couleur[1]);
  }
  for(const s of ['cuir','doigts','pouce','manchette','rouge','passepoil'])assert.ok(noms.has('poste-'+nom+'-'+s));
  assert.ok(n<=(niveau===0?3500:550));assert.ok(lisse>0);assert.ok(Math.abs(lo[1])<1e-8);
  assert.ok(hi[1]>.09&&hi[1]<.15);assert.ok(hi[0]-lo[0]>.11&&hi[0]-lo[0]<.17);assert.ok(hi[2]-lo[2]>.07&&hi[2]-lo[2]<.14);
  // La jante de 26 mm n'est pas livrée : sa lumière est ménagée dans les doigts.
  const doigts=pieces.find(p=>p.nom.endsWith('-doigts'));let proche=Infinity;
  for(const tr of doigts.tri)for(const v of tr.slice(0,3))proche=Math.min(proche,Math.hypot(v[0],v[2]));
  assert.ok(proche>=.008&&proche<=.017,'contact et passage de jante');return n;
}
test('registre autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=.13);assert.ok(placement.pas>0&&placement.recul.length===2);verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget E : '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons neutres, options immuables et variations',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));empreintes.add(h);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h);}assert.ok(empreintes.size>=5);}});
test('repli des paramètres et indépendance des tableaux',()=>{const {creer}=charger();const h=hash(creer());for(const x of [null,false,NaN,Infinity,{},[]])assert.equal(hash(creer({graine:x})),h);for(const n of [undefined,null,-1,2,'1',NaN])assert.equal(hash(creer({niveau:n})),h);for(const niveau of [0,1]){const o={graine:46,niveau};const a=creer(o),b=creer(o),ref=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),ref);assert.equal(hash(creer(o)),ref);}});
