import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/borne-route.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/borne-route.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines=[0,1,92,20261214,-17,0x7fffffff,0xffffffff,'route','',NaN,Infinity];
const saisons=['printemps','ete','automne','hiver'];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((n,x)=>n+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  const poste=c.BITUME.poste['borne-route'];
  return {c,poste,creer(o){c.options=o;try{return vm.runInContext("BITUME.poste['borne-route'].creer(options)",c,{timeout:2000});}finally{delete c.options;}}};
}
function verifier(pieces,niveau,variante){
  assert.ok(pieces.length>=3&&pieces.length<=14);
  const noms=new Set(), min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0,rayon=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-borne-route-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'borne-route');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){
        assert.equal(t[j].length,3);assert.ok(t[j].every(Number.isFinite));
        if(j>=3)assert.ok(Math.abs(Math.hypot(...t[j])-1)<1e-6);
        else{for(let k=0;k<3;k++){min[k]=Math.min(min[k],t[j][k]);max[k]=Math.max(max[k],t[j][k]);}rayon=Math.max(rayon,Math.hypot(t[j][0],t[j][2]));}
      }
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...n);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const nr of t.slice(3))assert.ok(dot(n,nr)/aire>1e-8,'normale opposée : '+p.nom);
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
    }
  }
  assert.ok(lisses>0);assert.ok(noms.has('poste-borne-route-blanc')&&noms.has('poste-borne-route-rouge'));
  assert.ok(compter(pieces)<=(niveau?200:1800),'budget');
  assert.ok(Math.abs(min[1])<1e-8,'sol');assert.ok(rayon<=.28,'encombrement');
  const h=[.80,.48,.435][variante];assert.ok(max[1]>=h*.959&&max[1]<=h*1.042,'hauteur');
  assert.ok(max[0]-min[0]>.18&&max[0]-min[0]<.50,'largeur');
  assert.ok(max[2]-min[2]>.17&&max[2]-min[2]<.34,'profondeur');
}
test('registre autonome, taille et placement',()=>{
  const {c,poste,creer}=charger();assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['borne-route','temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const p=poste.placement;assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>2*p.rayon);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);assert.equal(p.rayon,.28);
  assert.equal(hash(creer()),hash(creer({})));assert.equal(hash(creer(null)),hash(creer()));
});
for(const niveau of [0,1])test('géométrie, normales, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const variante of [0,1,2])for(const graine of graines)verifier(creer({graine,variante,niveau}),niveau,variante);
});
test('trois silhouettes, variété des graines et réduction de coût',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const modeles=[0,1,2].map(variante=>hash(creer({graine:92,variante,niveau})));assert.equal(new Set(modeles).size,3);
    const tirages=[1,2,3,4,5].map(graine=>hash(creer({graine,variante:0,niveau})));assert.equal(new Set(tirages).size,5);
    for(const variante of [0,1,2])assert.ok(compter(creer({graine:92,variante,niveau:1}))<compter(creer({graine:92,variante,niveau:0})));
  }
});
test('saisons inertes, déterminisme entre VM et options invalides',()=>{
  const a=charger(),b=charger();
  for(const variante of [0,1,2])for(const niveau of [0,1]){
    const o=Object.freeze({graine:'route',niveau,variante});const h=hash(a.creer(o));
    a.creer({graine:88,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.9})),h);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  for(const variante of [-1,3,NaN,'0'])assert.equal(hash(a.creer({variante})),hash(a.creer()));
});
test('créations indépendantes et données mutables non partagées',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
  assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
