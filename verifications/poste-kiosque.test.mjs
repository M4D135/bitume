import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/kiosque.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/kiosque.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,113,-17,0x7fffffff,0xffffffff,'paddock','buvette',''];
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
function charger(){const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return{contexte,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste.kiosque.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};}
// Vérifier fermeture, orientation et volume signé de chaque composante, indépendamment des plis.
function volumes(piece){const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  for(const [i,t] of piece.tri.entries()){const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;const l=edges.get(k)||[];if(l.length)parent[root(i)]=root(l[0][0]);l.push([i,s]);edges.set(k,l);}}
  for(const [k,l] of edges){assert.equal(l.length,2,piece.nom+' arête fermée '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' arête orientée '+k);}
  const comp=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const q=comp.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;}
  for(const q of comp.values())assert.ok(q.v>0,piece.nom+' volume extérieur positif');}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-kiosque-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'kiosque');assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(Array.isArray(p.tri)&&p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite),p.nom+' coordonnées finies');if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}assert.ok(Math.hypot(t[i][0],t[i][2])<=3.7);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle non dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(total<=(niveau===0?7000:800));assert.ok(lisses>0);for(const n of ['comptoir','toiture','toile-rouge','toile-ecrue','caisses','ampoules','bouteilles'])assert.ok(noms.has('poste-kiosque-'+n));
  assert.ok(min[0]>=-2.05&&min[0]<=-1.9);assert.ok(max[0]>=2.79&&max[0]<=2.82);assert.ok(min[2]>=-2.2&&min[2]<=-2.1);assert.ok(max[2]>=2.1&&max[2]<=2.2);assert.equal(min[1],0);assert.ok(max[1]>=3.12&&max[1]<=3.2);return total;}

test('kiosque : registre isolé, placement, autonomie et taille',()=>{const {contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['kiosque','temoin']);const p=contexte.BITUME.poste.kiosque.placement;assert.equal(p.raccord,0);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('kiosque : géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('kiosque : déterminisme, graines et créations indépendantes',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=hash(p);hs.add(h);a.creer({graine:'intercalé',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(hs.size,graines.length);}});
test('kiosque : saisons stables pour un bâtiment et options hors domaine',()=>{const {creer}=charger();for(const niveau of [0,1]){const h=hash(creer({niveau}));for(const saison of saisons)assert.equal(hash(creer({niveau,saison})),h);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(creer({niveau,graine})),h);}for(const o of [null,false,0,'kiosque'])assert.equal(hash(creer(o)),hash(creer()));assert.equal(hash(creer({niveau:'1'})),hash(creer()));});
