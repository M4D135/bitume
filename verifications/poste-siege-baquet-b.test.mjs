import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='siege-baquet-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){const interdit=()=>{throw Error('dépendance interdite')};const math=Object.create(Math);math.random=interdit;
  const temoin=Object.freeze({intact:true});const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return contexte.BITUME.poste[nom];}
// Vérifie l'orientation de chaque arête et le volume signé de chaque composante.
function topologie(p){const v=new Map(),e=new Map(),parents=p.tri.map((_,i)=>i),vol=[];
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  p.tri.forEach((tr,i)=>{const ids=tr.slice(0,3).map(a=>{const k=JSON.stringify(a);if(!v.has(k))v.set(k,v.size);return v.get(k);});
    for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),s=a<b?1:-1;
      if(!e.has(k))e.set(k,[]);const es=e.get(k);if(es.length)parents[root(i)]=root(es[0][0]);es.push([i,s]);}});
  for(const es of e.values()){assert.equal(es.length,2,p.nom+' arête fermée');assert.equal(es[0][1]+es[1][1],0,p.nom+' sens');}
  const comps=new Map();p.tri.forEach((tr,i)=>{const r=root(i);if(!comps.has(r))comps.set(r,{origine:tr[0],v:0});const c=comps.get(r),[a,b,d]=tr.slice(0,3).map(x=>sub(x,c.origine));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume positif');
  return {e:e.size,v:v.size,f:p.tri.length,c:comps.size};}
function verifier(pieces,niveau){assert.ok(pieces.length<=14&&pieces.length>=3);let total=0,lisses=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-siege-baquet-b-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([7.125,7.375,28,29.125].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const tr of p.tri){assert.equal(tr.length,6);for(let i=0;i<6;i++){assert.equal(tr[i].length,3);assert.ok(tr[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],tr[i][k]);max[k]=Math.max(max[k],tr[i][k]);}else assert.ok(Math.abs(Math.hypot(...tr[i])-1)<1e-6);}
      const n=cross(sub(tr[1],tr[0]),sub(tr[2],tr[0]));const a=Math.hypot(...n);assert.ok(a>1e-12,p.nom+' aire');for(const u of tr.slice(3))assert.ok(dot(n,u)/a>0,p.nom+' normale sortante');if(dot(tr[3],tr[4])<.99999)lisses++;}
    const t=topologie(p);if(p.mat===7.125){assert.equal(t.c,1,'coque continue');assert.equal(t.v-t.e+t.f,-2,'genre 2 : deux ouvertures traversantes');}}
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?700:4500));assert.ok(pieces.some(p=>p.mat===28));assert.ok(pieces.some(p=>p.mat===7.125));
  const [x,y,z]=max.map((v,i)=>v-min[i]);assert.ok(x>.65&&x<1.02,'longueur '+x);assert.ok(y>.70&&y<.95,'hauteur '+y);assert.ok(z>.45&&z<.65,'largeur '+z);assert.equal(min[1],0);return total;}
const graines=[0,1,410,20261214,-17,0xffffffff,'baquet',''];
test('module autonome, taille et placement',()=>{const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.deepEqual(Array.from(p.placement.recul),[0,0]);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.5);assert.ok(p.placement.pas>0);assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|require|Image)\b/);});
for(const niveau of [0,1])test('géométrie, normales, cotes, topologie, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme inter-VM, options immuables et variations',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const a=hash(p.creer(o));p.creer({graine:73,niveau:1-niveau});assert.equal(hash(p.creer(o)),a);assert.equal(hash(q.creer(o)),a);hashes.add(a);}assert.equal(hashes.size,graines.length);}});
test('saisons et vent neutres pour un siège, valeurs hors domaine',()=>{const p=charger();for(const niveau of [0,1]){const a=hash(p.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({niveau,saison,vent:1})),a);for(const graine of [NaN,Infinity,-Infinity,null,{}])assert.equal(hash(p.creer({niveau,graine})),a);}assert.equal(hash(p.creer()),hash(p.creer(null)));assert.equal(hash(p.creer()),hash(p.creer({niveau:'1'})));});
test('pas de partage mutable entre créations',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
