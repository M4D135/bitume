import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='camera-bord-e';
const source=readFileSync(new URL('../src/poste/camera-bord-e.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/camera-bord-e.js'});
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'régie','', 'automne'];
const saisons=['printemps','ete','automne','hiver'];
const mats=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,26,27,28,29.125]);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),
    WebSocket:interdit('WebSocket'),require:interdit('require'),performance:{now:interdit('now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=c.BITUME.poste[nom];
  return {poste,creer(o){c.o=o;try{return vm.runInContext("BITUME.poste['camera-bord-e'].creer(o)",c,{timeout:2000});}finally{delete c.o;}}};
}
// Vérifie chaque arête orientée, puis le volume signé de chaque composante fermée.
function volumes(p){
  const points=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function id(v){const k=JSON.stringify(v);if(!points.has(k))points.set(k,points.size);return points.get(k);}
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),sens=u<v?1:-1;
    if(!edges.has(k))edges.set(k,[]);const e=edges.get(k);if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,sens]);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const v=new Map();p.tri.forEach((t,i)=>{const k=root(i);if(!v.has(k))v.set(k,{o:t[0],s:0});const q=v.get(k);
    const [a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));q.s+=dot(a,cross(b,c))/6;});
  for(const q of v.values())assert.ok(q.s>0,p.nom+' volume positif : '+q.s);
}
function verifier(pieces,niveau,rayon){
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisses=0;
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){assert.match(p.nom,/^poste-camera-bord-e-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(mats.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){assert.equal(t.length,6);for(const [i,v] of t.entries()){
      assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' fini');
      if(i<3){for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}assert.ok(Math.hypot(v[0],v[2])<=rayon+1e-8);}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,p.nom+' normale unitaire');
    }
    const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
    assert.ok(aire>1e-12,p.nom+' triangle non dégénéré');for(const v of ns)assert.ok(dot(n,v)/aire>1e-8,p.nom+' normale extérieure');
    if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6||Math.abs(v-ns[2][i])>1e-6))lisses++;
    }volumes(p);
  }
  for(const k of ['housse','cable','pareSoleil','optique','carbone','alu','gomme'])assert.ok(noms.has('poste-'+nom+'-'+k));
  assert.ok(total<=(niveau===0?1750:250),'demi-budget');assert.ok(lisses>0);
  assert.ok(Math.abs(min[1])<1e-8,'au sol');assert.ok(Math.abs(max[1]-1.7)<1e-8,'hauteur 1,70 m');
  assert.ok(max[0]-min[0]>1&&max[2]-min[2]>.85,'écartement du trépied');return total;
}
test('module autonome et placement',()=>{const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random|\b(?:import|export)\s/);
  assert.equal(hash(creer()),hash(creer({})));});
for(const niveau of [0,1])test('géométrie, volumes, normales et budget LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)assert.equal(verifier(creer({graine,niveau}),niveau,poste.placement.rayon),niveau===0?1750:250);
});
test('déterminisme, saisons inertes (objet non végétal), graines et appels intercalés',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const empreintes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));empreintes.add(h);
      a.creer({graine:47,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
    }assert.equal(empreintes.size,graines.length);
  }
});
test('défauts, entrées hors domaine et indépendance des tableaux',()=>{const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,0,false,'',{}, {graine:NaN},{graine:Infinity},{graine:[]},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),attendu=hash(b);a[0].couleur[0]=10;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),attendu);assert.equal(hash(creer({niveau})),attendu);}
});
