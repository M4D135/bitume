import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='volant-trois-branches-c';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,494,-17,0xffffffff,'cuir','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {placement:ctx.BITUME.poste[nom].placement,creer(options){ctx.options=options;return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}};
}
// Vérifie chaque arête, l'orientation, le volume signé et le genre topologique.
// La jante et chacune des trois branches percées doivent avoir genre 1.
function topologie(piece){
  const ids=new Map(),edges=new Map(),points=[],parent=[];
  function id(p){const cle=JSON.stringify(p);if(!ids.has(cle)){ids.set(cle,points.length);parent.push(points.length);points.push(p);}return ids.get(cle);}
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const faces=piece.tri.map(t=>t.slice(0,3).map(id));
  for(const f of faces)for(let k=0;k<3;k++){
    const a=f[k],b=f[(k+1)%3];parent[root(a)]=root(b);
    const cle=Math.min(a,b)+','+Math.max(a,b);const e=edges.get(cle)||{a,n:0,s:0};e.n++;e.s+=a<b?1:-1;edges.set(cle,e);
  }
  const comp=new Map();
  const get=i=>{const r=root(i);if(!comp.has(r))comp.set(r,{v:0,e:0,f:0,volume:0,origine:points[i]});return comp.get(r);};
  for(let i=0;i<points.length;i++)get(i).v++;
  for(const e of edges.values()){assert.equal(e.n,2,piece.nom+' : arête fermée');assert.equal(e.s,0,piece.nom+' : orientation');get(e.a).e++;}
  for(const f of faces){const c=get(f[0]);c.f++;const [a,b,d]=f.map(i=>sub(points[i],c.origine));c.volume+=dot(a,cross(b,d))/6;}
  for(const c of comp.values())assert.ok(c.volume>0,piece.nom+' : volume extérieur');
  return [...comp.values()].map(c=>c.v-c.e+c.f);
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let triangles=0,lisses=0;
  assert.ok(pieces.length<=14&&pieces.length>=5);
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([1.125,1.25,28,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' : aire');
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale extérieure');}
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const topo=topologie(p);
    if(p.nom.endsWith('-cuir'))assert.equal(JSON.stringify(topo),'[0]');
    else if(p.nom.endsWith('-branches'))assert.equal(JSON.stringify(topo),'[0,0,0]');
    else if(p.nom.endsWith('-vis'))assert.equal(JSON.stringify(topo),'[2,2,2,2,2,2]');
    else assert.ok(topo.every(v=>v===2));
  }
  assert.equal(triangles,niveau===0?5936:872);assert.ok(triangles<=(niveau===0?6000:900));assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(Math.abs(max[1]-.30)<1e-8);
  assert.ok(Math.abs(max[2]-min[2]-.30)<1e-8);assert.ok(min[0]>=-.021&&max[0]<=.014);
  for(const s of ['cuir','branches','embase','moyeu','vis'])assert.ok(noms.has('poste-'+nom+'-'+s));
  assert.equal(noms.has('poste-'+nom+'-couture'),niveau===0);
}
test('registre isolé, placement, taille et autonomie',()=>{
  const {placement}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(placement.rayon,.15);assert.equal(placement.raccord,0);assert.equal(placement.souplesse,0);
  assert.ok(placement.pas>0&&placement.recul.length===2&&placement.recul[0]<=placement.recul[1]);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons neutres, options et absence de mémoire mutable',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,494,-17,'cuir']){
    const o=Object.freeze({niveau,graine});const attendu=hash(a.creer(o));
    a.creer({niveau:1-niveau,graine:1});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),attendu);
    const p=a.creer(o);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(o)),attendu);
  }
  const attendu=hash(a.creer());for(const o of [null,{},false,{graine:NaN},{niveau:2}])assert.equal(hash(a.creer(o)),attendu);
  assert.notEqual(hash(a.creer({graine:0})),hash(a.creer({graine:1})));
});
