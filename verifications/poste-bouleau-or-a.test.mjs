import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='bouleau-or-a',source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin={intact:true};
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return ctx.BITUME.poste[nom];}
// Vérifie la fermeture et l'orientation de chaque composante indépendante.
function volumes(piece){const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of piece.tri.entries()){const v=t.slice(0,3).map(id);for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(edges.has(k)){const e=edges.get(k);assert.equal(e.n,1,'arête non-manifold');e.n++;e.s+=sens;parent[root(i)]=root(e.i);}else edges.set(k,{n:1,s:sens,i});}}
  for(const e of edges.values()){assert.equal(e.n,2,'volume ouvert');assert.equal(e.s,0,'sens des arêtes');}
  const vs=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!vs.has(k))vs.set(k,{o:t[0],v:0});const e=vs.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;}
  for(const e of vs.values())assert.ok(e.v>0,'volume orienté vers extérieur : '+piece.nom+' '+e.v);}
function verifier(pieces,niveau,saison){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set();let minY=Infinity,maxY=-Infinity,r=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-bouleau-or-a-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...n);assert.ok(a>1e-12);for(const v of t.slice(3))assert.ok(dot(n,v)/a>0,'normale du mauvais côté');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(lisses>0);assert.ok(Math.abs(minY)<1e-8);assert.ok(maxY>=13&&maxY<13.12,'hauteur '+maxY);assert.ok(r<=4.7,'rayon '+r);assert.ok(pieces.some(p=>p.nom.includes('tronc-argent')));assert.ok(pieces.some(p=>p.nom.includes('tronc-lenticelles')));assert.equal(pieces.some(p=>p.mat===27),saison!=='hiver');assert.ok(compter(pieces)<=[14000,3000,500][niveau]);}
test('module autonome, placement et limite de taille',()=>{const b=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.deepEqual([...b.placement.recul],[2.8,12]);assert.equal(b.placement.raccord,0);assert.ok(b.placement.souplesse>=0&&b.placement.souplesse<=1);assert.ok(b.placement.pas>0&&b.placement.rayon===4.7);assert.equal(hash(b.creer()),hash(b.creer({})));});
for(const niveau of [0,1,2])test('géométrie, dimensions, saisons, volumes et budget LOD '+niveau,()=>{const b=charger();for(const graine of graines)for(const saison of saisons)verifier(b.creer({graine,niveau,saison,vent:graine===1?1:0}),niveau,saison);});
test('déterminisme, diversité, indépendance et valeurs de repli',()=>{const a=charger(),b=charger();for(const niveau of [0,1,2]){const opts=Object.freeze({graine:'lisière',niveau,saison:'automne',vent:.5}),p=a.creer(opts),h=hash(p);a.creer({graine:17,niveau:0});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);assert.notEqual(hash(a.creer({...opts,graine:2})),h);assert.notEqual(hash(a.creer({...opts,vent:0})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(opts)),h);const c=saisons.map(saison=>hash(a.creer({...opts,saison})));assert.equal(new Set(c).size,4);assert.equal(hash(a.creer({niveau})),hash(a.creer({niveau,graine:NaN,saison:'inconnue',vent:Infinity})));}assert.equal(hash(a.creer()),hash(a.creer(null)));const n=[0,1,2].map(niveau=>compter(a.creer({niveau})));assert.ok(n[0]>n[1]&&n[1]>n[2]);});
