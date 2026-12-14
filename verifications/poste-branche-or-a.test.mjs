import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='branche-or-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'érable',''];
const saisons=['automne','printemps','ete','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:c.BITUME.poste[nom].placement,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['branche-or-a'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};}
// Vérifie chaque composante fermée par incidence, orientation des arêtes et volume signé.
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const x=a[j],y=a[(j+1)%3],k=Math.min(x,y)+','+Math.max(x,y),dir=x<y?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,dir]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' arête orientée');}
  const v=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],sum:0});const q=v.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.sum+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.sum>0,p.nom+' volume positif');return v.size;}
function verifier(pieces,niveau,saison,placement){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,feuilles=0,lisse=0;
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){assert.match(p.nom,/^poste-branche-or-a-/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let j=0;j<6;j++){const v=t[j];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),'NaN/infini');if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}assert.ok(Math.hypot(v[0],v[2])<=placement.rayon+1e-8);}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,'normale unitaire');}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,'triangle dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/a>0,'normale extérieure');if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisse++;}
    const n=volumes(p);if(p.mat===27)feuilles+=n;}
  assert.ok(lisse>0);assert.ok(total<=(niveau===1?500:3000),String(total));assert.ok(Math.abs(max[2]-min[2]-2.6)<1e-8);assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>.22&&max[1]<1.5);assert.ok(max[0]-min[0]<1.4);
  assert.equal(feuilles,saison==='hiver'?0:niveau===1?14:56);return total;}
test('registre isolé, placement, taille et autonomie',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(placement.raccord,0);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(placement.pas>0&&placement.rayon>0&&placement.souplesse>=0&&placement.souplesse<=1);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('normales, volumes, cotes, saisons, budgets LOD '+niveau,()=>{const {creer,placement}=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [0,1,-1])verifier(creer({graine,niveau,saison,vent}),niveau,saison,placement);});
test('variations saisonnières, hiver sans feuilles, graines et repli',()=>{const {creer}=charger();for(const niveau of [0,1]){const opts={graine:46,niveau};const f=saison=>creer({...opts,saison});assert.notEqual(hash(f('ete')),hash(f('automne')));assert.notEqual(hash(f('printemps')),hash(f('ete')));assert.equal(hash(f('automne')),hash(f('inconnue')));assert.ok(f('hiver').every(p=>p.mat===26));assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);for(const graine of [null,NaN,Infinity,{},undefined])assert.equal(hash(creer({niveau,graine})),hash(creer({niveau})));assert.equal(hash(creer({...opts,vent:NaN})),hash(creer(opts)));}});
test('déterminisme inter-VM, options immuables, tableaux indépendants',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){const o=Object.freeze({graine,niveau,saison:'automne',vent:.3});const p=a.creer(o),h=hash(p);a.creer({graine:7,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);const q=b.creer(o);assert.equal(hash(q),h);p[0].couleur[0]=1;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),h);assert.equal(hash(a.creer(o)),h);}});
