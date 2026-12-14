import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='volant-trois-branches-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const materials=new Set([1.125,1.25,7,28,29.125]);
function charger(){const interdit=()=>{throw Error('API interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);assert.equal(Object.keys(c.BITUME.poste).length,2);
  return c.BITUME.poste[nom];}
// Vérifie fermeture, orientation et genre de chaque composante, y compris les trous.
function volumes(p){const ids=new Map(),edges=new Map(),parents=[],verts=[];
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const vertex=x=>{const k=JSON.stringify(x);if(!ids.has(k)){ids.set(k,ids.size);parents.push(parents.length);verts.push(x);}return ids.get(k);};
  const faces=p.tri.map(t=>t.slice(0,3).map(vertex));
  for(const f of faces)for(let i=0;i<3;i++){const a=f[i],b=f[(i+1)%3];parents[root(a)]=root(b);const k=Math.min(a,b)+','+Math.max(a,b);
    if(!edges.has(k))edges.set(k,{a,n:0,s:0});const e=edges.get(k);e.n++;e.s+=a<b?1:-1;}
  const stats=new Map();for(let i=0;i<verts.length;i++){const r=root(i);if(!stats.has(r))stats.set(r,{v:0,e:0,f:0,volume:0,origine:verts[i]});stats.get(r).v++;}
  for(const e of edges.values()){assert.equal(e.n,2,p.nom+' arête ouverte');assert.equal(e.s,0,p.nom+' orientation');stats.get(root(e.a)).e++;}
  for(const f of faces){const s=stats.get(root(f[0]));s.f++;const [a,b,c]=f.map(i=>sub(verts[i],s.origine));s.volume+=dot(a,cross(b,c))/6;}
  for(const s of stats.values())assert.ok(s.volume>0,p.nom+' volume extérieur');
  return [...stats.values()].map(s=>s.v-s.e+s.f);}
function verifier(ps,niveau){assert.ok(ps.length<=14&&ps.length>=5);const names=new Set();const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  for(const p of ps){assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);assert.ok(materials.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle dégénéré');
      for(let j=0;j<3;j++){for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}assert.ok(Math.abs(Math.hypot(...t[j+3])-1)<1e-6);assert.ok(dot(f,t[j+3])/a>1e-8,p.nom+' normale inversée');}
      if(t[3].some((x,i)=>Math.abs(x-t[4][i])>1e-5))lisses++;}
    const euler=volumes(p);if(p.nom.endsWith('-cuir'))assert.deepEqual(euler,[0]);else if(p.nom.endsWith('-branches-percees'))assert.deepEqual(euler,[0,0,0]);else if(p.nom.endsWith('-six-vis'))assert.deepEqual(euler,[2,2,2,2,2,2]);else assert.ok(euler.every(x=>x===2));}
  assert.ok(n<=(niveau===1?900:6000));assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.30)<1e-8);assert.ok(Math.abs(max[2]-min[2]-.30)<1e-8);assert.ok(max[0]-min[0]<.05);assert.ok(min[0]<-.025);return n;}
test('enveloppe autonome, placement et taille du fichier',()=>{const p=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(p.placement.rayon,.15);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.raccord,0);assert.equal(p.placement.recul.length,2);assert.ok(p.placement.pas>0);assert.equal(hash(p.creer()),hash(p.creer({})));});
for(const niveau of [0,1])test('cotes, normales, volumes, perçages et budget LOD '+niveau,()=>{const p=charger();for(const graine of [0,46,-17,0xffffffff,'cockpit',''])verifier(p.creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet sur une pièce mécanique, entrées limites',()=>{const p=charger(),q=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:'ferro',niveau}),h=hash(p.creer(o));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(p.creer({...o,saison,vent:1})),h);p.creer({graine:999,niveau:1-niveau});assert.equal(hash(p.creer(o)),h);assert.equal(hash(q.creer(o)),h);assert.equal(hash(p.creer({niveau,graine:NaN})),hash(p.creer({niveau,graine:Infinity})));assert.equal(hash(p.creer({niveau,graine:NaN})),hash(p.creer({niveau})));}
  assert.notEqual(hash(p.creer({graine:0})),hash(p.creer({graine:123456})));assert.ok(verifier(p.creer(),0)>verifier(p.creer({niveau:1}),1));});
test('créations indépendantes et registre intact',()=>{const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);});
