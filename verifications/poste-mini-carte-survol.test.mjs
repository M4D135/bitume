import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='mini-carte-survol';
const source=readFileSync(new URL('../src/poste/mini-carte-survol.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/mini-carte-survol.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'circuit','épingle',''];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit('Date'),performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste[nom];
  return {poste,contexte,creer(options){contexte.optionsDeTest=options;try{return vm.runInContext('BITUME.poste["mini-carte-survol"].creer(optionsDeTest)',contexte,{timeout:2000});}finally{delete contexte.optionsDeTest;}}};
}
function verifierVolume(p){
  const aretes=new Map(),orig=p.tri[0][0];let volume=0;
  for(const [a,b,c] of p.tri){
    const s=[a,b,c].map(v=>JSON.stringify(v));
    for(let i=0;i<3;i++){const x=s[i],y=s[(i+1)%3],k=x<y?x+'|'+y:y+'|'+x;const v=aretes.get(k)||[0,0];v[0]++;v[1]+=x<y?1:-1;aretes.set(k,v);}
    volume+=dot(sub(a,orig),cross(sub(b,orig),sub(c,orig)))/6;
  }
  for(const [compte,sens] of aretes.values()){assert.equal(compte,2,p.nom+' : arête fermée');assert.equal(sens,0,p.nom+' : orientation');}
  assert.ok(volume>0,p.nom+' : volume extérieur positif');
}
function verifier(pieces,niveau){
  assert.ok(Array.isArray(pieces)&&pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let triangles=0,lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-mini-carte-survol-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(Array.isArray(p.tri)&&p.tri.length);triangles+=p.tri.length;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(let j=0;j<6;j++){const v=t[j];assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),p.nom+' : valeurs finies');if(j<3){for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}}else assert.ok(Math.abs(Math.hypot(...v)-1)<1e-6,p.nom+' : normale unitaire');}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,p.nom+' : face non dégénérée');
      for(const n of [na,nb,nc])assert.ok(dot(f,n)/aire>1e-8,p.nom+' : normale extérieure');
      if(na.some((v,i)=>Math.abs(v-nb[i])>1e-5||Math.abs(v-nc[i])>1e-5))lisses++;
    }
    verifierVolume(p);
  }
  assert.ok(lisses>0);assert.ok(triangles<=(niveau===1?350:2800));
  assert.equal(triangles,niveau===1?336:2752);
  assert.ok(Math.abs(min[0]+.075)<1e-8&&Math.abs(max[0]-.075)<1e-8);
  assert.ok(Math.abs(min[2]+.050)<1e-8&&Math.abs(max[2]-.050)<1e-8);
  assert.ok(Math.abs(min[1])<1e-8&&max[1]>.006&&max[1]<.009);
  for(const suffixe of ['fond-graphite','chant-verre','trace-ambre','curseur'])assert.ok(noms.has('poste-'+nom+'-'+suffixe));
  return triangles;
}
const piece=(p,s)=>p.find(v=>v.nom==='poste-'+nom+'-'+s);
const centre=p=>{const points=p.tri.flatMap(t=>t.slice(0,3));return [0,1,2].map(i=>(Math.min(...points.map(v=>v[i]))+Math.max(...points.map(v=>v[i])))/2);};

test('mini-carte : module autonome, registre et placement',()=>{
  const {poste,contexte,creer}=charger();assert.equal(typeof poste.creer,'function');
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.18,souplesse:0,rayon:.091,raccord:0});
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s|\bexport\s/);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('mini-carte : maillages fermés, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)for(const temps of [.4,1.2])verifier(creer({graine,niveau,temps,progression:.83}),niveau);
});
test('mini-carte : déterminisme, saisons inertes et graines distinctes',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();for(const graine of graines){const o=Object.freeze({graine,niveau,temps:.3,progression:.55});const h=hash(a.creer(o));a.creer({graine:12,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);variantes.add(hash(piece(a.creer(o),'trace-ambre').tri));}
    assert.equal(variantes.size,graines.length);
    const h=hash(a.creer({niveau}));for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({niveau,saison,vent:1})),h);
  }
});
test('mini-carte : valeurs hors domaine, niveaux et absence de partage mutable',()=>{
  const {creer}=charger(),h=hash(creer());
  for(const o of [undefined,null,false,0,'carte',{}, {graine:NaN,temps:Infinity,progression:-Infinity,niveau:NaN},{niveau:'1'},{niveau:2}])assert.equal(hash(creer(o)),h);
  for(const niveau of [0,1]){const a=creer({niveau}),b=creer({niveau}),h=hash(b);a[0].couleur[0]=99;a[0].tri[0][0][0]=99;a[0].tri[0][3][0]=99;assert.equal(hash(b),h);assert.equal(hash(creer({niveau})),h);verifier(creer({niveau,temps:Number.MAX_VALUE,progression:-Number.MAX_VALUE}),niveau);}
});
test('mini-carte : curseur pulsant à 1,6 s et déplacement cyclique indépendant du circuit',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const a=creer({niveau,temps:.4,progression:0}),b=creer({niveau,temps:1.2,progression:0}),c=creer({niveau,temps:.4,progression:.5});
    assert.equal(hash(piece(a,'trace-ambre')),hash(piece(b,'trace-ambre')));assert.equal(hash(piece(a,'trace-ambre')),hash(piece(c,'trace-ambre')));
    const ca=piece(a,'curseur'),cb=piece(b,'curseur'),cc=piece(c,'curseur');assert.ok(ca.couleur[1]>cb.couleur[1]);assert.ok(ca.tri.flatMap(t=>t.slice(0,3)).reduce((m,v)=>Math.max(m,v[1]),0)>cb.tri.flatMap(t=>t.slice(0,3)).reduce((m,v)=>Math.max(m,v[1]),0));assert.ok(Math.hypot(...sub(centre(ca),centre(cc)))>.02);
    assert.equal(hash(creer({niveau,temps:0,progression:0})),hash(creer({niveau,temps:1.6,progression:1})));
    assert.equal(hash(creer({niveau,progression:-.25})),hash(creer({niveau,progression:.75})));
    if(niveau===0)assert.notEqual(hash(piece(a,'halo-curseur')),hash(piece(b,'halo-curseur')));
  }
});
