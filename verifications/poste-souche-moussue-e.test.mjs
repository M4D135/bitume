import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='souche-moussue-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,653,20261214,-17,0x7fffffff,0xffffffff,'foret',''];
const saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit,performance:{now:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);const noms=new Set(),edges=new Map(),vertices=new Map();let total=0,lisses=0,volume=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const id=p=>{const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const p of pieces){assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8);if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      const ids=[a,b,c].map(id);for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],k=Math.min(u,v)+','+Math.max(u,v);const e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);}
    }}
  // La coupe partage ses arêtes entre plusieurs couleurs, d'où le contrôle global.
  for(const [count,sens] of edges.values()){assert.equal(count,2);assert.equal(sens,0);}assert.ok(volume>0&&lisses>0);
  assert.ok(total<=(niveau===0?1100:175),'direction E : '+total);assert.equal(min[1],0);assert.ok(max[1]>=.57&&max[1]<=.63,'hauteur '+max[1]);
  for(const axe of [0,2]){assert.ok(max[axe]-min[axe]>.43&&max[axe]-min[axe]<.92);assert.ok(Math.max(Math.abs(min[axe]),Math.abs(max[axe]))<=.46);}
  assert.ok(noms.has('poste-'+nom+'-fente')&&noms.has('poste-'+nom+'-cerne'));assert.ok(pieces.some(p=>p.mat===27));return total;}
test('enveloppe, placement et taille',()=>{const p=charger(),d=p.placement;assert.ok(Buffer.byteLength(source)<=14000);assert.ok(d.recul[0]>=0&&d.recul[1]>=d.recul[0]&&d.pas>0&&d.rayon>=.4&&d.souplesse===0&&d.raccord===0);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);});
for(const niveau of [0,1])test('géométrie, cotes, normales, budget '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)verifier(p.creer({graine,niveau,saison}),niveau);});
test('saisons : mousse seule change de couleur',()=>{const p=charger();for(const niveau of [0,1]){const v=saisons.map(saison=>p.creer({graine:653,niveau,saison}));assert.equal(new Set(v.map(hash)).size,4);assert.equal(new Set(v.map(a=>hash(a.map(p=>p.tri)))).size,1);assert.equal(hash(p.creer({niveau})),hash(p.creer({niveau,saison:'automne'})));}});
test('déterminisme, valeurs invalides, indépendance',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const v=graines.map(graine=>{const o=Object.freeze({graine,niveau});const x=a.creer(o),h=hash(x);a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);return h;});assert.equal(new Set(v).size,graines.length);}
  const h=hash(a.creer());for(const graine of [undefined,null,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);for(const niveau of [undefined,0,2,'1',NaN])assert.equal(hash(a.creer({niveau})),h);assert.equal(hash(a.creer(null)),h);});
