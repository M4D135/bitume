import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/bateau-glace.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/bateau-glace.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,148,20261214,-17,0x7fffffff,0xffffffff,'baikal',''];
const mats=new Set([7,7.25,16,17,18.125,26,29.125]);
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);return {c,poste:c.BITUME.poste['bateau-glace'],creer(o){c.o=o;try{return vm.runInContext('BITUME.poste["bateau-glace"].creer(o)',c,{timeout:4000});}finally{delete c.o;}}};}
// Vérification topologique par arêtes et volume signé de chaque composante.
function ferme(piece){const ids=new Map(),edges=new Map(),parents=piece.tri.map((_,i)=>i);const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),s=u<v?1:-1;const l=edges.get(k)||[];if(l.length)parents[root(i)]=root(l[0][0]);l.push([i,s]);edges.set(k,l);}});
  for(const [k,l] of edges){assert.equal(l.length,2,piece.nom+' arête '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' sens');}
  const vols=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!vols.has(r))vols.set(r,{o:t[0],v:0});const q=vols.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});for(const q of vols.values())assert.ok(q.v>0,piece.nom+' volume positif');}
function verifier(pieces,niveau,placement){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0,sol=Infinity,haut=0;const noms=new Set();for(const p of pieces){assert.match(p.nom,/^poste-bateau-glace-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'bateau-glace');assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' dégénérescence');for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/a>1e-8,p.nom+' normale sortante');}if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-6))lisses++;for(const [x,y,z] of t.slice(0,3)){sol=Math.min(sol,y);haut=Math.max(haut,y);assert.ok(Math.abs(x)<7.10&&Math.abs(z)<3.8);assert.ok(Math.hypot(x,z)<=placement.rayon);}}
    ferme(p);}
  assert.ok(total<=(niveau===1?1300:11000),'budget : '+total);assert.ok(lisses>0);assert.equal(sol,0);assert.ok(haut>=5.7&&haut<6);for(const k of ['carene','bord','cabine','vitre','corde','givre','rouille','glace'])assert.ok(noms.has('poste-bateau-glace-'+k));const coque=pieces.find(p=>p.nom.endsWith('-carene'));const x=coque.tri.flatMap(t=>t.slice(0,3).map(v=>v[0]));assert.equal(Math.max(...x)-Math.min(...x),14);return total;}

test('registre autonome, placement et limite du fichier',()=>{const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['bateau-glace','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.souplesse===0&&p.raccord===0);verifier(creer(),0,p);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|Date|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random|\bimport\s*\(/);});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{const {poste,creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau,poste.placement);});
test('déterminisme, graines, saisons sans effet sur une épave non végétale',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const ref=hash(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);variantes.add(ref);}assert.equal(variantes.size,graines.length);const ref=hash(a.creer({graine:148,niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({graine:148,niveau,saison})),ref);}});
test('repli des valeurs invalides et indépendance des résultats',()=>{const {creer}=charger(),ref=hash(creer());for(const o of [null,false,{},undefined,{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:NaN}])assert.equal(hash(creer(o)),ref);const a=creer(),b=creer();a[0].couleur[0]=0;a[0].tri[0][0][0]=200;assert.equal(hash(b),ref);assert.equal(hash(creer()),ref);});
