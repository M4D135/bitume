import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='gravier-bord-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const graines=[0,1,666,46,20261214,-17,0xffffffff,'gravier','', 'lisière'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(o){contexte.options=o;try{return vm.runInContext('BITUME.poste["gravier-bord-e"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie le maillage fermé par arête et reconstitue chaque grain indépendant.
function volumes(piece){
  const pts=[], ids=new Map(), edges=new Map(), parent=piece.tri.map((_,i)=>i);
  const racine=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const index=p=>{const k=JSON.stringify(p);if(!ids.has(k)){ids.set(k,pts.length);pts.push(p);}return ids.get(k);};
  const faces=piece.tri.map((t,i)=>{
    const v=t.slice(0,3).map(index);
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3], k=Math.min(a,b)+','+Math.max(a,b);
      if(!edges.has(k))edges.set(k,[]);
      const e=edges.get(k);if(e.length)parent[racine(i)]=racine(e[0][0]);
      e.push([i,a<b?1:-1]);
    }
    return v;
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'arête orientée');}
  const comp=new Map();
  faces.forEach((f,i)=>{const k=racine(i);if(!comp.has(k))comp.set(k,{v:new Set(),volume:0,origine:pts[f[0]]});const c=comp.get(k);f.forEach(v=>c.v.add(v));const [a,b,d]=f.map(v=>sub(pts[v],c.origine));c.volume+=dot(a,cross(b,d))/6;});
  return [...comp.values()].map(c=>{assert.ok(c.volume>0,'volume extérieur');return [...c.v].map(i=>pts[i]);});
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=2&&pieces.length<=4);
  const noms=new Set(), couleurs=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let total=0, grains=0, lisses=0, huit=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-gravier-bord-e-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,23);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    if(!p.nom.endsWith('-lit'))couleurs.add(JSON.stringify(p.couleur));
    assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8);});
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])), a=Math.hypot(...f);
      assert.ok(a>1e-12,'triangle non dégénéré');
      for(const n of t.slice(3))assert.ok(dot(f,n)/a>0,'normale extérieure');
      if(Math.hypot(...sub(t[3],t[4]))>1e-5)lisses++;
    }
    const c=volumes(p);
    if(p.nom.endsWith('-lit'))assert.equal(c.length,1);
    else for(const points of c){
      grains++;assert.ok(points.length===5||points.length===6);if(points.length===6)huit++;
      let d=0;for(let i=0;i<points.length;i++)for(let j=0;j<i;j++)d=Math.max(d,Math.hypot(...sub(points[i],points[j])));
      assert.ok(d>=.010-1e-9&&d<=.040+1e-9,'diamètre individuel de 1 à 4 cm');
    }
  }
  assert.ok(lisses>0);assert.equal(total,niveau?220:1748);assert.ok(total<=(niveau?225:1750));
  assert.equal(grains,niveau?32:260);assert.equal(huit,niveau?0:72);
  assert.ok(couleurs.size>=2&&couleurs.size<=3);if(!niveau)assert.equal(couleurs.size,3);
  assert.ok(Math.abs(min[0]+1)<1e-9&&Math.abs(max[0]-1)<1e-9);
  assert.ok(Math.abs(min[2]+.3)<1e-9&&Math.abs(max[2]-.3)<1e-9);
  assert.equal(min[1],0);assert.ok(max[1]>.005&&max[1]<.04);
}
test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.pas,2);assert.equal(p.raccord,2);assert.equal(p.souplesse,0);assert.ok(p.rayon>=Math.hypot(1,.3));assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, diversité, paramètres invalides et saisons minérales',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const empreintes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}), attendu=hash(a.creer(o));empreintes.add(attendu);
      a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),attendu);
    }
    assert.equal(empreintes.size,graines.length);
  }
  const defaut=hash(a.creer());for(const o of [null,false,{},NaN,42,'gravier',{graine:NaN},{graine:Infinity},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),defaut);
});
test('créations indépendantes et LOD réduit',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const o={graine:666,niveau}, a=creer(o),b=creer(o), h=hash(b);
    a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer(o)),h);
  }
});
