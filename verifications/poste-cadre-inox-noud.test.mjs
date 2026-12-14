import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const nom='cadre-inox-noud';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'inox','nœud',''];
function charger() {
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin); assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin']);
  const poste=ctx.BITUME.poste[nom];
  return {poste,creer(o){ctx.options=o; try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau) {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], edges=new Map(), noms=new Set();
  let count=0, volume=0, lisses=0;
  assert.ok(pieces.length>=3&&pieces.length<=14);
  for(const p of pieces) {
    assert.match(p.nom,/^poste-cadre-inox-noud-/); assert.equal(p.groupe,nom);
    assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.ok([1.125,1.25].includes(p.mat)); assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1)); assert.ok(p.tri.length);
    for(const t of p.tri) {
      count++; assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3); assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t, f=cross(sub(b,a),sub(c,a)), ar=Math.hypot(...f);
      assert.ok(ar>1e-12,'triangle non dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/ar>1e-8,'normale extérieure');}
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]) for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      volume+=dot(a,cross(b,c))/6;
      // Les chants, fonds d'alésage et bandes LOD partagent leurs arêtes avec l'inox.
      const k=[a,b,c].map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){const u=k[i],v=k[(i+1)%3],cle=u<v?u+'|'+v:v+'|'+u;const e=edges.get(cle)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(cle,e);}
    }
  }
  for(const e of edges.values()){assert.equal(e[0],2,'arête fermée');assert.equal(e[1],0,'orientation cohérente');}
  assert.ok(volume>0&&lisses>0);
  assert.equal(count,niveau===0?2392:264); assert.ok(count<=(niveau===0?2400:300));
  assert.ok(Math.abs(min[1])<1e-10); assert.ok(max[1]>.285&&max[1]<.31);
  assert.ok(Math.abs(max[0]-min[0]-.72)<1e-9); assert.ok(max[2]-min[2]>.34&&max[2]-min[2]<.36);
  // Sur les extrémités des rails : diamètre nominal 30 mm, même aux LOD.
  const acier=pieces.find(p=>p.nom.endsWith('inox-miroir'));
  const bouts=acier.tri.flatMap(t=>t.slice(0,3)).filter(v=>Math.abs(v[0]-.36)<1e-10);
  assert.ok(bouts.length>0);
  for(const v of bouts){const cy=v[1]>.15?max[1]-.015:max[1]-.282;const r=Math.hypot(v[1]-cy,v[2]+.145);assert.ok(Math.abs(r-.015)<1e-8||Math.abs(r-.0128)<1e-8);}
  return count;
}
test('registre autonome, placement et taille',()=>{
  const {poste,creer}=charger(); const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=.4); assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000); verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|Image|require|XMLHttpRequest|Date)\b|\bMath\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales, volumes, budget LOD '+niveau,()=>{
  const {creer}=charger(); for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, valeurs invalides, saisons invariantes, isolation',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const o=Object.freeze({graine,niveau}), attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),attendu);
    a.creer({graine:99,niveau:1-niveau});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
  }
  const h=hash(a.creer());for(const graine of [null,undefined,NaN,Infinity,-Infinity,{},[]])assert.equal(hash(a.creer({graine})),h);
  for(const niveau of [null,undefined,NaN,Infinity,2,-1,'1'])assert.equal(hash(a.creer({niveau})),h);
  for(const niveau of [0,1]){const p=a.creer({niveau}),q=a.creer({niveau}),hq=hash(q);p[0].couleur[0]=42;p[0].tri[0][0][0]=42;p[0].tri[0][3][0]=42;assert.equal(hash(q),hq);assert.equal(hash(a.creer({niveau})),hq);}
  assert.equal(new Set(graines.map(graine=>hash(a.creer({graine})))).size,graines.length);
});
