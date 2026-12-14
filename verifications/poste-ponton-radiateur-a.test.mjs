import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='ponton-radiateur-a';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),document:undefined,window:undefined}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.opts=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(opts)',c,{timeout:2000});}finally{delete c.opts;}}};
}
// Vérifier les arêtes de chaque composante fermée et son volume signé.
function volumes(p){
  const sommets=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  p.tri.forEach((tri,i)=>{const a=tri.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);
    if(e.length)parents[racine(i)]=racine(e[0][0]);e.push([i,u<v?1:-1]);
  }});
  for(const [cle,e] of edges){assert.equal(e.length,2,p.nom+' arête '+cle);assert.equal(e[0][1]+e[1][1],0,p.nom+' sens '+cle);}
  const comp=new Map();p.tri.forEach((tri,i)=>{const r=racine(i);if(!comp.has(r))comp.set(r,{origine:tri[0],v:0});
    const o=comp.get(r),[a,b,c]=tri.slice(0,3).map(v=>sub(v,o.origine));o.v+=dot(a,cross(b,c))/6;});
  for(const o of comp.values())assert.ok(o.v>1e-14,p.nom+' volume '+o.v);
}
function verifier(P,niveau){
  assert.ok(Array.isArray(P)&&P.length>0&&P.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of P){
    assert.match(p.nom,/^poste-ponton-radiateur-a-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' normale');
    }
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);
    assert.ok(aire>1e-12,p.nom+' triangle dégénéré');for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale extérieure');
    if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }volumes(p);
  }
  assert.ok(total<=(niveau===0?5000:800));assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-1.10)<1e-8);assert.ok(Math.abs(min[1])<1e-8);
  assert.ok(max[1]>=.39&&max[1]<=.42);assert.ok(max[2]-min[2]>.40&&max[2]-min[2]<.48);
  for(const suffixe of ['rouge','blanc','conduit','matrice','ailettes','deflecteurs'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  // Les ouvertures sont des anneaux, aucun disque dans le passage central.
  const coque=P.find(p=>p.nom.endsWith('-rouge'));
  for(const x of [-.55,.55]){
    const plan=coque.tri.filter(t=>t.slice(0,3).every(v=>Math.abs(v[0]-x)<1e-10));
    assert.ok(plan.length>0);const cy=x>0?.201:.106,cz=x>0?-.006:.025;
    for(const t of plan){const centre=t.slice(0,3).reduce((a,v)=>a.map((w,i)=>w+v[i]/3),[0,0,0]);assert.ok(Math.hypot(centre[1]-cy,centre[2]-cz)>.05);}
  }
  const ailettes=P.find(p=>p.nom.endsWith('-ailettes'));
  assert.ok(ailettes.tri.every(t=>t.slice(0,3).every(v=>v[0]<.40&&v[0]>.25)),'radiateur en retrait');
  return total;
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.equal(typeof poste.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(poste.placement.recul.length===2);assert.equal(poste.placement.souplesse,0);assert.equal(poste.placement.raccord,0);assert.ok(poste.placement.rayon>=.55);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes, ouvertures et budget LOD '+niveau,()=>{
  const {creer}=charger();const total=verifier(creer({niveau,graine:46}),niveau);console.log('LOD '+niveau+' : '+total+' triangles');
});
test('saisons, vent, graines et deux VM : mécanique invariante',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const ref=hash(a.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,1,-17,0xffffffff,'ponton',NaN]){
      const o=Object.freeze({niveau,saison,graine,vent:1});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    }
  }
});
test('LOD réduit, défauts et absence de partage mutable entre créations',()=>{
  const {creer}=charger(),def=hash(creer());for(const o of [undefined,null,false,0,'1',{}, {niveau:'1'}, {niveau:NaN}])assert.equal(hash(creer(o)),def);
  const compter=P=>P.reduce((s,p)=>s+p.tri.length,0);assert.ok(compter(creer({niveau:1}))<compter(creer()));
  const a=creer(),b=creer();a[0].tri[0][0][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),def);assert.equal(hash(creer()),def);
});
