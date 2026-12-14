import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/barre-progression.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename:'src/poste/barre-progression.js' });
const nom = 'barre-progression';
const matieres = new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const graines = [0,1,46,-17,0xffffffff,'ambre',''];
const empreinte = p => createHash('sha256').update(JSON.stringify(p)).digest('hex');
const compter = p => p.reduce((n,q) => n+q.tri.length,0);
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const trouver = (p,s) => p.find(q => q.nom === 'poste-'+nom+'-'+s);
function charger() {
  const interdit = () => { throw Error('API interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin = Object.freeze({intact:true});
  const c = vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit},fetch:interdit,Image:interdit,
    require:interdit,XMLHttpRequest:interdit,WebSocket:interdit,setTimeout:interdit,setInterval:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);
  assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),[nom,'temoin']);
  const creer = options => {
    c.optionsDeTest = options;
    try { return vm.runInContext('BITUME.poste["barre-progression"].creer(optionsDeTest)',c,{timeout:2000}); }
    finally { delete c.optionsDeTest; }
  };
  return {poste:c.BITUME.poste[nom],creer};
}
// Vérifie la fermeture et l'orientation de chaque composant, même pour les bulles disjointes.
function verifierVolumes(p) {
  const sommets=new Map(), aretes=new Map(), parents=p.tri.map((_,i)=>i);
  const racine=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const id=v=>{const k=JSON.stringify(v);if(!sommets.has(k))sommets.set(k,sommets.size);return sommets.get(k);};
  p.tri.forEach((t,i)=>{
    const v=t.slice(0,3).map(id);
    for(let j=0;j<3;j++) {
      const a=v[j],b=v[(j+1)%3], k=Math.min(a,b)+':'+Math.max(a,b);
      if(!aretes.has(k))aretes.set(k,[]);
      const l=aretes.get(k);
      if(l.length)parents[racine(i)]=racine(l[0][0]);
      l.push([i,a<b?1:-1]);
    }
  });
  for(const l of aretes.values()) {
    assert.equal(l.length,2,p.nom+': arête fermée');
    assert.equal(l[0][1]+l[1][1],0,p.nom+': arête orientée');
  }
  const volumes=new Map();
  p.tri.forEach((t,i)=>{
    const k=racine(i);
    if(!volumes.has(k))volumes.set(k,{o:t[0],v:0});
    const q=volumes.get(k),[a,b,c]=t.slice(0,3).map(x=>sub(x,q.o));
    q.v+=dot(a,cross(b,c))/6;
  });
  for(const {v} of volumes.values())assert.ok(v>0,p.nom+': volume extérieur');
}
function bornes(pieces) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of pieces)for(const t of p.tri)for(const v of t.slice(0,3))for(let i=0;i<3;i++) {
    min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);
  }
  return {min,max};
}
function verifier(pieces,niveau) {
  assert.ok(Array.isArray(pieces)&&pieces.length>=2&&pieces.length<=14);
  const noms=new Set();let lisses=0;
  for(const p of pieces) {
    assert.match(p.nom,/^poste-barre-progression-.+$/);
    assert.equal(p.groupe,nom);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok(matieres.has(p.mat));
    assert.ok(p.couleur.length===3&&p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    for(const t of p.tri) {
      assert.equal(t.length,6);
      for(const v of t)assert.ok(v.length===3&&v.every(Number.isFinite));
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),l=Math.hypot(...f);
      assert.ok(l>1e-13,p.nom+': aire non nulle');
      for(const n of [na,nb,nc]) {
        assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,p.nom+': normale unitaire');
        assert.ok(dot(f,n)/l>1e-8,p.nom+': normale extérieure');
      }
      if(Math.hypot(...sub(na,nb))>1e-5||Math.hypot(...sub(na,nc))>1e-5)lisses++;
    }
    verifierVolumes(p);
  }
  assert.ok(lisses>0);
  const {min,max}=bornes(pieces);
  assert.ok(Math.abs(min[1])<1e-10&&Math.abs(max[1]-.008)<1e-10);
  assert.ok(Math.abs(min[2]+.075)<1e-10&&Math.abs(max[2]-.075)<1e-10);
  assert.ok(min[0]>=-.0014-1e-10&&max[0]<=.0023+1e-10);
  assert.ok(compter(pieces)<=(niveau===1?200:1800));
}

test('registre autonome, taille et placement',()=>{
  const {poste,creer}=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
  const p=poste.placement;assert.equal(p.recul.length,2);assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]);
  assert.ok(p.pas>=.15&&p.rayon>=.075&&p.souplesse===0&&p.raccord===0);
  verifier(creer(),0);
});
for(const niveau of [0,1])test('géométrie, normales, cotes, budget LOD '+niveau,()=>{
  const {creer}=charger();
  for(const graine of graines)for(const progression of [0,.0003,.01,.05,.25,.65,1]) {
    verifier(creer({graine,niveau,progression,temps:graine===1?-2:1.75}),niveau);
  }
  assert.equal(compter(creer({niveau})),niveau===0?1580:196);
});
test('progression bornée, remplissage gauche-droite et bulles confinées',()=>{
  const {creer}=charger();
  for(const niveau of [0,1]) {
    assert.equal(trouver(creer({niveau,progression:0}),'liquide-ambre'),undefined);
    let precedent=-.074;
    for(const progression of [.01,.1,.25,.65,.95,1]) {
      const p=creer({niveau,progression,temps:1.4}),l=trouver(p,'liquide-ambre');
      const {min,max}=bornes([l]);
      assert.ok(Math.abs(min[2]+.0739)<1e-10);
      assert.ok(Math.abs(max[2]-(-.0739+.1478*progression))<1e-10&&max[2]>precedent);
      precedent=max[2];
      const b=trouver(p,'microbulles');
      if(b) {
        const bb=bornes([b]);assert.ok(bb.min[2]>min[2]&&bb.max[2]<max[2]);
        assert.ok(bb.min[1]>min[1]&&bb.max[1]<max[1]);
      }
    }
    assert.equal(empreinte(creer({niveau,progression:-1})),empreinte(creer({niveau,progression:0})));
    assert.equal(empreinte(creer({niveau,progression:2})),empreinte(creer({niveau,progression:1})));
  }
});
test('animation déterministe, boucle de huit secondes, graines et saisons',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]) {
    const o=Object.freeze({graine:'ambre',niveau,progression:.65,temps:1.25});
    const attendu=empreinte(a.creer(o));
    assert.notEqual(empreinte(a.creer({...o,temps:2.5})),attendu);
    assert.notEqual(empreinte(a.creer({...o,graine:'autre'})),attendu);
    assert.equal(empreinte(a.creer({...o,temps:9.25})),attendu);
    assert.equal(empreinte(a.creer(o)),attendu);
    assert.equal(empreinte(b.creer(o)),attendu);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:1})),attendu);
  }
});
test('entrées non finies et absence de partage mutable',()=>{
  const {creer}=charger(),defaut=empreinte(creer());
  for(const o of [null,false,0,'',{}, {graine:NaN,temps:Infinity,progression:NaN,niveau:'1'}, {graine:{},temps:-Infinity,progression:Infinity}])assert.equal(empreinte(creer(o)),defaut);
  const a=creer(),b=creer();a[0].couleur[0]=123;a[0].tri[0][0][0]=123;a[0].tri[0][3][0]=123;
  assert.equal(empreinte(b),defaut);assert.equal(empreinte(creer()),defaut);
});
