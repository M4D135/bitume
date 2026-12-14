import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/feux-stop.js',import.meta.url),'utf8');
const empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function charger() {
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin={intact:true};
  const c=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste['feux-stop'];
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length<=14);
  const noms=new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let total=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-feux-stop-/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'feux-stop'); assert.ok([1.25,7.375,16].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map(); let volume=0; total+=p.tri.length;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])); assert.ok(Math.hypot(...n)>1e-12);
      for(let i=0;i<3;i++) {
        proche(Math.hypot(...t[i+3]),1); assert.ok(dot(n,t[i+3])>0,`${p.nom}: normale`);
        for(let d=0;d<3;d++){min[d]=Math.min(min[d],t[i][d]);max[d]=Math.max(max[d],t[i][d]);}
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
      volume+=dot(t[0],cross(t[1],t[2]))/6;
    }
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom);assert.equal(sens,0,p.nom);}
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.equal(total,niveau===1?68:476);
  assert.ok(total<=(niveau===1?70:500));
  proche(min[0],-.022);proche(max[0],.012);proche(min[1],0);proche(max[1],.1);proche(min[2],-.05);proche(max[2],.05);
  assert.equal(pieces.filter(p=>p.nom.includes('-led-')).length,3);
  assert.equal(pieces.find(p=>p.nom.endsWith('cadre-chrome')).mat,1.25);
}
test('enveloppe, placement et source autonome',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=charger().placement; assert.equal(p.souplesse,0); assert.equal(p.raccord,0);
  assert.ok(p.rayon>=Math.hypot(.022,.05)&&p.pas>0&&p.recul[0]<=p.recul[1]);
});
test('deux LOD : cotes, normales, volumes, matières et budgets',()=>{
  const api=charger();
  for(const niveau of [0,1]) for(const freinage of [0,.5,1,NaN,Infinity,-1,2]) verifier(api.creer({niveau,freinage}),niveau);
});
test('déterminisme, saisons sans effet mécanique, entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) for(const graine of [0,1,20261214,-17,'stop','',NaN]){
    const o={niveau,graine,freinage:.4};const h=empreinte(a.creer(o));
    assert.equal(h,empreinte(b.creer(o)));
    for(const saison of ['printemps','ete','automne','hiver']) assert.equal(h,empreinte(a.creer({...o,saison,vent:1})));
  }
  assert.equal(empreinte(a.creer()),empreinte(a.creer(null))); verifier(a.creer({niveau:NaN}),0);
});
test('freinage progressif, borné, sans reconstruction du maillage',()=>{
  const api=charger();
  for(const niveau of [0,1]){
    const p=api.creer({niveau}),led=p.filter(x=>x.nom.includes('-led-'));
    const tri=p.map(x=>x.tri), couleurs=p.map(x=>x.couleur), base=empreinte(p);
    let derniere=-1;
    for(const f of [0,.25,.5,.75,1,2]){
      assert.equal(api.reglerFreinage(p,f),p);
      assert.ok(led[0].couleur[0]>=derniere);derniere=led[0].couleur[0];
      assert.ok(led.every(x=>x.couleur[0]===derniere));
      p.forEach((x,i)=>{assert.equal(x.tri,tri[i]);assert.equal(x.couleur,couleurs[i]);});
      assert.equal(empreinte(p),empreinte(api.creer({niveau,freinage:f})));
    }
    api.reglerFreinage(p,NaN);assert.equal(empreinte(p),base);
  }
});
