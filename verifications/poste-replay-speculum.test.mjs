import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom = 'replay-speculum';
const source = readFileSync(new URL('../src/poste/replay-speculum.js', import.meta.url), 'utf8');
const script = new vm.Script(source, {filename:'src/poste/replay-speculum.js'});
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proche = (a,b) => assert.ok(Math.abs(a-b)<1e-9, `${a} ≠ ${b}`);
function charger() {
  const interdit = () => { throw Error('API interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const c = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit,fetch:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    Image:interdit,require:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  return c.BITUME.poste[nom];
}
function verifier(pieces,niveau) {
  assert.equal(pieces.length,niveau===1?2:3);
  const noms = new Set(), min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let total=0,lisses=0,plan=0,airePlan=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-replay-speculum-(cadre|miroir|adhesif)$/);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,nom);
    assert.equal(p.mat, p.nom.endsWith('cadre')?7.375:p.nom.endsWith('miroir')?1.25:7.25);
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);total+=p.tri.length;
    const aretes=new Map();let volume=0;
    const origine=p.tri[0][0];
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()) {
        assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));
        if(i<3) for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}
        else proche(Math.hypot(...v),1);
      }
      const [a,b,c,na,nb,nc]=t;
      const f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]) assert.ok(dot(f,n)/aire>1e-8,`${p.nom}: normale extérieure`);
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
      const ids=t.slice(0,3).map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){
        const u=ids[i],v=ids[(i+1)%3],cle=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(cle,e);
      }
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
      if(p.nom.endsWith('miroir')&&[a,b,c].every(v=>Math.abs(v[0]-(niveau===1?-.004:-.0031))<1e-10)){
        for(const n of [na,nb,nc]){proche(n[0],-1);proche(n[1],0);proche(n[2],0);}
        plan++;airePlan+=aire/2;
      }
    }
    for(const e of aretes.values()){assert.equal(e[0],2,'volume fermé');assert.equal(e[1],0,'arête orientée');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.equal(total,niveau===1?40:396);
  assert.ok(total<=(niveau===1?50:400));
  proche(min[1],0);proche(max[1],.06);proche(min[2],-.1);proche(max[2],.1);
  assert.ok(min[0]>=-.005&&max[0]<=.014+1e-9);
  assert.ok(plan>=2&&airePlan>.0088,'surface optique plane et utile');
  assert.ok(lisses>0,'normales interpolées');
}
test('registre autonome, taille et placement',()=>{
  const p=charger(),a=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(a.recul.length,2);assert.ok(a.recul.every(Number.isFinite));
  assert.ok(a.recul[0]>=0&&a.recul[1]>=a.recul[0]);
  assert.ok(a.pas>0&&a.rayon>=Math.hypot(.1,.03));
  assert.equal(a.souplesse,0);assert.equal(a.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, budget et plan optique N'+niveau,()=>{
  const p=charger();
  for(const graine of [0,46,-17,'miroir',NaN,Infinity])verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons et vent inopérants pour une pièce rigide',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=hash(a.creer({niveau}));
    for(const saison of ['printemps','ete','automne','hiver',null]){
      const o=Object.freeze({graine:'fixe',niveau,saison,vent:Infinity});
      assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    }
    a.creer({niveau:1-niveau});assert.equal(hash(a.creer({niveau})),h);
  }
  for(const o of [undefined,null,0,false,NaN,{}, {niveau:NaN},{niveau:'1'}])assert.equal(hash(a.creer(o)),hash(a.creer()));
});
test('aucun tableau mutable partagé entre créations',()=>{
  const p=charger();for(const niveau of [0,1]){
    const a=p.creer({niveau}),b=p.creer({niveau}),h=hash(b);
    a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
    assert.equal(hash(b),h);assert.equal(hash(p.creer({niveau})),h);
  }
});
