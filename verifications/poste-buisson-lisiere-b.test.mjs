import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='buisson-lisiere-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,365,-17,0xffffffff,20261214,'lisière',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.opts=o;try{return vm.runInContext("BITUME.poste['buisson-lisiere-b'].creer(opts)",ctx,{timeout:2000});}finally{delete ctx.opts;}}};}
function volumes(piece){const vertices=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=p=>{const key=JSON.stringify(p);if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
  for(const [i,t] of piece.tri.entries()){const ids=t.slice(0,3).map(vertex);for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b),sign=a<b?1:-1;
    if(!edges.has(key))edges.set(key,[]);const e=edges.get(key);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sign]);}}
  for(const e of edges.values()){assert.equal(e.length,2,'volume fermé');assert.equal(e[0][1]+e[1][1],0,'arêtes opposées');}
  const v=new Map();for(const [i,t] of piece.tri.entries()){const k=root(i);if(!v.has(k))v.set(k,[t[0],0]);const a=v.get(k),q=t.slice(0,3).map(p=>sub(p,a[0]));a[1]+=dot(q[0],cross(q[1],q[2]))/6;}
  for(const [,volume] of v.values())assert.ok(volume>0,'volume orienté vers extérieur : '+volume);}
function verifier(pieces,niveau,saison){assert.ok(pieces.length>=2&&pieces.length<=14);let total=0,lisses=0,feuilles=0,maxY=0,minY=Infinity,low=Infinity,minX=Infinity,maxX=-Infinity;
  const names=new Set();for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;if(p.nom.includes('limbes'))feuilles+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3){maxY=Math.max(maxY,a[1]);minY=Math.min(minY,a[1]);minX=Math.min(minX,a[0]);maxX=Math.max(maxX,a[0]);assert.ok(Math.hypot(a[0],a[2])<=1.55);if(p.mat===27)low=Math.min(low,a[1]);}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),area=Math.hypot(...n);assert.ok(area>1e-12);for(const q of t.slice(3))assert.ok(dot(n,q)/area>0,'normale extérieure');if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(total<=(niveau===1?500:3500));assert.ok(feuilles>0&&lisses>0);assert.ok(maxY>=1.48&&maxY<=1.78,'hauteur '+maxY);assert.equal(minY,0);assert.ok(maxX-minX>1.3);assert.ok(low>.12,'base ouverte '+low);assert.ok(pieces.some(p=>p.mat===26));
  if(niveau===0&&saison==='printemps')assert.ok(names.has('poste-'+nom+'-boutons'));
  if(niveau===0&&saison==='automne')assert.ok(names.has('poste-'+nom+'-baies'));
  return {total,feuilles};}

test('enveloppe autonome, placement et taille',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.deepEqual(Object.keys(placement).sort(),['pas','raccord','rayon','recul','souplesse']);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(placement.raccord,0);assert.equal(hash(creer()),hash(creer({saison:'automne'})));assert.doesNotMatch(source,/\bMath\s*\.\s*random\b|\b(?:fetch|Date|document|window|require|Image|XMLHttpRequest)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{const {creer}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===1?1:graine===0?-1:0}),niveau,saison);});
test('saisons : palette et chute des feuilles, bois invariant',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({graine:365,niveau,saison}));const bois=x=>x.filter(p=>p.mat===26),fol=x=>x.filter(p=>p.nom.includes('limbes'));assert.equal(new Set(p.map(x=>hash(bois(x)))).size,1);assert.equal(new Set(p.map(x=>hash(fol(x).map(p=>p.couleur)))).size,4);const count=x=>fol(x).reduce((s,p)=>s+p.tri.length,0);assert.ok(count(p[3])<count(p[2])*.45);assert.ok(!p[3].some(p=>p.nom.endsWith('baies')||p.nom.endsWith('boutons')));}});
test('déterminisme, diversité, LOD, vent et options invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=[];for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));a.creer({graine:'autre',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);hs.push(h);assert.notEqual(hash(a.creer({...o,vent:1})),h);}assert.equal(new Set(hs).size,graines.length);}
  const def=hash(a.creer());for(const o of [null,{},false,42,{graine:NaN},{graine:Infinity},{saison:'inconnue'},{niveau:'1'},{vent:NaN}])assert.equal(hash(a.creer(o)),def);assert.ok(a.creer({niveau:1}).reduce((s,p)=>s+p.tri.length,0)<a.creer().reduce((s,p)=>s+p.tri.length,0));const x=a.creer(),y=a.creer(),h=hash(y);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(hash(y),h);assert.equal(hash(a.creer()),h);});
