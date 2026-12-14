import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tunnel-portail.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tunnel-portail.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,134,20261214,-17,0x7fffffff,0xffffffff,'alpes','',...Array.from({length:24},(_,i)=>i*7919+2)];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
  const c=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,
    XMLHttpRequest:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['tunnel-portail'];assert.equal(typeof poste.creer,'function');
  return {c,poste,creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["tunnel-portail"].creer(o)',c,{timeout:2000});}finally{delete c.o;}}};}
// Vérifie chaque arête, puis le volume signé de chaque composante fermée.
function volumes(piece){const edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  for(const [i,t] of piece.tri.entries()){const p=t.slice(0,3).map(v=>JSON.stringify(v));
    for(let j=0;j<3;j++){const a=p[j],b=p[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,dir=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parents[root(i)]=root(es[0].i);es.push({i,dir});}}
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0].dir+es[1].dir,0,piece.nom+' orientation');}
  const vs=new Map();for(const [i,t] of piece.tri.entries()){const id=root(i);if(!vs.has(id))vs.set(id,{o:t[0],v:0});
    const r=vs.get(id),[a,b,c]=t.slice(0,3).map(p=>sub(p,r.o));r.v+=dot(a,cross(b,c))/6;}
  for(const v of vs.values())assert.ok(v.v>1e-14,piece.nom+' volume extérieur');}
// Coupe un triangle au niveau des véhicules ; aucun morceau ne peut traverser les 9 m.
function coupeY(poly,h){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],u=h-a[1],v=h-b[1];
  if(u>=0)out.push(a);if((u>=0)!==(v>=0))out.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)));}return out;}
function verifier(pieces,niveau,graine,fermeture=false){const lieu=`LOD ${niveau}, graine ${graine}`;
  assert.ok(pieces.length>0&&pieces.length<=14,lieu);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-tunnel-portail-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tunnel-portail');assert.ok([23,17,7,1.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.ok(v.length===3&&v.every(Number.isFinite),lieu);
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      const bas=coupeY(t.slice(0,3),2.35);if(bas.length){const zs=bas.map(v=>v[2]);assert.ok(Math.min(...zs)>=4.5-1e-8||Math.max(...zs)<=-4.5+1e-8,p.nom+' chaussée obstruée');}}
    if(fermeture)volumes(p);}
  assert.ok(total<=(niveau===0?8000:900),lieu+' budget : '+total);assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-11)<1e-8&&Math.abs(max[2]+min[2])<1e-8,lieu+' largeur');
  assert.ok(Math.abs(min[1])<1e-8&&Math.abs(max[1]-7)<1e-8,lieu+' hauteur');
  assert.ok(min[0]<-1.2&&max[0]>=2.7-1e-8,lieu+' profondeur');
  assert.ok(noms.has('poste-tunnel-portail-verre')&&noms.has('poste-tunnel-portail-fer'));
  if(niveau===0)assert.ok(noms.has('poste-tunnel-portail-humide')||noms.has('poste-tunnel-portail-calcaire'));
  return total;}

test('portail : module autonome, taille, registre et placement',()=>{const {c,poste,creer}=charger();
  assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['temoin','tunnel-portail']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.equal(JSON.stringify(p.recul),'[-4.5,-4.5]');assert.ok(p.pas>0&&p.rayon>=5.5);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('portail : géométrie, normales, gabarit et budget LOD '+niveau,()=>{const {creer}=charger();
  for(const [i,graine] of graines.entries())verifier(creer({graine,niveau}),niveau,graine,i<4);});
test('portail : saisons invariantes, graines distinctes et déterminisme entre VM',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const hs=new Set();for(const graine of [0,1,134,'alpes']){const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));hs.add(h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.8})),h);
    a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}
    assert.equal(hs.size,4);}});
test('portail : options invalides, indépendance et réduction LOD',()=>{const {creer}=charger(),def=hash(creer());
  for(const o of [null,false,3,'x',undefined,{graine:NaN},{graine:Infinity},{graine:{}},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),def);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=100;a[0].tri[0][0][0]=100;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
  assert.ok(verifier(creer({niveau:1}),1,134)<verifier(creer({niveau:0}),0,134));});
