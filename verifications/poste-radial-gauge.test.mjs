import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/radial-gauge.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/radial-gauge.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const matieres=new Set([1.125,1.25,17]);
const count=p=>p.reduce((s,x)=>s+x.tri.length,0);
const find=(p,n)=>p.find(x=>x.nom==='poste-radial-gauge-'+n);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,WebSocket:interdit,XMLHttpRequest:interdit,
    performance:Object.freeze({now:interdit})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const api=ctx.BITUME.poste['radial-gauge'];
  return {api,creer:o=>{ctx.o=o;try{return vm.runInContext("BITUME.poste['radial-gauge'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function verifier(p,niveau){
  assert.ok(p.length<=14&&p.length>=8);assert.equal(new Set(p.map(x=>x.nom)).size,p.length);
  assert.ok(count(p)<=(niveau?350:3000));
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],lisse=0;
  for(const x of p){
    assert.match(x.nom,/^poste-radial-gauge-.+$/);assert.equal(x.groupe,'radial-gauge');
    assert.ok(matieres.has(x.mat));assert.equal(x.couleur.length,3);assert.ok(x.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const edges=new Map();let volume=0;
    for(const t of x.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,face=cross(sub(b,a),sub(c,a)),area=Math.hypot(...face);assert.ok(area>1e-12,x.nom);
      for(const v of ns){close(Math.hypot(...v),1);assert.ok(dot(v,face)/area>0,x.nom);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisse++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const A=JSON.stringify(u),B=JSON.stringify(v),key=A<B?A+';'+B:B+';'+A;
        const e=edges.get(key)||[0,0];e[0]++;e[1]+=A<B?1:-1;edges.set(key,e);
      }
    }
    for(const [nb,sens] of edges.values()){assert.equal(nb,2,x.nom);assert.equal(sens,0,x.nom);}
    assert.ok(volume>0,x.nom);
  }
  assert.ok(lisse>0);close(min[1],0);close(max[1],.05);close(min[2],-.05);close(max[2],.05);
  assert.ok(min[0]>=-.00300001&&max[0]<=.006151);
  for(const [nom,dominante] of [['vert',1],['ambre',0],['rouge',0]]){
    const x=find(p,nom);assert.ok(x);assert.equal(x.couleur[dominante],Math.max(...x.couleur));
  }
  // 3 grands traits, 8 petits : un tous les 18 degrés, aux deux LOD.
  for(let i=0;i<=10;i++){
    const x=find(p,i%5===0?'traits-majeurs':'traits'),a=i*Math.PI/10;
    const points=x.tri.flatMap(t=>t.slice(0,3));
    const proche=points.filter(v=>Math.abs(Math.atan2(v[1]-.0045,-v[2])-a)<.021 && Math.abs(Math.hypot(v[1]-.0045,v[2])-.0443)<.00001);
    // Les coins d'extrémité peuvent dépasser le demi-cercle angulaire.
    if(i===0)assert.ok(points.some(v=>Math.abs(v[1]-.0045)<.001&&v[2]<-.044));
    else if(i===10)assert.ok(points.some(v=>Math.abs(v[1]-.0045)<.001&&v[2]>.044));
    else assert.ok(proche.length>0,`trait ${i}`);
  }
}
test('module autonome, placement et taille',()=>{
  const {api,creer}=charger();assert.equal(typeof api.creer,'function');assert.equal(api.placement.souplesse,0);
  assert.ok(api.placement.rayon>=.05&&api.placement.pas>=.1);assert.equal(api.placement.raccord,0);
  assert.equal(api.placement.recul.length,2);assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|Date|require|XMLHttpRequest|WebSocket)\b|Math\s*\.\s*random/);
  assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('normales, volumes, cotes, budget et traits LOD '+niveau,()=>{
  const {creer}=charger();for(const valeur of [0,.5,1,NaN,Infinity,-5,7])verifier(creer({niveau,valeur}),niveau);
});
test('aiguille, progression et bornage',()=>{
  const {creer}=charger();for(const niveau of [0,1])for(const valeur of [0,.1,.25,.5,.75,1,-1,2]){
    const p=find(creer({niveau,valeur}),'aiguille-verre');const points=p.tri.flatMap(t=>t.slice(0,3));
    const tip=points.reduce((a,b)=>Math.hypot(b[1]-.0045,b[2])>Math.hypot(a[1]-.0045,a[2])?b:a);
    const a=Math.PI*Math.max(0,Math.min(1,valeur));close(tip[1],.0045+.033*Math.sin(a));close(tip[2],-.033*Math.cos(a));
  }
});
test('déterminisme inter-VM, saisons, valeurs invalides et indépendance',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({niveau,valeur:.62,graine:46,saison:'automne'}),ref=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-17,'ferro',NaN]){
      assert.equal(hash(a.creer({niveau,graine,saison})),ref);assert.equal(hash(b.creer({niveau,graine,saison})),ref);
    }
    a.creer({niveau:1-niveau,valeur:.1});assert.equal(hash(a.creer(o)),ref);
    const p=a.creer(o);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),ref);
    for(const valeur of [NaN,Infinity,null,'0.62',undefined])assert.equal(hash(a.creer({niveau,valeur})),ref);
  }
  assert.ok(count(a.creer({niveau:1}))<count(a.creer({niveau:0})));
});
