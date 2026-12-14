import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/chardons.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/chardons.js'});
const saisons=['printemps','ete','automne','hiver'],graines=[0,1,69,-17,0xffffffff,20261214,'lisière',''];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const compte=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {poste:contexte.BITUME.poste.chardons,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste.chardons.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function volumes(piece){
  const points=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  function id(p){const k=JSON.stringify(p);if(!points.has(k))points.set(k,points.size);return points.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);assert.notEqual(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,u<v?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const comps=new Map();piece.tri.forEach((t,i)=>{const k=racine(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of comps.values())assert.ok(q.v>0,piece.nom+' volume extérieur');
}
function verifier(p,niveau){
  assert.ok(Array.isArray(p)&&p.length>0&&p.length<=14);const noms=new Set();let minY=Infinity,maxY=-Infinity,r=0,lisses=0;
  for(const x of p){assert.match(x.nom,/^poste-chardons-.+$/);assert.ok(!noms.has(x.nom));noms.add(x.nom);assert.equal(x.groupe,'chardons');assert.ok([7,27].includes(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(x.tri.length>0);
    for(const t of x.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);r=Math.max(r,Math.hypot(v[0],v[2]));}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,x.nom+' aire');for(let i=3;i<6;i++)assert.ok(dot(f,t[i])/a>0,x.nom+' normale externe');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(x);
  }
  assert.ok(compte(p)<=(niveau===1?320:3000));assert.equal(minY,0);assert.ok(maxY>=1.33&&maxY<=1.42,'hauteur '+maxY);assert.ok(r<=.94,'rayon '+r);assert.ok(lisses>0);
}
test('module autonome, placement et taille',()=>{const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>0&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])for(const saison of saisons)test(`géométrie fermée : ${saison}, niveau ${niveau}`,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau,saison,vent:graine===1?1:graine===-17?-1:0}),niveau);});
test('succession des boutons, fleurs violettes, duvet et tiges grises',()=>{const {creer}=charger();for(const niveau of [0,1]){const p=saisons.map(saison=>creer({saison,niveau}));const nom=(a,n)=>a.find(x=>x.nom==='poste-chardons-'+n);assert.ok(nom(p[0],'violet0'));assert.ok(nom(p[1],'violet0'));assert.ok(nom(p[2],'duvet1'));assert.ok(nom(p[3],'duvet1'));assert.ok(!nom(p[3],'violet0'));assert.ok(nom(p[3],'sec'));const t=nom(p[3],'tige');assert.equal(t.mat,7);assert.ok(Math.max(...t.couleur)-Math.min(...t.couleur)<.05);assert.equal(new Set(p.map(hash)).size,4);assert.ok(compte(p[3])<compte(p[1]));}});
test('déterminisme, vent, options invalides, indépendance des instances',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const signatures=[];for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne'}),h=hash(a.creer(o));a.creer({graine:'intercalée',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);signatures.push(h);assert.notEqual(hash(a.creer({...o,vent:1})),h);}assert.equal(new Set(signatures).size,graines.length);const p=a.creer({niveau}),q=a.creer({niveau}),h=hash(q);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer({niveau})),h);assert.equal(hash(a.creer({niveau,saison:'inconnue',graine:NaN,vent:Infinity})),h);}});
