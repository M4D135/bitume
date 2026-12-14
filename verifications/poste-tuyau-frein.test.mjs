import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/tuyau-frein.js',import.meta.url),'utf8');
const script=new vm.Script(source);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const graines=[0,1,199,20261214,-17,0xffffffff,'inox',''];
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin={};const c=vm.createContext({BITUME:{poste:{temoin}},Math:math,Date:interdit,fetch:interdit,require:interdit,Image:interdit},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});assert.equal(c.BITUME.poste.temoin,temoin);
  return c.BITUME.poste['tuyau-frein'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let total=0,lisse=false;
  for(const p of pieces){
    assert.match(p.nom,/^poste-tuyau-frein-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'tuyau-frein');assert.ok([1.125,1.25,7].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
    const edges=new Map();let volume=0;
    for(const t of p.tri){
      total++;assert.equal(t.length,6);
      for(let i=0;i<6;i++){
        assert.equal(t[i].length,3);assert.ok(t[i].every(Number.isFinite));
        if(i<3)for(let j=0;j<3;j++){min[j]=Math.min(min[j],t[i][j]);max[j]=Math.max(max[j],t[i][j]);}
        else assert.ok(Math.abs(Math.hypot(...t[i])-1)<1e-8);
      }
      const [a,b,c,na,nb,nc]=t,f=cross(sub(b,a),sub(c,a));
      assert.ok(Math.hypot(...f)>1e-12);
      for(const n of [na,nb,nc])assert.ok(dot(f,n)>0, p.nom+' : normale retournée');
      if(Math.hypot(...sub(na,nb))>1e-5)lisse=true;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),key=a<b?a+'|'+b:b+'|'+a,old=edges.get(key)||[0,0];
        old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);
      }
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const v of edges.values()){assert.equal(v[0],2);assert.equal(v[1],0);}
  }
  assert.ok(lisse);assert.equal(total,niveau?76:596);assert.ok(total<=(niveau?80:600));
  assert.ok(Math.abs(min[1])<1e-8);assert.ok(max[1]<=.01155);
  assert.ok(max[0]-min[0]>.49&&max[0]-min[0]<.54);assert.ok(max[2]-min[2]>.05&&max[2]-min[2]<.10);
  // Longueur développée du flexible : centres des sections ordonnées en x.
  const tube=pieces.find(p=>p.nom.endsWith('tresse-inox')),n=niveau?4:6;
  const uniques=[...new Map(tube.tri.flatMap(t=>t.slice(0,3)).map(v=>[JSON.stringify(v),v])).values()].sort((a,b)=>a[0]-b[0]);
  const centres=[];for(let i=0;i<uniques.length;i+=n)centres.push([0,1,2].map(j=>uniques.slice(i,i+n).reduce((sum,v)=>sum+v[j],0)/n));
  let longueur=0;for(let i=1;i<centres.length;i++)longueur+=Math.hypot(...sub(centres[i],centres[i-1]));
  assert.ok(longueur>.497&&longueur<.501,'longueur développée : '+longueur);
  // Six pans, distance entre deux faces opposées = 10 mm, axe local oblique.
  const ecrous=pieces.find(p=>p.nom.endsWith('hexagonaux'));
  assert.ok(ecrous.tri.some(t=>Math.abs(Math.hypot(...sub(t[0],t[1]))-.01/Math.sqrt(3))<1e-9));
  assert.equal(pieces.some(p=>p.nom.endsWith('gaine-spiralee')),niveau===0);
  assert.equal(pieces.some(p=>p.nom.endsWith('traces-huile')),niveau===0);
  return total;
}
test('registre, placement et autonomie',()=>{
  const p=charger();assert.equal(typeof p.creer,'function');assert.equal(p.placement.raccord,0);assert.ok(p.placement.rayon>=.27);
  assert.ok(Buffer.byteLength(source)<=14000);assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\bfetch\b|\bdocument\b/);
  assert.equal(hash(p.creer()),hash(p.creer({})));verifier(p.creer(),0);
});
for(const niveau of [0,1])test('géométrie, cotes, normales et budget niveau '+niveau,()=>{
  const p=charger();for(const graine of graines)verifier(p.creer({graine,niveau}),niveau);
});
test('déterminisme, saisons inertes (pièce mécanique), entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1]){
    const h=new Set();for(const graine of graines){
      const o=Object.freeze({graine,niveau}),attendu=hash(a.creer(o));h.add(attendu);a.creer({graine:42,niveau:1-niveau});
      assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);
    }assert.equal(h.size,graines.length);
  }
  for(const graine of [null,NaN,Infinity,{},[]])assert.equal(hash(a.creer({graine})),hash(a.creer()));
  const p=a.creer(),q=a.creer(),avant=hash(q);p[0].couleur[0]=0;p[0].tri[0][0][0]=42;assert.equal(hash(q),avant);
});
