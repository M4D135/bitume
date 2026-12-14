import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/stand-outils.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/stand-outils.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,118,20261214,-17,0xffffffff,'atelier',''];
const saisons=['printemps','ete','automne','hiver'];
const materiaux=new Set([17,7.375,1.125,7.25]);
const noms=['servante','crics','bidons','groupe-electrogene','acier-outils','tuyaux-roues'];
function charger(){
  const interdit=nom=>()=>{throw Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math); Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),require:interdit('require'),Image:interdit('Image'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  const poste=contexte.BITUME.poste['stand-outils'];
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['stand-outils','temoin']);
  return {poste,creer:o=>poste.creer(o)};
}
function verifier(pieces,niveau){
  assert.equal(pieces.length,6);
  let total=0,lisses=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const [j,p] of pieces.entries()){
    assert.equal(p.nom,'poste-stand-outils-'+noms[j]); assert.equal(p.groupe,'stand-outils');
    assert.ok(materiaux.has(p.mat)); assert.equal(p.couleur.length,3);
    assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0); total+=p.tri.length;
    const aretes=new Map(); let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const q of t){assert.equal(q.length,3); assert.ok(q.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12);
      for(const q of ns){assert.ok(Math.abs(Math.hypot(...q)-1)<1e-6);assert.ok(dot(f,q)/aire>1e-8);}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      for(const q of [a,b,c])q.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);});
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
    }
    for(const [nombre,sens] of aretes.values()){assert.equal(nombre,2,p.nom+' : arête fermée');assert.equal(sens,0,p.nom+' : orientation');}
    assert.ok(volume>0,p.nom+' : volume extérieur');
  }
  assert.ok(lisses>0);
  assert.ok(total<=(niveau===0?6000:700));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]>=1&&max[1]<=1.1);
  assert.ok(min[0]>=-1.5&&max[0]<=1.5&&max[0]-min[0]>2.4);
  assert.ok(min[2]>=-1.15&&max[2]<=1.15&&max[2]-min[2]>1.8);
  return total;
}
test('stand-outils : contrat et autonomie',()=>{
  const {poste,creer}=charger();const p=poste.placement;
  assert.ok(p.recul[0]>=0&&p.recul[1]>=p.recul[0]&&p.pas>0&&p.rayon>=1.8);
  assert.equal(p.souplesse,0);assert.equal(p.raccord,0);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bDate\s*\(/);
  verifier(creer(),0);assert.equal(hash(creer()),hash(creer({})));
});
for(const niveau of [0,1])test('stand-outils : six pièces, cotes, normales et budget LOD '+niveau,()=>{
  const {creer}=charger();const comptes=graines.map(graine=>verifier(creer({graine,niveau}),niveau));
  assert.equal(new Set(comptes).size,1);
});
test('stand-outils : déterminisme inter-VM, saison et vent invariants (objet rigide)',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const variantes=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau}),h=hash(a.creer(o));variantes.add(h);
      a.creer({graine:'intercale',niveau:1-niveau});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
      for(const saison of saisons)assert.equal(hash(a.creer({...o,saison,vent:.8})),h);
    }
    assert.equal(variantes.size,graines.length);
  }
});
test('stand-outils : entrées invalides et tableaux indépendants',()=>{
  const {creer}=charger();const defaut=hash(creer());
  for(const o of [null,false,0,'atelier',{}, {graine:NaN},{graine:Infinity},{niveau:NaN},{niveau:'1'}])assert.equal(hash(creer(o)),defaut);
  const a=creer(),b=creer();a[0].couleur[0]=1;a[0].tri[0][0][0]=42;assert.equal(hash(b),defaut);assert.equal(hash(creer()),defaut);
});
