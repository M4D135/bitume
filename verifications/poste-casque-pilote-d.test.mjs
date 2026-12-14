import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='casque-pilote-d';
const source=readFileSync(new URL('../src/poste/casque-pilote-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/casque-pilote-d.js'});
const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
const temoin=Object.freeze({intact:true});
const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),
  performance:Object.freeze({now:interdit('performance.now')}),crypto:Object.freeze({getRandomValues:interdit('crypto')}),
  fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),
  setTimeout:interdit('setTimeout'),setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
script.runInContext(contexte,{timeout:1000});
const poste=contexte.BITUME.poste[nom];
function creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["casque-pilote-d"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}
const empreinte=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,28,29.125]);
const graines=[0,1,597,-17,0xffffffff,'patine','',null,NaN];

test('enveloppe isolée et placement métrique',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.equal(typeof poste.creer,'function');const p=poste.placement;
  assert.ok(p.recul.length===2&&p.recul.every(Number.isFinite)&&p.recul[0]<=p.recul[1]);
  assert.ok(p.pas>0&&p.rayon>=.17&&p.rayon<=.25);assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
});

function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length<=14&&pieces.length>=8);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-casque-pilote-d-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);total+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' vecteur fini');}
      for(const v of t.slice(3))assert.ok(Math.abs(Math.hypot(...v)-1)<1e-8,p.nom+' normale unitaire');
      const n=cross(sub(t[1],t[0]),sub(t[2],t[0]));assert.ok(Math.hypot(...n)>1e-12,p.nom+' aire positive');
      assert.ok(dot(n,t[3].map((v,i)=>v+t[4][i]+t[5][i]))>0,p.nom+' normale orientée');
      for(const v of t.slice(0,3))for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
    }
  }
  assert.ok(total<=(niveau===1?900:5500));assert.equal(total,niveau===1?894:5100);
  for(const n of ['coque','filets','joint','visiere','garniture','mecanisme','axes','events'])assert.ok(noms.has('poste-'+nom+'-'+n));
  assert.ok(Math.abs(min[1])<1e-10&&max[1]>.300&&max[1]<.31);
  assert.ok(max[0]-min[0]>.30&&max[0]-min[0]<.35);
  assert.ok(max[2]-min[2]>.24&&max[2]-min[2]<.28);
  assert.ok(Math.abs(max[2]+min[2])<.001);
}
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  for(const graine of graines)verifier(creer({niveau,graine}),niveau);
});

test('visière distincte, fermée et d’épaisseur positive',()=>{
  for(const niveau of [0,1]){
    const p=creer({niveau}).find(p=>p.nom.endsWith('-visiere'));const aretes=new Map();let volume=0;
    const cle=v=>v.map(x=>Math.round(x*1e9)).join(',');
    for(const [a,b,c] of p.tri){volume+=dot(a,cross(b,c))/6;const pts=[a,b,c].map(cle);
      for(let j=0;j<3;j++){const u=pts[j],v=pts[(j+1)%3],k=u<v?u+'|'+v:v+'|'+u;
        const e=aretes.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;aretes.set(k,e);}
    }
    for(const [compte,sens] of aretes.values()){assert.equal(compte,2);assert.equal(sens,0);}
    assert.ok(volume>0&&volume<.0002);
  }
});

test('déterminisme, saisons sans effet et patine variable',()=>{
  for(const niveau of [0,1])for(const graine of graines){
    const a=empreinte(creer({niveau,graine}));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(creer({niveau,graine,saison,vent:1})),a);
  }
  assert.notEqual(empreinte(creer({graine:1})),empreinte(creer({graine:2})));
  assert.equal(empreinte(creer()),empreinte(creer(null)));
  assert.equal(empreinte(creer({graine:1,niveau:1})),empreinte(creer({graine:2,niveau:1})));
});
