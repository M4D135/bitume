import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='boite-arriere-d';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines=[0,1,599,-17,0xffffffff,20261214,'magnesium','',NaN,Infinity,null];
function charger(){const interdit=()=>{throw Error('dépendance interdite')};const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  return {placement:ctx.BITUME.poste[nom].placement,creer(o){ctx.options=o;try{return vm.runInContext(`BITUME.poste['${nom}'].creer(options)`,ctx,{timeout:2000})}finally{delete ctx.options}}};}
// Vérifie chaque arête et le volume signé de chaque composante indépendante.
function volumes(piece){const vertices=new Map(),edges=new Map(),parent=piece.tri.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  function id(v){const k=JSON.stringify(v);if(!vertices.has(k))vertices.set(k,vertices.size);return vertices.get(k)}
  for(const [i,t] of piece.tri.entries()){const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const es=edges.get(k);if(es.length)parent[root(i)]=root(es[0].i);es.push({i,sens});}}
  for(const es of edges.values()){assert.equal(es.length,2,piece.nom+' arête fermée');assert.equal(es[0].sens+es[1].sens,0,piece.nom+' orientation');}
  const comp=new Map();piece.tri.forEach((t,i)=>{const k=root(i);if(!comp.has(k))comp.set(k,{o:t[0],v:0});const c=comp.get(k);const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;});
  for(const c of comp.values())assert.ok(c.v>0,piece.nom+' volume extérieur');}
function verifier(pieces,niveau){assert.ok(pieces.length>0&&pieces.length<=14);let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  for(const p of pieces){assert.match(p.nom,/^poste-boite-arriere-d-.+$/);assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);}
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,p.nom+' normale sortante');if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;}
    volumes(p);}
  assert.ok(total<=(niveau===1?900:6000),`budget ${total}`);assert.ok(lisses>0);
  assert.ok(Math.abs(max[0]-min[0]-.55)<1e-8,'longueur 0,55 m');assert.ok(Math.abs(min[1])<1e-8,'sol y=0');
  assert.ok(max[1]>.3&&max[1]<.37);assert.ok(max[2]-min[2]>.85&&max[2]-min[2]<.92);
  for(const suffixe of ['carter-magnesium','couvercle','portees-usinees','boulonnerie','cardans','soufflets','triangles','rotules','patine','frottements'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  return total;}

test('module autonome, taille et placement',()=>{const {placement,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);assert.ok(placement.rayon>=.447);assert.ok(placement.pas>=.9);assert.equal(JSON.stringify(placement.recul),'[0,0]');
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);});
test('déterminisme, saisons sans effet mécanique, LOD et variantes de patine',()=>{const a=charger(),b=charger();
  for(const niveau of [0,1]){const opts=Object.freeze({graine:599,niveau,saison:'automne',vent:0});const h=hash(a.creer(opts));
    a.creer({graine:3,niveau:1-niveau});assert.equal(hash(a.creer(opts)),h);assert.equal(hash(b.creer(opts)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...opts,saison,vent:1})),h);
    assert.notEqual(hash(a.creer({...opts,graine:600})),h);}
  const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));});
test('options invalides, aucune donnée mutable partagée',()=>{const {creer}=charger(),def=hash(creer());
  for(const o of [null,false,0,'',{}])assert.equal(hash(creer(o)),def);for(const graine of [null,NaN,Infinity,{}])assert.equal(hash(creer({graine})),def);
  for(const niveau of [null,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);
  const a=creer({graine:599}),b=creer({graine:599}),h=hash(b);a[0].couleur[0]=9;a[0].tri[0][0][0]=9;a[0].tri[0][3][0]=9;assert.equal(hash(b),h);assert.equal(hash(creer({graine:599})),h);});
