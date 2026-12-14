import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/aile-tordue.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/aile-tordue.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,144,20261214,-17,0x7fffffff,0xffffffff,'impact','',...Array.from({length:32},(_,i)=>i+2)];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,poste:ctx.BITUME.poste['aile-tordue'],creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['aile-tordue'].creer(options)",ctx,{timeout:3000});}finally{delete ctx.options;}}};}
// Vérifie le sens et l'étanchéité de chaque composante, indépendamment des normales.
function volumes(piece){const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((t,j)=>{const a=t.slice(0,3).map(id);for(let i=0;i<3;i++){const x=a[i],y=a[(i+1)%3],k=Math.min(x,y)+','+Math.max(x,y),e=edges.get(k)||[];if(e.length)parent[root(j)]=root(e[0][0]);e.push([j,x<y?1:-1]);edges.set(k,e);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation '+k);}
  const comps=new Map();piece.tri.forEach((t,j)=>{const k=root(j);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const c=comps.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,piece.nom+' volume extérieur '+c.v);
}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length>=6&&pieces.length<=14);
  let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-aile-tordue-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'aile-tordue');assert.ok([7,7.125,17,18.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' valeur finie');if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' triangle dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8,p.nom+' normale extérieure');if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(total<=(niveau===1?420:3600),'budget '+total);assert.ok(lisses>0);
  assert.ok(min[0]>-.24&&max[0]<.24&&max[0]-min[0]>.34);assert.ok(Math.abs(min[1])<1e-9&&max[1]>.12&&max[1]<.19);
  assert.ok(min[2]>-.70&&min[2]<-.58&&max[2]<-.04&&max[2]>-.09,'demi-aile gauche');
  const d=pieces.find(p=>p.nom.endsWith('derive-repliee')),pts=d.tri.flatMap(t=>t.slice(0,3));
  const pied=pts.filter(p=>p[1]<.005),tete=pts.filter(p=>p[1]>.12);assert.ok(pied.length&&tete.length);
  assert.ok(Math.max(...tete.map(p=>p[2]))-Math.max(...pied.map(p=>p[2]))>.045,'dérive pliée vers +z');
  for(const n of ['stratifie','fractures','resine-eclatee','fibres-brutes','derive-repliee'])assert.ok(noms.has('poste-aile-tordue-'+n));
  return total;}

test('enveloppe autonome, taille et placement',()=>{const {ctx,poste,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['aile-tordue','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.65&&p.raccord===0&&p.souplesse===0);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, cotes, volumes, normales et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité, indépendance entre VM et LOD',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=[];for(const graine of [0,1,-17,144,'impact','']){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:42,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hashes.push(h);}assert.equal(new Set(hashes).size,hashes.length);}assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer(),0));});
test('saisons et vent sans effet sur la pièce rigide ; repli des entrées invalides',()=>{const {creer}=charger();for(const niveau of [0,1]){const h=hash(creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({niveau,saison,vent:1})),h);for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(creer({graine,niveau})),h);}const h=hash(creer());for(const o of [null,undefined,false,0,'aile',{}, {niveau:'1'}, {niveau:NaN}])assert.equal(hash(creer(o)),h);});
test('les créations ne partagent aucun tableau mutable',()=>{const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=5;a[0].tri[0][0][0]=5;a[0].tri[0][3][0]=5;assert.equal(hash(b),h);assert.equal(hash(creer()),h);});
