import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='feu-pluie-c';
const source=readFileSync(new URL('../src/poste/feu-pluie-c.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const interdit=()=>{throw new Error('Dépendance interdite');};
function charger(){
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const module=ctx.BITUME.poste[nom];
  return {module,creer(o){ctx.options=o;return vm.runInContext("BITUME.poste['feu-pluie-c'].creer(options)",ctx,{timeout:1000});}};
}
function verifier(pieces,niveau){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();
  let total=0,lisses=0;
  assert.ok(pieces.length>=4&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-feu-pluie-c-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok([7,7.25,7.375,16,1.125].includes(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map();let volume=0;assert.ok(p.tri.length);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale inversée');}
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      const k=t.slice(0,3).map(v=>JSON.stringify(v));
      for(let j=0;j<3;j++){const a=k[j],b=k[(j+1)%3],cle=a<b?a+'|'+b:b+'|'+a,old=edges.get(cle)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(cle,old);}
    }
    for(const [compte,sens] of edges.values()){assert.equal(compte,2,p.nom+' : volume ouvert');assert.equal(sens,0,p.nom+' : arête inversée');}
    assert.ok(volume>0,p.nom+' : volume orienté');
  }
  for(const suffixe of ['boitier','joint','lentille','support'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  assert.ok(total<=(niveau===0?1500:250));assert.ok(lisses>0);
  assert.ok(Math.abs(max[2]-min[2]-.11)<1e-9);assert.ok(Math.abs(min[1])<1e-9);
  assert.ok(max[1]>.06&&max[1]<.08);assert.ok(max[0]-min[0]>.05&&max[0]-min[0]<.08);
  const lens=pieces.find(p=>p.nom.endsWith('-lentille'));
  const centre=lens.tri.flatMap(t=>t.slice(0,3)).filter(p=>Math.abs(p[1]-.043)<1e-9&&p[0]<-.026);
  assert.ok(centre.length>0&&Math.min(...centre.map(p=>p[0]))<-.028);
  if(niveau===0){
    const rang=new Map(centre.map(p=>[p[2],p[0]]));
    const xs=[...rang].sort((a,b)=>a[0]-b[0]).map(p=>p[1]);
    let cretes=0;for(let i=1;i<xs.length-1;i++)if(xs[i]<xs[i-1]&&xs[i]<xs[i+1])cretes++;
    assert.ok(cretes>=9,'stries réellement modelées');
  }
  return total;
}
test('registre autonome, taille et placement',()=>{
  const {module}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(JSON.stringify(module.placement),JSON.stringify({recul:[0,0],pas:.15,souplesse:0,rayon:.065,raccord:0}));
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|require|import)\b/);
});
for(const niveau of [0,1])test('géométrie fermée, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();assert.equal(verifier(creer({niveau}),niveau),niveau?196:1452);
});
test('déterminisme, saisons et entrées non finies',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const ref=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver',null])for(const graine of [0,42,-7,'pluie',NaN,Infinity]){
      const options=Object.freeze({niveau,saison,graine,vent:NaN});
      assert.equal(hash(a.creer(options)),ref);assert.equal(hash(b.creer(options)),ref);
    }
    const p=a.creer({niveau});p[0].tri[0][0][0]=42;p[0].couleur[0]=42;
    assert.equal(hash(a.creer({niveau})),ref);
  }
  for(const o of [undefined,null,NaN,{},'1',{niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
