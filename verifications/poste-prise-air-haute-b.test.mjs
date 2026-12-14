import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const nom='prise-air-haute-b';
const source=readFileSync(new URL('../src/poste/'+nom+'.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const graines=[0,1,46,20261214,-17,0x7fffffff,0xffffffff,'carbone','prise d’air',''];
function charger(){
  const interdit=()=>{throw Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,performance:{now:interdit},fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin'].sort());
  const poste=contexte.BITUME.poste[nom];
  return {poste,creer(options){contexte.options=options;try{return vm.runInContext('BITUME.poste["'+nom+'"].creer(options)',contexte,{timeout:2000});}finally{delete contexte.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const noms=new Set();let total=0,lisses=0;
  for(const p of pieces){
    assert.ok(p.nom.startsWith('poste-'+nom+'-')&&!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.equal(p.mat,7.125);
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);total++;
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const v of t.slice(0,3))for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
      const face=cross(sub(t[1],t[0]),sub(t[2],t[0])),aire=Math.hypot(...face);
      assert.ok(aire>1e-12);
      for(const n of t.slice(3)){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(face,n)/aire>1e-8);}
      if(t[3].some((v,i)=>Math.abs(v-t[4][i])>1e-5))lisses++;
      volume+=dot(t[0],cross(t[1],t[2]))/6;
      const ids=t.slice(0,3).map(v=>JSON.stringify(v));
      for(let i=0;i<3;i++){
        const a=ids[i],b=ids[(i+1)%3],cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
    }
    for(const e of aretes.values())assert.deepEqual(e,[2,0],'peau fermée et orientée');
    assert.ok(volume>0,'volume de matière positif');
  }
  assert.ok(total<=(niveau===0?3000:450));assert.ok(lisses>0);
  assert.ok(Math.abs(min[0]+.25)<1e-9&&Math.abs(max[0]-.25)<1e-9,'longueur 0,50 m');
  assert.ok(Math.abs(min[1])<1e-9&&max[1]>.21&&max[1]<.25,'sol et hauteur');
  assert.ok(max[2]-min[2]>.22&&max[2]-min[2]<.28,'largeur ovale');
  // Un rayon longitudinal au bas de l'entrée doit franchir le conduit sans
  // rencontrer de bouchon. Les rayons latéraux doivent heurter sa vraie paroi.
  const impacts=(y,z)=>pieces[0].tri.filter(t=>{
    const [a,b,c]=t,den=(b[2]-c[2])*(a[1]-c[1])+(c[1]-b[1])*(a[2]-c[2]);
    if(Math.abs(den)<1e-12)return false;
    const u=((b[2]-c[2])*(y-c[1])+(c[1]-b[1])*(z-c[2]))/den;
    const v=((c[2]-a[2])*(y-c[1])+(a[1]-c[1])*(z-c[2]))/den;
    return u>1e-9&&v>1e-9&&u+v<1-1e-9;
  }).length;
  assert.equal(impacts(.061,.007),0,'passage d’air longitudinal ouvert');
  assert.ok(impacts(.13,.055)>=2,'épaisseur réelle du conduit');
  return total;
}
test('enveloppe autonome, placement et taille',()=>{
  const {poste,creer}=charger();assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.deepEqual(JSON.parse(JSON.stringify(poste.placement)),{recul:[0,0],pas:.5,souplesse:0,rayon:.28,raccord:0});
  assert.equal(hash(creer()),hash(creer({})));verifier(creer(),0);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
});
test('déterminisme, graines, saisons et appels intercalés',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const hashes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau});const h=hash(a.creer(o));hashes.add(h);
      a.creer({graine:999,niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:.9})),h,'carbone insensible aux saisons');
    }assert.equal(hashes.size,graines.length);
  }
});
test('replis, LOD et absence de partage mutable',()=>{
  const {creer}=charger(),def=hash(creer());
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(hash(creer({graine})),def);
  for(const niveau of [undefined,null,0,-1,2,'1',NaN])assert.equal(hash(creer({niveau})),def);
  const a=creer(),b=creer();a[0].couleur[0]=42;a[0].tri[0][0][0]=42;
  assert.equal(hash(b),def);assert.equal(hash(creer()),def);
  assert.ok(verifier(creer({niveau:1}),1)<verifier(b,0));
});
