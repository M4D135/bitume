import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='aileron-avant-e';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const compter=ps=>ps.reduce((s,p)=>s+p.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin'].sort());
  return c.BITUME.poste[nom];
}
function verifier(p){
  assert.equal(p.groupe,nom); assert.equal(p.mat,16);assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  const edges=new Map();let volume=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const t of p.tri){
    assert.equal(t.length,6);
    t.forEach((v,i)=>{assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));if(i>=3)proche(Math.hypot(...v),1);else v.forEach((x,j)=>{min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);});});
    const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
    assert.ok(aire>1e-12);for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');
    if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
    volume+=dot(a,cross(b,c))/6;
    for(let i=0;i<3;i++){const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),key=[u,v].sort().join('|');const e=edges.get(key)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(key,e);}
  }
  for(const e of edges.values())assert.deepEqual(e,[2,0],'arête fermée orientée');
  assert.ok(volume>0&&lisses>0);proche(max[2]-min[2],1.9);
  return {min,max};
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),a=p.placement;assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.ok(a.recul.length===2&&a.pas>0&&a.souplesse===0&&a.rayon>=.95&&a.raccord===0);
  assert.doesNotMatch(source,/Math\.random|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
});
for(const niveau of [0,1])test('volumes, normales, cotes, fente et demi-budget LOD '+niveau,()=>{
  const ps=charger().creer({niveau});assert.equal(ps.length,2);
  assert.equal(ps[0].nom,'poste-'+nom+'-principal');assert.equal(ps[1].nom,'poste-'+nom+'-volet');
  const [a,b]=ps.map(verifier);proche(a.max[0]-a.min[0],.30);proche(b.max[0]-b.min[0],.17);proche(a.min[0]-b.max[0],.012);proche(a.min[1],0);
  const centre=ps[0].tri.flatMap(t=>t.slice(0,3)).filter(v=>v[2]===0);proche(Math.max(...centre.map(v=>v[1]))-Math.min(...centre.map(v=>v[1])),.03);
  assert.ok(b.max[1]<.065);assert.ok(compter(ps)<=(niveau?350:2250));
});
test('déterminisme, saisons sans effet pour une pièce mécanique, replis et indépendance',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const attendu=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,1,-17,'e',NaN,Infinity]){
      const opts=Object.freeze({niveau,saison,graine,vent:1});assert.equal(hash(a.creer(opts)),attendu);assert.equal(hash(b.creer(opts)),attendu);
    }
    const p=a.creer({niveau});p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer({niveau})),attendu);
  }
  const defaut=hash(a.creer());for(const o of [null,{},false,{niveau:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(a.creer(o)),defaut);
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
