import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='rocher-route', source=readFileSync(new URL('../src/poste/rocher-route.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rocher-route.js'});
const graines=[0,1,109,20261214,-17,0x7fffffff,0xffffffff,'schiste',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,XMLHttpRequest:interdit,Image:interdit,require:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  return {poste:c.BITUME.poste[nom],c,creer(o){c.options=o;try{return vm.runInContext('BITUME.poste["rocher-route"].creer(options)',c,{timeout:2000});}finally{delete c.options;}}};}
function volumes(piece){const aretes=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const cle=JSON.stringify(p);if(!ids.has(cle))ids.set(cle,ids.size);return ids.get(cle);};
  piece.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],cle=Math.min(v,w)+','+Math.max(v,w);const l=aretes.get(cle)||[];if(l.length)parents[racine(i)]=racine(l[0][0]);l.push([i,v<w?1:-1]);aretes.set(cle,l);}});
  for(const [cle,l] of aretes){assert.equal(l.length,2,piece.nom+' arête '+cle);assert.equal(l[0][1]+l[1][1],0,piece.nom+' orientation '+cle);}
  const v=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,piece.nom+' volume positif');}
function verifier(pieces,niveau){assert.ok(pieces.length>=7&&pieces.length<=14);let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-rocher-route-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([23,7,1.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const a=t[i];assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],a[j]);max[j]=Math.max(max[j],a[j]);}}else assert.ok(Math.abs(Math.hypot(...a)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' dégénérescence');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-7,p.nom+' normale inversée');if(Math.hypot(...sub(t[3],t[4]))>1e-4)lisses++;}
    volumes(p);}
  for(const suffixe of ['socle','fil','cable','ancrage'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));assert.ok(lisses>0);
  assert.ok(total<=(niveau===1?600:5600),`budget ${total}`);
  assert.ok(Math.abs(min[0]+2.5)<1e-7&&Math.abs(max[0]-2.5)<1e-7);assert.ok(Math.abs(min[1])<1e-7&&max[1]>2&&max[1]<2.5);
  assert.ok(min[2]>=-1.42&&max[2]<=1.42);return total;}
// Signature des centres de coupe du filet aux deux plans de jonction, par triangle cap.
function jonction(pieces,signe){const points=new Set();for(const p of pieces.filter(p=>/-fil$|-retour$|-cable$/.test(p.nom)))for(const t of p.tri){if(t.slice(0,3).every(v=>Math.abs(v[0]-signe*2.5)<1e-8))for(const v of t.slice(0,3))points.add(JSON.stringify([1,2].map(k=>Math.round(v[k]*1e6))));}return [...points].sort();}
test('registre autonome, placement, taille et options invalides',()=>{const {poste,c,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);assert.equal(poste.placement.raccord,5);assert.equal(poste.placement.pas,5);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.rayon>=Math.hypot(2.5,1.4));assert.ok(poste.placement.recul[0]>=1.4);assert.ok(Buffer.byteLength(source)<=14000);
  const h=empreinte(creer());for(const o of [null,undefined,{},false,{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(empreinte(creer(o)),h);});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('graine, saisons minérales, indépendance et déterminisme',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hs=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),p=a.creer(o),h=empreinte(p);hs.add(h);a.creer({graine:7,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(empreinte(a.creer(o)),h);}assert.equal(hs.size,graines.length);}});
test('raccord de 5 m entre graines différentes et réduction du LOD',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({graine:0,niveau}),b=creer({graine:109,niveau});const gauche=jonction(a,1),droite=jonction(b,-1);assert.ok(gauche.length>0);assert.deepEqual(gauche,droite);}
  assert.ok(verifier(creer({niveau:1}),1)<verifier(creer({niveau:0}),0));});
