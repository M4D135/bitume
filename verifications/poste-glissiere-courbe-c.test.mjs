import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='glissiere-courbe-c', source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source), empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,475,20261214,-17,0xffffffff,'acier',''];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.o=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(o)',ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function volumes(piece){
  const edges=new Map(),vertices=new Map(),parent=piece.tri.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);}
  piece.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v);if(!edges.has(k))edges.set(k,[]);
    const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const e of edges.values()){assert.equal(e.length,2,piece.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,piece.nom+' arête orientée');}
  const v=new Map();piece.tri.forEach((t,i)=>{const r=root(i);if(!v.has(r))v.set(r,{o:t[0],n:0});const q=v.get(r),[a,b,c]=t.slice(0,3).map(p=>sub(p,q.o));q.n+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.n>0,piece.nom+' volume extérieur');
  return v.size;
}
const station=p=>25*Math.atan2(p[0],25-p[2]);
function verifier(pieces,niveau){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let n=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-glissiere-courbe-c-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,1.125);assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    n+=p.tri.length;assert.ok(p.tri.length>0);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[i][k]);max[k]=Math.max(max[k],t[i][k]);}else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-12,p.nom+' triangle dégénéré');for(const q of t.slice(3))assert.ok(dot(f,q)/a>1e-8,p.nom+' normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
    const nb=volumes(p);
    if(p.nom.endsWith('-acier')||p.nom.endsWith('-recouvrement')){
      assert.equal(nb,2,'deux lisses');const s=p.tri.flatMap(t=>t.slice(0,3).map(station));const amont=p.nom.endsWith('-acier');
      assert.ok(Math.abs(Math.min(...s)-(amont?-2:-.1))<1e-8);assert.ok(Math.abs(Math.max(...s)-(amont?.1:2))<1e-8);
      // À la lèvre, le rayon est celui de l'axe plus le profil (24 mm).
      for(const q of p.tri.flatMap(t=>t.slice(0,3)))if(Math.abs(Math.abs(station(q))-2)<1e-8){const r=Math.hypot(q[0],25-q[2]);assert.ok(r>25.013&&r<25.1);}
    }
    if(p.nom.endsWith('-poteaux'))assert.equal(nb,6,'deux profils H, trois éléments chacun');
    if(p.nom.endsWith('-entretoises'))assert.equal(nb,4);
    if(p.nom.endsWith('-boulons'))assert.equal(nb,niveau?2:12);
  }
  assert.equal(n,niveau?464:3448);assert.ok(n<=(niveau?500:3500));assert.ok(lisses>0);
  assert.equal(min[1],0);assert.ok(max[1]>.88&&max[1]<.90);assert.ok(max[0]-min[0]>4&&max[0]-min[0]<4.02);assert.ok(max[2]-min[2]<.44);
  assert.ok(noms.has('poste-'+nom+'-boulons'));return n;
}
test('module autonome et placement',()=>{const {placement,creer}=charger();assert.equal(placement.raccord,4);assert.equal(placement.pas,4);assert.equal(placement.souplesse,0);assert.ok(placement.rayon>=2.02);assert.ok(placement.recul[0]>=0&&placement.recul[1]>=placement.recul[0]);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|import)\s*\(/);assert.equal(empreinte(creer()),empreinte(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);});
test('saisons et vent sans effet sur acier fixe; repli des entrées invalides',()=>{const {creer}=charger();for(const niveau of [0,1]){const e=empreinte(creer({niveau}));for(const saison of ['printemps','ete','automne','hiver',null])assert.equal(empreinte(creer({niveau,saison,vent:1})),e);for(const graine of [null,NaN,Infinity,{},[]])assert.equal(empreinte(creer({niveau,graine})),e);}});
test('déterminisme inter-VM, diversification et absence de partage mutable',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({niveau,graine}),x=a.creer(o),e=empreinte(x);hashes.add(e);a.creer({graine:99,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),e);assert.equal(empreinte(b.creer(o)),e);x[0].tri[0][0][0]=42;x[0].couleur[0]=42;assert.equal(empreinte(a.creer(o)),e);}assert.equal(hashes.size,graines.length);}});
