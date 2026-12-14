import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/resolution-list.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/resolution-list.js'});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const matieres=new Set([1.125,1.25,7,7.125,7.25,7.375,16,17,18.125,23,27,28,29.125]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const proche=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,Image:interdit,XMLHttpRequest:interdit,require:interdit},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['resolution-list','temoin']);
  return ctx.BITUME.poste['resolution-list'];
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>0&&pieces.length<=14);
  assert.ok(compter(pieces)<=(niveau===1?300:2400),`budget ${compter(pieces)}`);
  const noms=new Set();let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-resolution-list-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,'resolution-list');assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length);const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);
      for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      for(const [x,y,z] of t.slice(0,3)){
        assert.ok(x>=-1e-10&&x<=.00545+1e-10);assert.ok(y>=-1e-10&&y<=.083+1e-10);
        assert.ok(z>=-.04000001&&z<=.04200001);
      }
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-13,'triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>1e-8,'normale extérieure');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-6))lisses++;
      volume+=dot(a,cross(b,c))/6;
      for(let i=0;i<3;i++){
        const A=JSON.stringify(t[i]),B=JSON.stringify(t[(i+1)%3]),sens=A<B?1:-1;
        const cle=A<B?A+';'+B:B+';'+A;const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=sens;aretes.set(cle,e);
      }
    }
    assert.ok(volume>0,'volume orienté vers extérieur');
    for(const [n,sens] of aretes.values()){assert.equal(n,2,'volume fermé');assert.equal(sens,0,'arête orientée');}
  }
  assert.ok(lisses>0,'normales interpolées');
}
function points(p,filtre){return p.filter(filtre).flatMap(x=>x.tri.flatMap(t=>t.slice(0,3)));}
const borne=(p,i)=>[Math.min(...p.map(v=>v[i])),Math.max(...p.map(v=>v[i]))];
const centre=(p,i)=>{const [a,b]=borne(p,i);return (a+b)/2;};
function corpsLigne(p,i,niveau){
  const y=.0755-.017*i;
  return points(p,x=>x.nom.endsWith('-corps')||(niveau===1&&x.nom.endsWith('-liseret')))
    .filter(v=>Math.abs(v[1]-y)<=.00750001);
}
test('registre autonome, taille et placement',()=>{
  const m=charger();assert.equal(typeof m.creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|XMLHttpRequest|require|importScripts)\b|Math\s*\.\s*random/);
  assert.equal(m.placement.souplesse,0);assert.equal(m.placement.raccord,0);assert.ok(m.placement.pas>0);
  assert.equal(hash(m.creer()),hash(m.creer({})));
});
for(const niveau of [0,1]){
  test(`cinq entrées, cotes et rapports exacts LOD ${niveau}`,()=>{
    const m=charger(),p=m.creer({niveau});verifier(p,niveau);
    for(const [i,ratio] of [4/3,16/10,16/9,21/9,32/9].entries()){
      const v=corpsLigne(p,i,niveau),[y0,y1]=borne(v,1),[z0,z1]=borne(v,2);
      proche(y1-y0,.015);proche(z1-z0,.08);
      const q=points(p,x=>x.nom.endsWith('-trace')||x.nom.endsWith('-traceActif'))
        .filter(v=>v[2]<.01&&Math.abs(v[1]-(.0755-.017*i))<.0075);
      const [a,b]=borne(q,1),[c,d]=borne(q,2);proche(b-a,.0076);proche((d-c)/(b-a),ratio);
    }
    proche(borne(corpsLigne(p,4,niveau),1)[0],0);
  });
  test(`géométrie et budget sur un tour entier LOD ${niveau}`,()=>{
    const m=charger();let max=0;
    for(let i=0;i<=100;i++){
      const p=m.creer({niveau,defilement:i/20,selection:i%5,survol:(i+2)%5,progressionSurvol:(i%11)/10});
      verifier(p,niveau);max=Math.max(max,compter(p));
    }
    assert.ok(max<=(niveau===1?300:2400));
    for(const d of [.001,.118,.24,.999999,4.999999,-1e20,1e20])verifier(m.creer({niveau,defilement:d}),niveau);
  });
  test(`survol 2 px, interpolation et sélection LOD ${niveau}`,()=>{
    const m=charger(),a=m.creer({niveau,survol:1,progressionSurvol:0}),b=m.creer({niveau,survol:1});
    proche(centre(corpsLigne(b,1,niveau),2)-centre(corpsLigne(a,1,niveau),2),.0005);
    proche(centre(corpsLigne(m.creer({niveau,survol:1,progressionSurvol:.5}),1,niveau),2),.00025);
    for(let i=0;i<5;i++)if(i!==1)proche(centre(corpsLigne(a,i,niveau),2),centre(corpsLigne(b,i,niveau),2));
    assert.equal(hash(m.creer({niveau,defilement:.5})),hash(m.creer({niveau,defilement:1,defilementDepuis:0,progressionDefilement:.5})));
    assert.equal(hash(m.creer({niveau,defilement:5.25})),hash(m.creer({niveau,defilement:.25})));
    assert.notEqual(hash(m.creer({niveau,selection:0})),hash(m.creer({niveau,selection:4})));
  });
}
test('déterminisme, saisons sans influence sur une pièce non végétale et entrées invalides',()=>{
  const a=charger(),b=charger();
  for(const niveau of [0,1])for(const graine of [0,46,-17,'ferro',NaN]){
    const o=Object.freeze({niveau,graine,survol:3,selection:4,defilement:.37});const attendu=hash(a.creer(o));
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(hash(a.creer({...o,saison,vent:1})),attendu);
    a.creer({niveau:1-niveau,defilement:3});assert.equal(hash(a.creer(o)),attendu);assert.equal(hash(b.creer(o)),attendu);
  }
  const p=a.creer(),attendu=hash(p);p[0].couleur[0]=99;p[0].tri[0][0][0]=99;
  assert.equal(hash(a.creer()),attendu);
  for(const x of [undefined,null,NaN,Infinity,-Infinity,'x',{}]){
    assert.equal(hash(a.creer({defilement:x,selection:x,survol:x,metresParPixel:x,progressionSurvol:x})),attendu);
  }
});
