import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='ronce-bord-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,464,-17,0xffffffff,20261214,'ronce',''], saisons=['printemps','ete','automne','hiver'];
function charger(){const interdit=()=>{throw Error('dépendance interdite');};const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});const temoin={};const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,document:undefined,fetch:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});new vm.Script(source).runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());return c.BITUME.poste[nom];}
function volumes(p){const ids=new Map(),edges=new Map(),parent=p.tri.map((_,i)=>i);const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function id(v){const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){const v=a[j],w=a[(j+1)%3],k=Math.min(v,w)+','+Math.max(v,w);if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,v<w?1:-1]);}});
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const comps=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,{o:t[0],v:0});const q=comps.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});for(const q of comps.values())assert.ok(q.v>0,p.nom+' volume extérieur');return comps.size;
}
function verifier(pieces,niveau,saison){let n=0,smooth=0,feuilles=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],names=new Set();assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-ronce-bord-c-/);assert.equal(p.groupe,nom);assert.ok(!names.has(p.nom));names.add(p.nom);assert.ok([17,26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length);n+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle dégénéré');for(let j=0;j<3;j++){const v=t[j],q=t[j+3];assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(f,q)/a>1e-8,p.nom+' normale sortante');for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}if(Math.hypot(...sub(t[3],t[4]))>1e-4)smooth++;}
    const c=volumes(p);if(p.nom.includes('folioles'))feuilles+=c;
  }
  assert.ok(n<=(niveau===0?2600:400));assert.ok(smooth>0);assert.ok(Math.abs(min[1])<1e-8&&max[1]>.32&&max[1]<.90);assert.ok(Math.abs(max[2]-min[2]-1.4)<1e-9);assert.ok(max[0]-min[0]<1.9);assert.equal(feuilles,niveau===1?15:saison==='hiver'?30:54);assert.ok([...names].some(x=>x.endsWith('aiguillons')));assert.equal([...names].some(x=>x.includes('mures')),saison==='ete'||saison==='automne');assert.equal([...names].some(x=>x.endsWith('coeurs')),saison==='printemps');return n;
}
test('enveloppe, placement et source autonome',()=>{const p=charger(),x=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.ok(x.recul[0]>=0&&x.recul[1]>=x.recul[0]&&x.pas>0&&x.souplesse>=0&&x.souplesse<=1&&x.rayon>=.7&&x.raccord===0);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bdocument\b/);});
for(const niveau of [0,1])test('géométrie fermée, cotes, saisons, budget LOD '+niveau,()=>{const p=charger();for(const graine of graines)for(const saison of saisons)for(const vent of [-1,0,1])verifier(p.creer({graine,niveau,saison,vent}),niveau,saison);});
test('déterminisme, vent, saison et isolation des tableaux',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const o=Object.freeze({graine:'ronce',niveau,saison:'automne',vent:.4});const p=a.creer(o),h=hash(p);assert.equal(h,hash(b.creer(o)));assert.notEqual(h,hash(a.creer({...o,graine:1})));assert.notEqual(h,hash(a.creer({...o,vent:-.4})));assert.notEqual(h,hash(a.creer({...o,saison:'ete'})));p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(h,hash(a.creer(o)));}assert.equal(hash(a.creer()),hash(a.creer({graine:NaN,saison:'inconnue',niveau:NaN,vent:Infinity})));assert.equal(hash(a.creer()),hash(a.creer({saison:'automne'})));});
