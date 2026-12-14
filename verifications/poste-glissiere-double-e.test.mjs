import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='glissiere-double-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,660,20261214,-17,0xffffffff,'ferro',''];
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {poste:ctx.BITUME.poste[nom],creer(options){ctx.options=options;try{return vm.runInContext("BITUME.poste['"+nom+"'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function volumes(p){
  const edges=new Map(),vertices=new Map(),parent=p.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const composants=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!composants.has(k))composants.set(k,{o:t[0],v:0});const q=composants.get(k),[a,b,c]=t.slice(0,3).map(v=>sub(v,q.o));q.v+=dot(a,cross(b,c))/6;});
  for(const q of composants.values())assert.ok(q.v>1e-12,p.nom+' volume positif');
  return composants.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length<=14&&pieces.length>=4);const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-glissiere-double-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);assert.equal(p.groupe,nom);assert.equal(p.mat,1.125);assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const v of t.slice(3))assert.ok(dot(v,n)/aire>1e-8,p.nom+' normale extérieure');if(t[3].some((v,j)=>Math.abs(v-t[4][j])>1e-5))lisses++;
    }
    const n=volumes(p);if(p.nom.endsWith('poteaux-h'))assert.equal(n,2);if(p.nom.endsWith('entretoises'))assert.equal(n,4);if(p.nom.endsWith('boulons'))assert.equal(n,12);if(p.nom.includes('lisse-'))assert.equal(n,1);
  }
  assert.ok(lisses>0);assert.ok(total<=(niveau===1?250:1750));assert.equal(min[0],-2);assert.equal(max[0],2);assert.equal(min[1],0);assert.ok(max[1]>.94&&max[1]<.97);assert.ok(min[2]>-.13&&max[2]<.31);return total;
}
test('module autonome, placement et taille',()=>{const {poste,creer}=charger();assert.equal(poste.placement.raccord,4);assert.equal(poste.placement.pas,4);assert.equal(poste.placement.souplesse,0);assert.ok(poste.placement.recul[0]>=0&&poste.placement.recul[1]>=poste.placement.recul[0]);assert.ok(poste.placement.rayon>=2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|Image|XMLHttpRequest|WebSocket)\b/);assert.equal(empreinte(creer()),empreinte(creer({})));});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et demi-budget N'+niveau,()=>{const {creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau),niveau?248:1344);});
test('raccords invariants, deux ondes par lisse et poteaux tous les 2 m',()=>{
  const {creer}=charger();
  const profil=(p,x)=>[...new Set(p.tri.flatMap(t=>t.slice(0,3)).filter(v=>v[0]===x).map(v=>JSON.stringify(v.slice(1))))].sort();
  for(const niveau of [0,1]){const a=creer({graine:1,niveau}),b=creer({graine:2,niveau});for(let i=0;i<2;i++){assert.deepEqual(profil(a[i],2),profil(b[i],-2));const v=profil(a[i],2).map(JSON.parse);const h=i?.80:.45;for(const y of [h-.085,h+.085])assert.ok(v.some(q=>Math.abs(q[0]-y)<1e-9&&q[1]<-.07));assert.ok(v.some(q=>Math.abs(q[0]-h)<1e-9&&q[1]>=0));}const x=a[2].tri.flatMap(t=>t.slice(0,3)).map(v=>v[0]);assert.ok(x.every(v=>Math.abs(Math.abs(v)-1)<=.065));assert.ok(x.some(v=>v<0)&&x.some(v=>v>0));}
});
test('déterminisme, diversité, saisons et entrées invalides',()=>{const a=charger(),b=charger();for(const niveau of [0,1]){const hashes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau}),h=empreinte(a.creer(o));hashes.add(h);a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:1})),h);}assert.equal(hashes.size,graines.length);const d=empreinte(a.creer({niveau}));for(const graine of [null,NaN,Infinity,-Infinity,{},[]])assert.equal(empreinte(a.creer({niveau,graine})),d);}const d=empreinte(a.creer());for(const o of [null,undefined,0,false,'x',{}, {niveau:'1'}, {niveau:NaN}])assert.equal(empreinte(a.creer(o)),d);});
test('créations indépendantes sans tableaux partagés entre appels',()=>{const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=empreinte(b);a[0].couleur[0]=42;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(empreinte(b),h);assert.equal(empreinte(creer({niveau})),h);}});
