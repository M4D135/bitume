import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/minimap-frame.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/minimap-frame.js' });
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hash = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const count = pieces => pieces.reduce((n,p) => n+p.tri.length,0);
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({ intact: true });
  const ctx = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined,window:undefined}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);
  assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.equal(Object.keys(ctx.BITUME.poste).sort().join(','),'minimap-frame,temoin');
  const poste = ctx.BITUME.poste['minimap-frame'];
  return {poste,creer(o) {ctx.o=o;try{return vm.runInContext("BITUME.poste['minimap-frame'].creer(o)",ctx,{timeout:2000});}finally{delete ctx.o;}}};
}
function verifier(pieces,niveau) {
  assert.ok(pieces.length >= 2 && pieces.length <= 14);
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity], noms=new Set();
  let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-minimap-frame-/); assert.ok(!noms.has(p.nom)); noms.add(p.nom);
    assert.equal(p.groupe,'minimap-frame'); assert.ok([7.375,1.25,16,17].includes(p.mat));
    assert.equal(p.couleur.length,3); assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const edges=new Map(); let volume=0;
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t) {assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t, f=cross(sub(b,a),sub(c,a)), aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-7);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      const pts=[a,b,c];
      // Fenêtre conservatrice de 100 x 64 mm totalement libre à toute profondeur.
      assert.ok(pts.every(v=>v[2]>=.05)||pts.every(v=>v[2]<=-.05)||pts.every(v=>v[1]<=.008)||pts.every(v=>v[1]>=.072),'fenêtre obstruée');
      for(const v of pts) for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++) {
        const u=JSON.stringify(pts[j]),v=JSON.stringify(pts[(j+1)%3]);
        const key=u<v?u+'|'+v:v+'|'+u, sens=u<v?1:-1;
        const edge=edges.get(key)||[0,0];edge[0]++;edge[1]+=sens;edges.set(key,edge);
      }
    }
    assert.ok(volume>0,'volume orienté vers extérieur');
    for(const [n,sens] of edges.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
  }
  assert.ok(lisses>0); assert.ok(count(pieces)<=(niveau?200:1600));
  for(const [v,c] of [[min[0],0],[max[0],.0058],[min[1],0],[max[1],.08],[min[2],-.06],[max[2],.06]])assert.ok(Math.abs(v-c)<1e-9,'cote');
  // Points de tangence du rayon extérieur de 4 mm, même au LOD distant.
  const pts=pieces.flatMap(p=>p.tri.flatMap(t=>t.slice(0,3)));
  for(const [y,z] of [[.08,.056],[.076,.06],[0,-.056],[.004,-.06]])assert.ok(pts.some(v=>Math.abs(v[1]-y)<1e-9&&Math.abs(v[2]-z)<1e-9),'tangence du coin');
}
test('module autonome, taille et placement',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul.every(Number.isFinite));assert.ok(p.recul[0]<=p.recul[1]);assert.ok(p.pas>0&&p.rayon>=Math.hypot(.06,.04)&&p.souplesse===0&&p.raccord===0);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|\bMath\s*\.\s*random\b/);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, fenêtre et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of [0,1,-17,NaN,Infinity,'bitume'])verifier(creer({niveau,graine}),niveau);
});
test('déterminisme, saisons invariantes et options invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const options=Object.freeze({graine:70,niveau,saison:'automne',vent:0});const attendu=hash(a.creer(options));
    for(const saison of ['printemps','ete','automne','hiver'])for(const vent of [0,1,NaN])assert.equal(hash(a.creer({...options,saison,vent})),attendu);
    a.creer({niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
  }
  const defaut=hash(a.creer());for(const o of [null,false,NaN,{}, {niveau:NaN},{niveau:Infinity},{niveau:'1'}])assert.equal(hash(a.creer(o)),defaut);
  assert.ok(count(a.creer({niveau:1}))<count(a.creer({niveau:0})));
});
test('créations indépendantes',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=1;a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);}
});
