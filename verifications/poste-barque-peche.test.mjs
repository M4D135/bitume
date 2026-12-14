import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/barque-peche.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/barque-peche.js'});
const graines=[0,1,135,20261214,-17,0x7fffffff,0xffffffff,'atlantique','barque',''];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:{now:interdit('performance.now')}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste['barque-peche'];assert.equal(typeof poste.creer,'function');
  return {poste,contexte,creer(options){contexte.options=options;try{return vm.runInContext("BITUME.poste['barque-peche'].creer(options)",contexte,{timeout:2000});}finally{delete contexte.options;}}};}
function verifierVolumes(piece){const ar=new Map(),parents=piece.tri.map((_,i)=>i),ids=new Map();
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=p=>{const k=JSON.stringify(p);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!ar.has(k))ar.set(k,[]);const l=ar.get(k);if(l.length)parents[root(i)]=root(l[0][0]);l.push([i,sens]);}});
  for(const [k,l] of ar){assert.equal(l.length,2,piece.nom+' arête '+k);assert.equal(l[0][1]+l[1][1],0,piece.nom+' orientation '+k);}
  const volumes=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of volumes.values())assert.ok(q.v>0,piece.nom+' volume extérieur positif');}
function verifier(pieces,niveau){assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=8);
  let total=0,lisses=0;const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-barque-peche-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,'barque-peche');assert.ok([7,17,26,29.125,7.375].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' triangle dégénéré');for(const n of t.slice(3))assert.ok(dot(face,n)/aire>1e-8,p.nom+' normale extérieure');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    verifierVolumes(p);}
  for(const n of ['carene','bleupale','ivoire','bois','vieux','casier','filet'])assert.ok(noms.has('poste-barque-peche-'+n),'accessoire '+n);
  assert.ok(total<=(niveau===1?700:6000));assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-9);assert.ok(max[0]-min[0]>5&&max[0]-min[0]<5.5);assert.ok(max[2]-min[2]>2&&max[2]-min[2]<3.2);assert.ok(max[1]>1.2&&max[1]<1.8);return total;}

test('module autonome, taille et placement',()=>{const {poste,contexte,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['barque-peche','temoin']);assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>2*p.rayon&&p.souplesse===0&&p.raccord===0);verifier(creer(),0);});
for(const niveau of [0,1])test('géométrie, volumes, normales, cotes et budget N'+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, diversité, indépendance entre VM et saisons stables (objet inerte)',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));a.creer({graine:99,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison})),h);hashes.add(h);}assert.equal(hashes.size,graines.length);}});
test('replis et tableaux non partagés',()=>{const {creer}=charger();const h=empreinte(creer());for(const o of [null,false,0,'',{}, {graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:2}])assert.equal(empreinte(creer(o)),h);for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);a[0].tri[0][0][0]=999;a[0].tri[0][3][0]=999;a[0].couleur[0]=999;assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);}});
