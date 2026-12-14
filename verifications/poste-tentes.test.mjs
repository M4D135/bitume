import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/tentes.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/tentes.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,115,20261214,-17,0xffffffff,'spectateurs',''];
const vents=[0,1,-1,.37,[.6,-.7],[.4,0,.8],{x:-1,z:.7},NaN];
const saisons=['printemps','ete','automne','hiver'];
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  const poste=contexte.BITUME.poste.tentes;
  return {contexte,poste,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste.tentes.creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
// Vérifie chaque arête et chaque composante fermée, même avec des normales
// différentes de part et d'autre d'une couture. Le volume signé doit être positif.
function verifierVolumes(piece){
  const sommets=new Map(),aretes=new Map(),parents=piece.tri.map((_,i)=>i);
  function racine(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;}
  function sommet(v){const c=JSON.stringify(v);if(!sommets.has(c))sommets.set(c,sommets.size);return sommets.get(c);}
  piece.tri.forEach((tri,i)=>{const ids=tri.slice(0,3).map(sommet);for(let j=0;j<3;j++){
    const a=ids[j],b=ids[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b),sens=a<b?1:-1;
    if(!aretes.has(cle))aretes.set(cle,[]);const voisines=aretes.get(cle);
    if(voisines.length)parents[racine(i)]=racine(voisines[0][0]);voisines.push([i,sens]);
  }});
  for(const voisins of aretes.values()){assert.equal(voisins.length,2,piece.nom+' : arête fermée');assert.equal(voisins[0][1]+voisins[1][1],0,piece.nom+' : arête orientée');}
  const volumes=new Map();piece.tri.forEach((tri,i)=>{const id=racine(i);if(!volumes.has(id))volumes.set(id,{origine:tri[0],v:0});const vol=volumes.get(id),[a,b,c]=tri.slice(0,3).map(p=>sub(p,vol.origine));vol.v+=dot(a,cross(b,c))/6;});
  for(const {v} of volumes.values())assert.ok(v>1e-14,piece.nom+' : volume extérieur '+v);
}
function verifier(pieces,niveau,placement){
  assert.ok(pieces.length>=9&&pieces.length<=14);const noms=new Set();let lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces){
    assert.match(p.nom,/^poste-tentes-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tentes');assert.ok([1.125,26,29.125].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.ok(p.tri.length>0);
    for(const tri of p.tri){
      assert.equal(tri.length,6);for(const v of tri){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite),p.nom+' : NaN');}
      const [a,b,c,...ns]=tri,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(n,face)/aire>1e-8,p.nom+' : normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c]){for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}assert.ok(Math.hypot(v[0],v[2])<=placement.rayon);}
    }
    verifierVolumes(p);
  }
  for(const n of ['toile-1','toile-2','toile-3','auvent','haubans','piquets','armature','rabats'])assert.ok(noms.has('poste-tentes-'+n),n);
  assert.ok(lisses>0);assert.ok(compter(pieces)<=(niveau===1?600:5200));
  assert.ok(Math.abs(min[1])<1e-8,'ancrage y=0');assert.ok(max[1]>2.3&&max[1]<2.5,'hauteur auvent');
  assert.ok(min[0]>=-5.5&&max[0]<=5.5&&max[0]-min[0]>9,'longueur');
  assert.ok(min[2]>=-4.1&&max[2]<=5.2&&max[2]-min[2]>7,'largeur');
}
test('tentes : module autonome, registre et placement',()=>{
  const {contexte,poste,creer}=charger();assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['temoin','tentes']);
  assert.ok(Buffer.byteLength(source)<=14000);const p=poste.placement;assert.ok(p.recul[0]>=p.rayon&&p.recul[1]>=p.recul[0]);assert.ok(p.pas>=2*p.rayon&&p.souplesse>=0&&p.souplesse<=1);assert.equal(p.raccord,0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random|\bimport\s*(?:\(|['"{*])|\bexport\s/);
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0,p);
});
for(const niveau of [0,1])test('tentes : budgets, volumes, normales, cotes et vent LOD '+niveau,()=>{
  const {poste,creer}=charger();for(const graine of graines)for(const vent of vents)verifier(creer({graine,niveau,vent}),niveau,poste.placement);
});
test('tentes : déterminisme, saisons non végétales et options immuables',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1])for(const graine of graines){
    const options=Object.freeze({graine,niveau,vent:Object.freeze({x:.5,z:-.6})}),attendu=hash(a.creer(options));a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(options)),attendu);assert.equal(hash(b.creer(options)),attendu);
    for(const saison of saisons)assert.equal(hash(a.creer({...options,saison})),attendu,'la toile ne change pas de saison');
  }
});
test('tentes : vent déforme les toiles et non les ancrages, même au LOD 1',()=>{
  const {creer}=charger();for(const niveau of [0,1]){const a=creer({graine:115,niveau,vent:-1}),b=creer({graine:115,niveau,vent:1});
    for(const nom of ['toile-1','toile-2','toile-3','auvent'])assert.notEqual(hash(a.find(p=>p.nom==='poste-tentes-'+nom)),hash(b.find(p=>p.nom==='poste-tentes-'+nom)));
    for(const nom of ['piquets','armature'])assert.equal(hash(a.find(p=>p.nom==='poste-tentes-'+nom)),hash(b.find(p=>p.nom==='poste-tentes-'+nom)));
    assert.equal(hash(creer({niveau,vent:NaN})),hash(creer({niveau,vent:0})));assert.equal(hash(creer({niveau,vent:5})),hash(creer({niveau,vent:1})));
    assert.equal(new Set(graines.map(graine=>hash(creer({graine,niveau})))).size,graines.length);
  }assert.ok(compter(creer({niveau:1}))<compter(creer({niveau:0})));
});
test('tentes : pas de tableaux mutables partagés',()=>{
  const {creer}=charger();const a=creer(),b=creer(),h=hash(b);a[0].tri[0][0][0]=42;a[0].tri[0][3][0]=42;a[0].couleur[0]=42;assert.equal(hash(b),h);assert.equal(hash(creer()),h);
});
