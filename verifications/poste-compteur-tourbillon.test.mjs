import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='compteur-tourbillon';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,26,28,29.125]);
const compter=p=>p.reduce((s,q)=>s+q.tri.length,0);
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const ctx=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  return {module:ctx.BITUME.poste[nom],creer(options){ctx.options=options;return vm.runInContext('BITUME.poste["compteur-tourbillon"].creer(options)',ctx,{timeout:1000});}};
}
function volumes(p){
  const ids=new Map(),edges=new Map(),parents=p.tri.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
  p.tri.forEach((t,i)=>{const a=t.slice(0,3).map(id);for(let j=0;j<3;j++){
    const u=a[j],v=a[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v),e=edges.get(k)||[];
    if(e.length)parents[root(i)]=root(e[0][0]);e.push([i,u<v?1:-1]);edges.set(k,e);
  }});
  for(const [k,e] of edges){assert.equal(e.length,2,p.nom+' arête '+k);assert.equal(e[0][1]+e[1][1],0,p.nom+' orientation '+k);}
  const comps=new Map();p.tri.forEach((t,i)=>{const r=root(i),c=comps.get(r)||{o:t[0],v:0};const [a,b,d]=t.slice(0,3).map(v=>sub(v,c.o));c.v+=dot(a,cross(b,d))/6;comps.set(r,c);});
  for(const c of comps.values())assert.ok(c.v>0,p.nom+' volume extérieur');
  return comps.size;
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);assert.ok(compter(pieces)<=(niveau?500:4500));
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],noms=new Set();let lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-'));assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length);
    for(const t of p.tri){assert.equal(t.length,6);for(let i=0;i<6;i++){
      const v=t[i];assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
      if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
      else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,p.nom+' normale unitaire');
    }
    const f=cross(sub(t[1],t[0]),sub(t[2],t[0])),a=Math.hypot(...f);assert.ok(a>1e-13,p.nom+' triangle non dégénéré');
    for(let i=3;i<6;i++)assert.ok(dot(f,t[i])/a>1e-8,p.nom+' normale extérieure');
    if(Math.hypot(...sub(t[3],t[4]))>1e-6)lisses++;
    }
    const composantes=volumes(p);
    if(p.nom.endsWith('-index'))assert.equal(composantes,niveau?11:51);
  }
  assert.ok(lisses>0);assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.08)<1e-10);
  assert.ok(Math.abs(min[2]+.04)<1e-10);assert.ok(Math.abs(max[2]-.04)<1e-10);
  assert.ok(min[0]>=-.012&&max[0]<=.026);assert.ok(max[0]-min[0]>.03);
  for(const n of ['fond','lunette','index','aiguille','axe','reflet'])assert.ok(noms.has('poste-'+nom+'-'+n));
}
const piece=(p,n)=>p.find(x=>x.nom.endsWith('-'+n));
const pointe=p=>piece(p,'aiguille').tri.flatMap(t=>t.slice(0,3)).reduce((a,b)=>Math.hypot(b[1]-.04,b[2])>Math.hypot(a[1]-.04,a[2])?b:a);
test('contrat autonome, placement et taille',()=>{
  const {module,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(module.placement.rayon,.04);assert.equal(module.placement.souplesse,0);assert.equal(module.placement.raccord,0);assert.ok(module.placement.pas>=.08);assert.equal(module.placement.recul.length,2);
  assert.doesNotMatch(source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,''),/\b(?:document|window|fetch|Image|require|Date)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('géométrie, cotes, budget, normales et volumes LOD '+niveau,()=>{
  const {creer}=charger();for(const regime of [0,6500,10000,NaN,Infinity,-10,15000])verifier(creer({graine:46,niveau,regime}),niveau);
});
test('graduations tous les 1000 tr/min et aiguille cohérente',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const p=creer({niveau}),index=piece(p,'index');let i=0;
    for(let tr=0;tr<=10000;tr+=niveau?1000:200){
      const vs=index.tri.slice(i*12,++i*12).flatMap(t=>t.slice(0,3));
      const y=vs.reduce((s,v)=>s+v[1]-.04,0),z=vs.reduce((s,v)=>s+v[2],0);
      assert.ok(Math.abs(Math.atan2(z,y)-(-135+270*tr/10000)*Math.PI/180)<1e-8);
      const r=Math.min(...vs.map(v=>Math.hypot(v[1]-.04,v[2])));assert.ok(Math.abs(r-(tr%1000?.0312:.0278))<.00001);
    }
    for(const regime of [0,2500,5000,7500,10000]){const v=pointe(creer({niveau,regime}));assert.ok(Math.abs(Math.atan2(v[2],v[1]-.04)-(-135+270*regime/10000)*Math.PI/180)<1e-8);}
    assert.equal(hash(creer({niveau,regime:-1})),hash(creer({niveau,regime:0})));assert.equal(hash(creer({niveau,regime:10001})),hash(creer({niveau,regime:10000})));
  }
});
test('déterminisme, saisons neutres, repli NaN et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const options=Object.freeze({graine:239,niveau,regime:6200}),attendu=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...options,saison,vent:8})),attendu);
    for(const graine of [0,-17,NaN,Infinity,'test',null])assert.equal(hash(a.creer({...options,graine})),attendu);
    assert.equal(hash(b.creer(options)),attendu);assert.equal(hash(a.creer({niveau,regime:NaN})),hash(a.creer({niveau})));assert.equal(hash(a.creer({niveau,regime:Infinity})),hash(a.creer({niveau})));
    const p=a.creer(options);p[0].tri[0][0][0]=42;p[0].couleur[0]=42;assert.equal(hash(a.creer(options)),attendu);
  }
  assert.ok(compter(a.creer({niveau:1}))<compter(a.creer({niveau:0})));
});
