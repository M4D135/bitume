import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='tranche-ile-a';
const source=readFileSync(new URL('../src/poste/tranche-ile-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tranche-ile-a.js'});
const graines=[0,1,46,-17,20261214,0xffffffff,0x7fffffff,'ile','île',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,18.125,23,26]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin',nom].sort());
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['tranche-ile-a'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(piece){
  const edges=new Map(),vertices=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  for(const [i,t] of piece.tri.entries()){
    assert.equal(t.length,6);
    for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,piece.nom+' : aire');
    for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)>aire*1e-8,piece.nom+' : normale');}
    const ids=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : orientation');}
  const volumes=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const c=volumes.get(k),[a,b,d]=t.slice(0,3).map(p=>sub(p,c.o));c.v+=dot(a,cross(b,d))/6;}
  for(const {v} of volumes.values())assert.ok(v>0,piece.nom+' : volume extérieur');
}
function valider(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=11);const names=new Set(),mats=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-tranche-ile-a-/);assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);verifier(p);n+=p.tri.length;
    for(const t of p.tri){if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;for(const v of t.slice(0,3))for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j]);}}
  }
  assert.ok(n<=(niveau===1?500:3500));assert.equal(mats.size,5);assert.ok(lisses>0);
  assert.equal(lo[0],-2.5);assert.equal(hi[0],2.5);assert.equal(lo[1],0);assert.ok(hi[1]>=.87&&hi[1]<1.05);assert.ok(lo[2]>=-1.40&&hi[2]<=1.40);return n;
}
// Tous les sommets aux faces terminales doivent être indépendants du LOD et de la graine.
function profil(pieces,x){return pieces.slice(0,8).map(p=>[p.nom,[...new Set(p.tri.flatMap(t=>t.slice(0,3).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1)))))].sort()]);}
test('enveloppe autonome, placement et taille',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(poste.placement.raccord,5);assert.equal(poste.placement.pas,5);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.rayon>=2.79);assert.deepEqual(Array.from(poste.placement.recul),[0,0]);assert.equal(empreinte(creer()),empreinte(creer({})));const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);});
for(const niveau of [0,1])test('volumes, cotes, normales et budget : niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)valider(creer({graine,niveau}),niveau);});
test('raccord 5 m invariant entre côtés, graines et niveaux',()=>{const {creer}=charger(),ref=profil(creer(),-2.5);for(const graine of graines)for(const niveau of [0,1]){const p=creer({graine,niveau});assert.deepEqual(profil(p,-2.5),ref);assert.deepEqual(profil(p,2.5),ref);}});
test('saisons : teintes de surface, relief inchangé et automne par défaut',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({saison,niveau}));assert.equal(new Set(p.map(v=>empreinte(v))).size,4);for(const v of p){assert.equal(empreinte(v.map(x=>x.tri)),empreinte(p[0].map(x=>x.tri)));valider(v,niveau);}assert.equal(empreinte(creer({niveau})),empreinte(p[2]));}});
test('déterminisme, diversité, indépendance des appels et valeurs hors domaine',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=[];for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=empreinte(p);a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(empreinte(a.creer(o)),h);hashes.push(h);}assert.equal(new Set(hashes).size,graines.length);}for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(a.creer({graine})),empreinte(a.creer()));});
