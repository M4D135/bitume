import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/loquet-rapide.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const interdit=()=>{throw new Error('Dépendance interdite');};
const charger=()=>{
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['loquet-rapide','temoin']);
  const poste=ctx.BITUME.poste['loquet-rapide'];
  return {placement:poste.placement,creer(o){ctx.options=o;return vm.runInContext('BITUME.poste["loquet-rapide"].creer(options)',ctx,{timeout:1000});}};
};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0xffffffff,'loquet','',NaN,Infinity,null,{}];
const saisons=['printemps','ete','automne','hiver'];
const empreinte=JSON.stringify;
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.equal(new Set(pieces.map(p=>p.nom)).size,pieces.length);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-loquet-rapide-/);assert.equal(p.groupe,'loquet-rapide');
    assert.ok([1.125,1.25].includes(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;const origine=p.tri[0][0];
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,n=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const v of ns){assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6);assert.ok(dot(v,n)/aire>1e-8,p.nom+' : normale retournée');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(let i=0;i<3;i++){
        const u=JSON.stringify(t[i]),v=JSON.stringify(t[(i+1)%3]),cle=u<v?u+'|'+v:v+'|'+u;
        const ancien=aretes.get(cle)||[0,0];ancien[0]++;ancien[1]+=u<v?1:-1;aretes.set(cle,ancien);
      }
      volume+=dot(sub(a,origine),cross(sub(b,origine),sub(c,origine)))/6;
    }
    for(const v of aretes.values())assert.deepEqual(v,[2,0],p.nom+' : arête ouverte ou inversée');
    assert.ok(volume>0,p.nom+' : volume signé');
  }
  assert.equal(compter(pieces),niveau===1?28:198);
  assert.ok(compter(pieces)<=(niveau===1?30:200));
  assert.ok(Math.abs(min[0]+.02)<1e-8&&Math.abs(max[0]-.02)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.010&&max[1]<=.015);
  assert.ok(min[2]>=-.009&&max[2]<=.009);
  if(niveau===0){assert.ok(lisses>0);for(const n of ['socle-anodise','levier-excentre','came','goupille','bille-verrouillage','ressort-rappel'])assert.ok(pieces.some(p=>p.nom==='poste-loquet-rapide-'+n));}
}
test('enveloppe autonome, taille et placement',()=>{
  const {placement,creer}=charger();assert.ok(Buffer.byteLength(source)<=14000);
  assert.equal(placement.recul.length,2);assert.ok(placement.pas>.04&&placement.rayon>=.02);assert.equal(placement.souplesse,0);assert.equal(placement.raccord,0);
  verifier(creer(),0);assert.equal(empreinte(creer()),empreinte(creer({})));
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, saisons neutres, options invalides et VM indépendantes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau});const e=empreinte(a.creer(o));
    a.creer({graine:999,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),e);assert.equal(empreinte(b.creer(o)),e);
    for(const saison of saisons)assert.equal(empreinte(a.creer({...o,saison,vent:10})),e);
  }
  for(const o of [null,false,1,'',undefined])assert.equal(empreinte(a.creer(o)),empreinte(a.creer()));
  for(const niveau of ['1',NaN,Infinity,-1,2])assert.equal(empreinte(a.creer({niveau})),empreinte(a.creer()));
  assert.notEqual(empreinte(a.creer({graine:1})),empreinte(a.creer({graine:2})));
});
test('créations indépendantes et LOD réduit',()=>{
  const {creer}=charger(),a=creer(),b=creer(),e=empreinte(b);
  a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;
  assert.equal(empreinte(b),e);assert.equal(empreinte(creer()),e);assert.ok(compter(creer({niveau:1}))<compter(b));
});
