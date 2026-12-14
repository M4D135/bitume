import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/compteur-heure.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/compteur-heure.js'});
const nom='compteur-heure', empreinte=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,26,28,29.125]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const compter=p=>p.reduce((s,x)=>s+x.tri.length,0);
const graines=[0,1,46,-17,0xffffffff,'compteur','',NaN,Infinity,null];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,WebSocket:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  const module=ctx.BITUME.poste[nom];
  return {ctx,module,creer(o){ctx.options=o;try{return vm.runInContext("BITUME.poste['compteur-heure'].creer(options)",ctx,{timeout:2000});}finally{delete ctx.options;}}};
}
function verifier(pieces,niveau){
  assert.ok(pieces.length>=6&&pieces.length<=14);
  const noms=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let lisses=0;
  for(const p of pieces){
    assert.match(p.nom,/^poste-compteur-heure-.+$/);assert.ok(!noms.has(p.nom));noms.add(p.nom);
    assert.equal(p.groupe,nom);assert.ok(matieres.has(p.mat));
    assert.equal(p.couleur.length,3);assert.ok(p.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
    assert.ok(p.tri.length>0);
    const aretes=new Map();let volume=0;
    for(const t of p.tri){
      assert.equal(t.length,6);for(const v of t){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
      const [a,b,c,...ns]=t,f=cross(sub(b,a),sub(c,a)),aire=Math.hypot(...f);
      assert.ok(aire>1e-13,p.nom+' : triangle dégénéré');
      for(const n of ns){assert.ok(Math.abs(Math.hypot(...n)-1)<1e-8);assert.ok(dot(f,n)/aire>1e-7,p.nom+' : orientation');}
      if(ns[0].some((v,i)=>Math.abs(v-ns[1][i])>1e-5))lisses++;
      for(const v of [a,b,c])for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
      for(let i=0;i<3;i++){
        const a=JSON.stringify(t[i]),b=JSON.stringify(t[(i+1)%3]),cle=a<b?a+'|'+b:b+'|'+a;
        const e=aretes.get(cle)||[0,0];e[0]++;e[1]+=a<b?1:-1;aretes.set(cle,e);
      }
      volume+=dot(a,cross(b,c))/6;
    }
    // Les pigments et éclats sont des surfaces déposées, les pièces mécaniques des volumes.
    if(!/-(chiffres|usure|reflet)$/.test(p.nom)){
      for(const [n,sens] of aretes.values()){assert.equal(n,2,p.nom+' : arête fermée');assert.equal(sens,0,p.nom+' : arête orientée');}
      assert.ok(volume>0,p.nom+' : volume extérieur');
    }
  }
  assert.ok(lisses>0);assert.ok(noms.has('poste-compteur-heure-tambours'));assert.ok(noms.has('poste-compteur-heure-chiffres'));
  assert.ok(noms.has('poste-compteur-heure-bord-verre'));
  assert.ok(Math.abs(min[1])<1e-10);assert.ok(Math.abs(max[1]-.04)<1e-10);
  assert.ok(Math.abs(min[2]+.02)<1e-10);assert.ok(Math.abs(max[2]-.02)<1e-10);
  assert.ok(min[0]>=-.010&&max[0]<=.018&&max[0]-min[0]>.022);
  assert.ok(compter(pieces)<=(niveau?500:4500));
}
test('registre autonome, taille et placement',()=>{
  const {ctx,module,creer}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),[nom,'temoin'].sort());
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);assert.equal(module.placement.rayon,.02);assert.equal(module.placement.souplesse,0);
  assert.equal(module.placement.raccord,0);assert.ok(module.placement.pas>.04);
  verifier(creer(),0);assert.equal(empreinte(creer()),empreinte(creer({})));
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
});
for(const niveau of [0,1])test('géométrie, normales, volumes, cotes et budget LOD '+niveau,()=>{
  const {creer}=charger();for(const graine of graines)verifier(creer({graine,niveau}),niveau);
  for(const heures of [0,1,8,88,888,999.99,-1,1e100,[12.2,38.9,997.7],[NaN,Infinity,null]])verifier(creer({heures,niveau}),niveau);
});
test('déterminisme, saisons neutres, options inchangées et créations indépendantes',()=>{
  const a=charger(),b=charger();for(const niveau of [0,1]){
    const o=Object.freeze({graine:'test',niveau,heures:Object.freeze([13.5,26,999.1])}),p=a.creer(o),h=empreinte(p);
    a.creer({graine:17,niveau:1-niveau});assert.equal(empreinte(a.creer(o)),h);assert.equal(empreinte(b.creer(o)),h);
    for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison,vent:10})),h);
    p[0].couleur[0]=42;p[0].tri[0][0][0]=42;assert.equal(empreinte(a.creer(o)),h);
    assert.notEqual(empreinte(a.creer({graine:12,niveau})),empreinte(a.creer({graine:13,niveau})));
  }
  assert.equal(empreinte(a.creer(null)),empreinte(a.creer()));assert.equal(empreinte(a.creer({graine:NaN})),empreinte(a.creer()));
});
test('trois registres cumulés, rotation et retenue décimale, sans allocation continue',()=>{
  const {creer}=charger();for(const niveau of [0,1]){
    const chiffres=o=>creer({niveau,heures:o}).find(p=>p.nom.endsWith('-chiffres')).tri;
    assert.notEqual(empreinte(chiffres([19,58,77])),empreinte(chiffres([19.5,58,77])));
    assert.notEqual(empreinte(chiffres([19,58,77])),empreinte(chiffres([19,58,78])));
    assert.equal(empreinte(chiffres([1000,1,2])),empreinte(chiffres([0,1,2])));
  }
  assert.ok(compter(creer({niveau:1,heures:888}))<compter(creer({niveau:0,heures:888})));
});
