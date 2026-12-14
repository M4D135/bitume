import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='casque-pilote-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const seeds=[0,1,411,20261214,-17,0x7fffffff,0xffffffff,'pilote','casque',''];
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),WebSocket:interdit('WebSocket'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto.getRandomValues')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const poste=ctx.BITUME.poste[nom];
  return {ctx,poste,creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(piece){
  const sommets=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+':'+Math.max(v,w),s=v<w?1:-1;const l=edges.get(k)||[];if(l.length)parents[root(i)]=root(l[0][0]);l.push([i,s]);edges.set(k,l);}});
  for(const [k,l] of edges){assert.equal(l.length,2,piece.nom+' arête fermée '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' orientation '+k);}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>1e-14,piece.nom+' volume positif : '+v);
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>=7&&pieces.length<=14);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-casque-pilote-b-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[i][k]);hi[k]=Math.max(hi[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' dégénérescence');for(const v of t.slice(3))assert.ok(dot(v,n)/a>1e-8,p.nom+' normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }volumes(p);
  }
  for(const p of ['coque','filets','visiere','joint','events','platines','axes'])assert.ok(noms.has('poste-'+nom+'-'+p));
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?900:5500));assert.ok(Math.abs(lo[1])<1e-8);assert.ok(hi[1]>=.28&&hi[1]<=.305);
  assert.ok(hi[0]-lo[0]>=.29&&hi[0]-lo[0]<=.35);assert.ok(hi[2]-lo[2]>=.24&&hi[2]-lo[2]<=.29);
  return total;
}
test('enregistrement, autonomie, taille et placement',()=>{const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.17&&poste.placement.pas>=.34);assert.deepEqual(Array.from(poste.placement.recul),[0,0]);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of seeds)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité des graines, saisons inertes (objet non végétal)',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of seeds){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));hs.add(ref);a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),ref);}assert.equal(hs.size,seeds.length);}});
test('replis hors domaine, LOD numérique strict, isolation des créations',()=>{const {creer}=charger();const def=hash(creer());for(const o of [undefined,null,false,0,'casque',{}])assert.equal(hash(creer(o)),def);for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine})),def);for(const niveau of [undefined,null,-1,2,'1',NaN,Infinity])assert.equal(hash(creer({niveau})),def);for(const niveau of [0,1]){const x=creer({niveau}),y=creer({niveau}),h=hash(y);x[0].couleur[0]=2;x[0].tri[0][0][0]=42;x[0].tri[0][3][0]=42;assert.equal(hash(y),h);assert.equal(hash(creer({niveau})),h);}assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));});
