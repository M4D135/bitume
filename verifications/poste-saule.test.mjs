import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/saule.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/saule.js'});
const saisons=['printemps','ete','automne','hiver'],graines=[0,88,-17,0xffffffff,'rive','saule'];
const budgets=[14000,3000,500],hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');},math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,fetch:interdit,require:interdit,Image:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['saule','temoin']);
  const p=c.BITUME.poste.saule;
  return {placement:p.placement,creer:p.creer};
}
function verifier(pieces,niveau,saison,placement){
  let count=0,ymin=Infinity,ymax=-Infinity,rmax=0,rideau=0,lisses=0;
  const noms=new Set();
  assert.ok(pieces.length>0&&pieces.length<=14);
  for(const p of pieces){
    assert.match(p.nom,/^poste-saule-/);assert.equal(p.groupe,'saule');assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.ok([26,27].includes(p.mat));assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    assert.ok(p.tri.length>0);count+=p.tri.length;
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-12,'triangle dégénéré');
      for(const n of [na,nb,nc]){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(na.some((x,i)=>Math.abs(x-nb[i])>1e-5))lisses++;
      for(const v of [a,b,c]){ymin=Math.min(ymin,v[1]);ymax=Math.max(ymax,v[1]);rmax=Math.max(rmax,Math.hypot(v[0],v[2]));if(p.nom.endsWith('rameaux')&&v[1]<.5&&Math.hypot(v[0],v[2])>2)rideau++;}
      // Toutes les arêtes doivent avoir exactement deux faces opposées.
      const keys=[a,b,c].map(x=>JSON.stringify(x));
      for(let j=0;j<3;j++){const a=keys[j],b=keys[(j+1)%3],key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);}
      volume+=dot(a,cross(b,c))/6;
    }
    for(const [nb,sens] of edges.values()){assert.equal(nb,2,'volume fermé');assert.equal(sens,0,'orientation cohérente');}
    assert.ok(volume>0,'volume orienté vers extérieur');
  }
  assert.ok(noms.has('poste-saule-tronc'));assert.ok(lisses>0);assert.ok(count<=budgets[niveau]);
  assert.ok(Math.abs(ymin)<1e-8&&ymax>=9.9&&ymax<=10.05,'hauteur et ancrage');
  assert.ok(rmax<=placement.rayon,'encombrement');assert.ok(rideau>0,'rameaux près du sol');
  assert.equal(pieces.some(p=>p.nom.includes('feuilles')),saison!=='hiver');
  if(niveau===0){assert.equal(noms.has('poste-saule-chatons'),saison==='printemps');assert.equal(noms.has('poste-saule-capsules'),saison==='ete');}
  return count;
}
test('saule autonome : taille, placement, défaut et interdictions',()=>{
  const {creer,placement}=charger();assert.ok(Buffer.byteLength(source)<=14000);assert.ok(placement.recul[0]>=placement.rayon);assert.ok(placement.pas>0&&placement.raccord===0&&placement.souplesse>=0&&placement.souplesse<=1);
  assert.doesNotMatch(source,/\bMath\s*\.\s*random|\bDate\b|\b(?:document|window|fetch|require|Image|importScripts)\b/);
  const h=hash(creer());assert.equal(h,hash(creer({})));assert.equal(h,hash(creer({saison:'automne'})));assert.equal(h,hash(creer({graine:NaN,niveau:NaN,vent:Infinity,saison:'invalide'})));
});
for(const niveau of [0,1,2])test('saule : géométrie, normales, volumes, cotes, saisons, budget LOD '+niveau,()=>{
  const {creer,placement}=charger();for(const graine of graines)for(const saison of saisons)verifier(creer({graine,niveau,saison,vent:graine===88?1:-.7}),niveau,saison,placement);
});
test('saule : déterminisme, variation des graines, saisons, vent et isolation',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1,2]){
    const o=Object.freeze({graine:88,niveau,saison:'automne',vent:.4}),x=a.creer(o),h=hash(x);
    a.creer({graine:9,niveau,saison:'hiver'});assert.equal(hash(a.creer(o)),h);assert.equal(hash(b.creer(o)),h);
    assert.notEqual(hash(a.creer({...o,graine:89})),h);assert.notEqual(hash(a.creer({...o,vent:-.4})),h);assert.notEqual(hash(a.creer({...o,saison:'ete'})),h);
    x[0].tri[0][0][0]=42;assert.equal(hash(a.creer(o)),h);
  }
});
