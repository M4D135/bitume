import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/stepper.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/stepper.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const proches=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+" != "+String(b));
const compter=p=>p.reduce((s,v)=>s+v.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const c=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,Image:interdit,require:interdit,setTimeout:interdit,performance:{now:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(c,{timeout:1000});
  assert.equal(c.BITUME.temoin,temoin);assert.equal(c.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(c.BITUME.poste).sort(),['stepper','temoin']);
  return c.BITUME.poste.stepper;
}
function verifier(pieces,niveau,etape){
  assert.ok(pieces.length<=14);
  const noms=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-stepper-/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'stepper');assert.ok([1.125,7.375,16,17].includes(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const [i,v] of t.entries()){
        assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));
        if(i<3)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}
        else proches(Math.hypot(...v),1);
      }
      const [a,b,c,na,nb,nc]=t,face=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...face);
      assert.ok(aire>1e-12,p.nom+' : triangle dégénéré');
      for(const n of [na,nb,nc])assert.ok(dot(face,n)/aire>1e-8,p.nom+' : normale inversée');
      if(Math.hypot(...sub(na,nb))>1e-5)lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let j=0;j<3;j++){
        const a=JSON.stringify(t[j]),b=JSON.stringify(t[(j+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
    }
    assert.ok(volume>0,p.nom+' : volume extérieur');
    for(const [nb,sens] of aretes.values()){assert.equal(nb,2,p.nom+' : fermeture');assert.equal(sens,0,p.nom+' : orientation');}
    if(p.nom.endsWith('-futur')){
      // Aucune surface ne traverse le centre du trou, y compris au LOD 1.
      const i=Number(p.nom.split('-')[3]),z=-.044+i*.088/3;
      for(const t of p.tri)for(const v of t.slice(0,3))assert.ok(Math.hypot(v[1]-.006,v[2]-z)>=.0047);
    }
  }
  assert.ok(lisses>0);proches(lo[0],0);proches(hi[0],.0018);proches(lo[1],0);proches(hi[1],.012);
  proches(lo[2],-.05);proches(hi[2],.05);proches(hi[2]-lo[2],.1);
  assert.equal(pieces.filter(p=>p.nom.endsWith('-atteint')).length,etape);
  assert.equal(pieces.filter(p=>p.nom.endsWith('-courant')).length,1);
  assert.equal(pieces.filter(p=>p.nom.endsWith('-futur')).length,3-etape);
  assert.equal(pieces.filter(p=>p.nom.includes('-liaison-')).length,3);
  assert.equal(pieces.filter(p=>p.nom.includes('-liaison-')&&p.mat===17).length,etape);
  assert.ok(compter(pieces)<=(niveau?150:1200));
}

test('stepper : registre autonome, placement et taille du fichier',()=>{
  const p=charger(),r=p.placement;
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  assert.equal(r.recul.join(','),'0,0');assert.equal(r.pas,.1);assert.equal(r.souplesse,0);
  assert.ok(r.rayon>=.05);assert.equal(r.raccord,0);
  assert.doesNotMatch(source,/\bMath\.random\b|\bDate\b|\b(?:document|window|fetch|Image|require)\b/);
});
for(const niveau of [0,1])test('stepper : quatre étapes, volumes, normales, cotes et budget LOD '+niveau,()=>{
  const p=charger();
  for(let etape=0;etape<4;etape++)for(const temps of [0,.3,.6,.9,1.2,-.6])verifier(p.creer({niveau,etape,temps}),niveau,etape);
  assert.equal(Math.max(...[0,1,2,3].map(etape=>compter(p.creer({niveau,etape})))),niveau?144:1164);
});
test('stepper : pulsation périodique déterministe du courant seulement',()=>{
  const p=charger();
  for(const niveau of [0,1]){
    const a=p.creer({niveau,temps:0}),b=p.creer({niveau,temps:.6});
    assert.notEqual(hash(a),hash(b));assert.equal(hash(a),hash(p.creer({niveau,temps:1.2})));
    const fixes=v=>v.filter(x=>!x.nom.endsWith('-courant')&&!x.nom.endsWith('-coeur'));
    assert.equal(hash(fixes(a)),hash(fixes(b)));
    const courant=v=>v.find(x=>x.nom.endsWith('-courant'));
    assert.ok(courant(b).couleur[0]>courant(a).couleur[0]);
    assert.ok(courant(b).couleur[1]>courant(a).couleur[1]);
  }
});
test('stepper : saisons neutres, indépendance de la graine et déterminisme entre VM',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const etape of [0,1,2,3]){
    const o=Object.freeze({niveau,etape,temps:.37,graine:47}),attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])for(const graine of [0,46,-7,'bitume'])
      assert.equal(hash(b.creer({...o,graine,saison})),attendu);
    assert.equal(hash(a.creer(o)),attendu);
  }
});
test('stepper : entrées invalides, bornage et absence de NaN',()=>{
  const p=charger(),defaut=hash(p.creer());
  for(const o of [undefined,null,false,0,'stepper',{}, {etape:NaN,temps:Infinity,niveau:'1',graine:NaN}])assert.equal(hash(p.creer(o)),defaut);
  assert.equal(hash(p.creer({etape:-9})),hash(p.creer({etape:0})));
  assert.equal(hash(p.creer({etape:99})),hash(p.creer({etape:3})));
  assert.equal(hash(p.creer({etape:1.9})),defaut);
  for(const temps of [-Number.MAX_VALUE,Number.MAX_VALUE,NaN,Infinity,-Infinity])verifier(p.creer({temps}),0,1);
});
test('stepper : créations indépendantes et LOD réduit',()=>{
  const p=charger(),a=p.creer(),b=p.creer(),h=hash(b);
  a[0].couleur[0]=10;a[0].tri[0][0][0]=10;a[0].tri[0][3][0]=10;
  assert.equal(hash(b),h);assert.equal(hash(p.creer()),h);
  for(const etape of [0,1,2,3])assert.ok(compter(p.creer({niveau:1,etape}))<compter(p.creer({etape})));
});
