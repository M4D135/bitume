import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/bord-asphalte.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bord-asphalte.js'});
const graines=[0,1,98,20261214,-17,0x7fffffff,0xffffffff,'accotement','été',''];
const saisons=['printemps','ete','automne','hiver'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,document:undefined,window:undefined,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste['bord-asphalte'];assert.equal(typeof poste.creer,'function');return {contexte,poste,creer:o=>poste.creer(o)};}
// Contrôle des arêtes orientées et du volume signé de chaque composante fermée.
function volumes(piece){const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[];if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);}});
  for(const [k,e] of edges){assert.equal(e.length,2,piece.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,piece.nom+' orientation');}
  const vs=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const q=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>0,piece.nom+' volume positif');}
function verifier(pieces,niveau){assert.ok(pieces.length>=7&&pieces.length<=14);const noms=new Set(),mats=new Set();let nb=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-bord-asphalte-/);assert.equal(p.groupe,'bord-asphalte');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7,18.125,23,27].includes(p.mat));mats.add(p.mat);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);nb+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  assert.equal(nb,niveau===1?400:4168);assert.ok(nb<=(niveau===1?400:4200));assert.equal(mats.size,4);assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+2)<1e-8&&Math.abs(max[0]-2)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&max[1]>.03&&max[1]<.18);assert.ok(Math.abs(min[2]+.48)<1e-8&&Math.abs(max[2]-.60)<1e-8);return nb;}
function profilExtremite(pieces,x){return pieces.filter(p=>/-(asphalte|terre)$/.test(p.nom)).map(p=>[p.nom,[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort()]);}
test('registre autonome, taille et placement raccordable',()=>{const {poste,contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['bord-asphalte','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.equal(p.raccord,4);assert.equal(p.pas,4);assert.equal(p.souplesse,0);assert.ok(p.rayon>=Math.hypot(2,.6));assert.equal(p.recul[0],0);assert.equal(p.recul[1],0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison}),niveau);});
test('raccord exact sur 4 m entre toutes graines, saisons et LOD',()=>{const {creer}=charger();const attendu=hash(profilExtremite(creer(),-2));for(const niveau of [0,1])for(const graine of graines)for(const saison of saisons){const p=creer({graine,niveau,saison});assert.equal(hash(profilExtremite(p,-2)),attendu);assert.equal(hash(profilExtremite(p,2)),attendu);}});
test('saisons : teintes et hauteur herbe, sol et granulats invariants',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:98,niveau,saison}));const herbe=a=>a.filter(q=>q.mat===27),sol=a=>a.filter(q=>q.mat!==27);assert.equal(new Set(p.map(x=>hash(herbe(x).map(q=>q.couleur)))).size,4);assert.equal(new Set(p.map(x=>hash(sol(x)))).size,1);const h=a=>Math.max(...herbe(a).flatMap(q=>q.tri.flatMap(t=>t.slice(0,3).map(v=>v[1]))));assert.ok(h(p[3])<h(p[2]));assert.equal(hash(creer({niveau})),hash(creer({niveau,saison:'automne'})));}});
test('déterminisme, diversité, isolation et options hors domaine',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'ete'}),p=a.creer(o),h=hash(p);empreintes.add(h);a.creer({graine:321,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),h);}assert.equal(empreintes.size,graines.length);}const def=hash(a.creer());for(const o of [null,false,NaN,'x',undefined,{graine:Infinity},{graine:{}},{niveau:'1'},{saison:'inconnue'}])assert.equal(hash(a.creer(o)),def);});
