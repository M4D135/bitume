import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='boite-arriere-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=k=>()=>{throw new Error('Dépendance interdite : '+k);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifierVolumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  for(const [i,t] of p.tri.entries()){
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
      if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);}
  }
  for(const e of edges.values()){assert.equal(e.length,2,p.nom+' arête fermée');assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation');}
  const volumes=new Map();for(const [i,t] of p.tri.entries()){const r=root(i);if(!volumes.has(r))volumes.set(r,{origine:t[0],v:0});const q=volumes.get(r),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.origine));q.v+=dot(a,cross(b,c))/6;}
  for(const q of volumes.values())assert.ok(q.v>0,p.nom+' volume positif');
}
function verifier(ps,niveau){
  const names=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  assert.ok(Array.isArray(ps)&&ps.length>0&&ps.length<=14);
  for(const p of ps){assert.match(p.nom,/^poste-boite-arriere-a-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),area=Math.hypot(...f);assert.ok(area>1e-12,p.nom+' triangle non dégénéré');for(const n of [na,nb,nc])assert.ok(dot(f,n)/area>1e-8,p.nom+' normale sortante');if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;}
    verifierVolumes(p);
  }
  for(const k of ['carter','nervures','flasques','arbres','soufflets','triangles','ancrages','moyeux'])assert.ok(names.has('poste-'+nom+'-'+k));
  if(niveau===0)for(const k of ['boulons','joint','colliers','bouchons'])assert.ok(names.has('poste-'+nom+'-'+k));
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?6000:900));assert.ok(Math.abs(max[0]-min[0]-.55)<1e-8);assert.ok(Math.abs(min[1])<1e-8&&max[1]>.26&&max[1]<.32);assert.ok(Math.abs(max[2]+min[2])<1e-8&&max[2]>.5&&max[2]<.55);return total;
}
test('registre autonome, taille et placement',()=>{const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);const p=poste.placement;assert.ok(p.recul.length===2&&p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>0&&p.rayon>=.60&&p.raccord===0&&p.souplesse===0);assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of [0,46,-17,0xffffffff,'magnésium',''])verifier(creer({niveau,graine}),niveau);});
test('saisons et vent sans effet mécanique',()=>{const {creer}=charger();for(const niveau of [0,1]){const h=hash(creer({niveau,graine:71}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(creer({niveau,graine:71,saison,vent:.9})),h);}});
test('déterminisme, valeurs invalides et LOD réduit',()=>{const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of [0,46,-17,'magnésium']){const o=Object.freeze({niveau,graine}),h=hash(a.creer(o));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);}for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));assert.ok(verifier(a.creer({niveau:1}),1)<verifier(a.creer({niveau:0}),0));});
test('créations indépendantes et entrées préservées',()=>{const {creer}=charger(),o=Object.freeze({niveau:0,graine:12}),a=creer(o),b=creer(o),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);});
