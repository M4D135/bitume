import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='casque-pilote-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const saisons=['printemps','ete','automne','hiver'];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const module=ctx.BITUME.poste[nom];
  return {module,creer(o){ctx.options=o;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
// La peinture est intégrée à la coque : vérifier la fermeture sur toutes
// les matières réunies, puis celle de la visière indépendamment.
function volumes(tris){
  const sommets=new Map(),edges=new Map(),parent=tris.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const index=p=>{const k=JSON.stringify(p);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  tris.forEach((tri,i)=>{const ids=tri.slice(0,3).map(index);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(k)||[];
    if(e.length)parent[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);edges.set(k,e);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,'arête fermée '+k);assert.equal(e[0][1]+e[1][1],0,'arête orientée '+k);}
  const vs=new Map();tris.forEach((tri,i)=>{const k=root(i);if(!vs.has(k))vs.set(k,{o:tri[0],v:0});const e=vs.get(k),[a,b,c]=tri.slice(0,3).map(p=>sub(p,e.o));e.v+=dot(a,cross(b,c))/6;});
  for(const {v} of vs.values())assert.ok(v>1e-14,'volume positif '+v);
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=7&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  for(const p of pieces){assert.match(p.nom,/^poste-casque-pilote-e-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,'triangle dégénéré');
      for(const v of t.slice(3)){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,face)/aire>1e-8,'normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-4)lisses++;
    }
  }
  for(const k of ['coque','filets','doublure','joint','visiere','platines','events'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(lisses>0);assert.ok(total<=(niveau===0?2750:450),'demi-budget '+total);
  assert.ok(Math.abs(min[1])<1e-9);assert.ok(Math.abs(max[1]-.296)<1e-9);
  assert.ok(max[0]-min[0]>.28&&max[0]-min[0]<.35);assert.ok(max[2]-min[2]>.25&&max[2]-min[2]<.30);
  const vis=pieces.find(p=>p.nom.endsWith('-visiere'));assert.ok(vis.tri.every(t=>t.slice(0,3).every(v=>v[1]>.12&&v[1]<.21)));
  volumes(pieces.flatMap(p=>p.tri));volumes(vis.tri);
  const rouge=pieces.find(p=>p.nom.endsWith('-filets'));assert.ok(rouge.tri.every(t=>t.slice(0,3).every(v=>v[1]>=.036&&v[1]<=.042||v[1]>=.222&&v[1]<=.228)));
  return total;
}
test('registre autonome, placement et taille du module',()=>{
  const {module,creer}=charger();assert.equal(typeof module.creer,'function');assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);assert.ok(module.placement.rayon>=.17&&module.placement.pas>.32);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1]){
  test('géométrie, normales, enveloppe, fermeture et demi-budget LOD '+niveau,()=>{const {creer}=charger();assert.equal(verifier(creer({niveau}),niveau),niveau===0?2360:438);});
  test('déterminisme, saisons neutres, indépendance LOD '+niveau,()=>{
    const a=charger(),b=charger(),base=hash(a.creer({niveau}));
    for(const saison of saisons)for(const graine of [0,46,-17,'casque',NaN,Infinity]){const o=Object.freeze({niveau,saison,graine,vent:.9});assert.equal(hash(a.creer(o)),base);assert.equal(hash(b.creer(o)),base);}
    const pieces=a.creer({niveau});pieces[0].couleur[0]=42;pieces[0].tri[0][0][0]=42;pieces[0].tri[0][3][0]=42;assert.equal(hash(a.creer({niveau})),base);
  });
}
test('options hors domaine : repli stable et LOD réduit',()=>{const {creer}=charger(),base=hash(creer());for(const o of [null,false,0,'1',{niveau:'1'},{niveau:NaN},{niveau:2}])assert.equal(hash(creer(o)),base);assert.notEqual(hash(creer({niveau:1})),base);});
