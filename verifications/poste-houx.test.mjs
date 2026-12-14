import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/houx.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/houx.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'ilex','houx',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw Error('dépendance interdite');};
function charger(){const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste.houx;return {contexte,poste,creer:options=>poste.creer(options)};}

// Les arêtes des volumes fermés sont présentes deux fois en sens opposés.
// La connexité par arête permet de vérifier le volume signé de chaque feuille.
function verifierVolumes(piece){const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  piece.tri.forEach((tr,i)=>{const a=tr.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' : arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();piece.tri.forEach((tr,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:tr[0],v:0});const q=volumes.get(k),[a,b,c]=tr.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' : volume extérieur '+q.v);}
function verifier(pieces,niveau,saison){let n=0,min=Infinity,max=-Infinity,rad=0,lisses=0;const noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-houx-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'houx');assert.ok([17,26,27].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));if(j<3){min=Math.min(min,t[j][1]);max=Math.max(max,t[j][1]);rad=Math.max(rad,Math.hypot(t[j][0],t[j][2]));}else assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' : dégénérescence');for(const no of t.slice(3))assert.ok(dot(f,no)/aire>1e-8,p.nom+' : normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;}
    verifierVolumes(p);}
  assert.ok(n<=(niveau===1?450:4200));assert.ok(lisses>0);assert.ok(Math.abs(min)<1e-8);assert.ok(Math.abs(max-2.5)<1e-8);assert.ok(rad<=1.12,'rayon '+rad);assert.ok(noms.has('poste-houx-tronc'));assert.ok(noms.has('poste-houx-jeune'));
  const fruit=pieces.find(p=>p.nom==='poste-houx-fruits');if(saison==='printemps'){assert.equal(fruit,undefined);assert.ok(noms.has('poste-houx-fleurs'));}else{assert.ok(fruit);if(saison==='ete')assert.ok(fruit.couleur[1]>fruit.couleur[0]);else assert.ok(fruit.couleur[0]>fruit.couleur[1]*10);}
  return n;}

test('houx : registre, placement et fichier autonome',()=>{const {contexte,poste}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['houx','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.doesNotMatch(source,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|require|XMLHttpRequest|WebSocket|Image)\b/);});
for(const niveau of [0,1])test('houx : géométrie, saisons, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(creer({graine,niveau,saison,vent}),niveau,saison);});
test('houx : déterminisme, diversification, indépendance entre VM et options immuables',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const distinct=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine,saison:'hiver',vent:.4});const h=hash(a.creer(o));a.creer({graine:124,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);distinct.add(h);}assert.equal(distinct.size,graines.length);}});
test('houx : défauts, vents bornés et changements saisonniers',()=>{const {creer}=charger(),h=hash(creer());for(const o of [null,false,{},NaN,''])assert.equal(hash(creer(o)),h);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),h);assert.equal(hash(creer({saison:'inconnue'})),h);assert.equal(hash(creer({vent:NaN})),h);assert.equal(hash(creer({vent:99})),hash(creer({vent:1})));assert.notEqual(hash(creer({vent:1})),h);assert.notEqual(hash(creer({saison:'ete'})),h);assert.notEqual(hash(creer({saison:'printemps'})),h);assert.equal(hash(creer({saison:'hiver'})),h);});
test('houx : pas de tableaux mutables partagés',()=>{const {creer}=charger();for(const niveau of [0,1]){const o={niveau,graine:46},a=creer(o),b=creer(o),h=hash(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);}});
