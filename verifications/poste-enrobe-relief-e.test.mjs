import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='enrobe-relief-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,-17,0xffffffff,20261214,'route','',NaN,Infinity];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
// Vérifie la fermeture et l'orientation de chaque composante, y compris les
// frontières entre matières sur la dalle. Les granulats sont des volumes clos.
function volumes(tris){
  const edges=new Map(), pts=new Map(), par=tris.map((_,i)=>i);
  function root(i){while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;}
  function id(p){const k=JSON.stringify(p);if(!pts.has(k))pts.set(k,pts.size);return pts.get(k);}
  tris.forEach((tr,i)=>{
    const ids=tr.slice(0,3).map(id);
    for(let k=0;k<3;k++){
      const a=ids[k],b=ids[(k+1)%3],cle=a<b?a+','+b:b+','+a;
      if(!edges.has(cle))edges.set(cle,[]);
      const e=edges.get(cle);if(e.length)par[root(i)]=root(e[0][0]);e.push([i,a<b?1:-1]);
    }
  });
  for(const e of edges.values()){assert.equal(e.length,2,'arête fermée');assert.equal(e[0][1]+e[1][1],0,'orientation de l’arête');}
  const comps=new Map();
  tris.forEach((tr,i)=>{const k=root(i);if(!comps.has(k))comps.set(k,[]);comps.get(k).push(tr);});
  for(const ts of comps.values()){
    const origine=ts[0][0];let v=0;
    for(const t of ts){const [a,b,c]=t.slice(0,3).map(p=>sub(p,origine));v+=dot(a,cross(b,c))/6;}
    assert.ok(v>0,'volume orienté vers extérieur');
  }
  return [...comps.values()];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const names=new Set(), tris=[], pierre=[], dalle=[], min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-enrobe-relief-e-.+$/);assert.ok(!names.has(p.nom));names.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,23].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);tris.push(...p.tri);(p.mat===23?pierre:dalle).push(...p.tri);
    for(const t of p.tri){
      assert.equal(t.length,6);
      t.forEach((a,i)=>{assert.equal(a.length,3);assert.ok(a.every(Number.isFinite));if(i>=3)assert.ok(Math.abs(Math.hypot(...a)-1)<1e-8);else a.forEach((v,j)=>{min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v);});});
      const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...f);assert.ok(aire>1e-12);
      for(const n of t.slice(3))assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.equal(tris.length,niveau?348:2492);assert.ok(lisses>0);
  assert.equal(min[0],-1);assert.equal(max[0],1);assert.equal(min[2],-1);assert.equal(max[2],1);assert.equal(min[1],0);assert.ok(max[1]>.013&&max[1]<.017);
  assert.ok(names.has('poste-'+nom+'-fissures'));assert.ok(names.has('poste-'+nom+'-creux'));
  const cp=volumes(dalle);assert.equal(cp.length,1);
  const pierres=volumes(pierre);assert.equal(pierres.length,niveau?20:370);
  for(const ts of pierres){const ps=ts.flatMap(t=>t.slice(0,3));let d=0;for(const a of ps)for(const b of ps)d=Math.max(d,Math.hypot(a[0]-b[0],a[2]-b[2]));assert.ok(d>=.008-1e-8&&d<=.014+1e-8,'granulat de 8 à 14 mm');}
  for(const t of dalle)for(const p of t.slice(0,3))if(Math.abs(p[0])===1||Math.abs(p[2])===1)assert.ok(p[1]===0||p[1]===.012,'chant sans variation ni joint saillant');
  return tris.length;
}
test('enrobé : contrat et raccord dans les deux sens',()=>{
  const p=charger();assert.equal(p.placement.pas,2);assert.equal(p.placement.raccord,2);assert.equal(p.placement.souplesse,0);assert.equal(p.placement.rayon,Math.SQRT2);assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('enrobé : maillage, cotes, normales, volumes, granulats et demi-budget LOD '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('enrobé : déterminisme, saisons minérales, options invalides et isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}), ref=hash(a.creer(o));a.creer({graine:17,niveau:1-niveau});assert.equal(hash(a.creer(o)),ref);assert.equal(hash(b.creer(o)),ref);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),ref);
    const v=a.creer(o);v[0].tri[0][0][0]=42;v[0].tri[0][3][0]=42;v[0].couleur[0]=42;assert.equal(hash(a.creer(o)),ref);
  }
  assert.equal(hash(a.creer()),hash(a.creer({})));assert.equal(hash(a.creer(null)),hash(a.creer()));
  assert.notEqual(hash(a.creer({graine:1})),hash(a.creer({graine:2})));
});
