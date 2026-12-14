import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/son-modal-close.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/son-modal-close.js'});
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),Float32Array,
    BITUME:{poste:{temoin},temoin},Date:interdit('Date'),
    performance:{now:interdit('performance.now')},crypto:{getRandomValues:interdit('crypto')},
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XHR'),WebSocket:interdit('WebSocket'),
    Image:interdit('Image'),require:interdit('require'),setTimeout:interdit('setTimeout'),
    setInterval:interdit('setInterval')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,creer:contexte.BITUME.poste['son-modal-close'].creer};
}
const empreinte=({gauche,droite})=>createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
const rms=(x,a,b)=>Math.sqrt(x.subarray(a,b).reduce((s,v)=>s+v*v,0)/(b-a));
function puissance(x,taux,f,debut,fin){
  const a=Math.round(debut*taux),b=Math.round(fin*taux);
  let re=0,im=0;
  for(let i=a;i<b;i++){
    const w=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a-1));
    const p=2*Math.PI*f*i/taux;
    re+=w*x[i]*Math.cos(p);im+=w*x[i]*Math.sin(p);
  }
  return re*re+im*im;
}
function verifier(son,taux,force){
  assert.deepEqual(Object.keys(son).sort(),['droite','gauche']);
  for(const x of [son.gauche,son.droite]){
    assert.ok(x instanceof Float32Array);
    assert.equal(x.length,Math.round(taux*.25));
    let somme=0,crete=0;
    for(const v of x){assert.ok(Number.isFinite(v));somme+=v;crete=Math.max(crete,Math.abs(v));}
    assert.ok(crete<.9,'crête '+crete);
    assert.ok(Math.abs(somme/x.length)<1e-7,'pas de composante continue');
    assert.equal(x[0],0);assert.equal(x[x.length-1],0);
    assert.ok(Math.abs(x[1])+Math.abs(x[x.length-2])<.002,'extrémités sans clic');
    if(force){
      assert.ok(crete>.1*force);
      assert.ok(rms(x,x.length-Math.round(.005*taux),x.length)<.02*force,'fin sèche');
    }else assert.equal(crete,0);
  }
  assert.notEqual(son.gauche.buffer,son.droite.buffer);
}
test('son-modal-close : registre autonome et taille',()=>{
  const {contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['son-modal-close','temoin']);
  assert.ok(Buffer.byteLength(source)<=14000);
  assert.doesNotMatch(source,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|Math\s*\.\s*random/);
  verifier(creer(),48000,.8);
});
test('son-modal-close : durée, amplitudes, silence, DC et bords',()=>{
  const {creer}=charger();
  for(const taux of [8000,16000,22050,44100,48000,96000,192000])
    for(const graine of [0,125,-17,'ferro',0xffffffff])
      for(const force of [0,.2,1])verifier(creer({taux,graine,force}),taux,force);
});
test('son-modal-close : tierce majeure montante et notes superposées',()=>{
  const {creer}=charger(),taux=48000;
  for(const [variante,f] of [440,466.163761518,415.30469758].entries()){
    const {gauche:x,droite:y}=creer({taux,graine:125,variante,force:1});
    const h=f*2**(4/12);
    assert.ok(puissance(x,taux,f,.02,.065)>30*puissance(x,taux,h,.02,.065));
    assert.ok(puissance(x,taux,h,.155,.21)>30*puissance(x,taux,f,.155,.21));
    assert.ok(puissance(x,taux,f,.09,.12)>1);
    assert.ok(puissance(x,taux,h,.09,.12)>1);
    assert.ok(rms(x,960,3120)>rms(y,960,3120));
    assert.ok(rms(y,7440,10080)>rms(x,7440,10080));
  }
});
test('son-modal-close : déterminisme, variantes et isolation',()=>{
  const a=charger().creer,b=charger().creer;
  const options=Object.freeze({graine:'ferro',taux:44100,force:.7,variante:1});
  const s=a(options),h=empreinte(s);
  a({graine:3,variante:2});
  assert.equal(empreinte(a(options)),h);assert.equal(empreinte(b(options)),h);
  assert.notEqual(empreinte(a({...options,graine:'autre'})),h);
  assert.notEqual(empreinte(a({...options,variante:0})),h);
  s.gauche.fill(0);assert.equal(empreinte(a(options)),h);
  assert.deepEqual(options,{graine:'ferro',taux:44100,force:.7,variante:1});
});
test('son-modal-close : paramètres invalides et force linéaire',()=>{
  const {creer}=charger(),h=empreinte(creer());
  for(const o of [null,NaN,{},false,'ferro',{taux:NaN,graine:NaN,force:NaN,variante:NaN},
    {taux:Infinity,graine:Infinity,force:Infinity,variante:Infinity}])assert.equal(empreinte(creer(o)),h);
  verifier(creer({force:-1}),48000,0);
  assert.equal(empreinte(creer({force:10})),empreinte(creer({force:1})));
  const a=creer({force:.5}),b=creer({force:1});
  for(let i=0;i<a.gauche.length;i++)assert.ok(Math.abs(a.gauche[i]*2-b.gauche[i])<1e-6);
});
test('son-modal-close : coût de synthèse inférieur à 60 ms/s',()=>{
  // Compilation native, espace de noms isolé : mesure du DSP sans surcoût VM.
  const espace={};
  vm.compileFunction(source,['globalThis'])(espace);
  const creer=espace.BITUME.poste['son-modal-close'].creer;
  for(const taux of [48000,192000]){
    const o={taux,force:1,graine:125};
    for(let i=0;i<20;i++)creer(o);
    const mesures=[];
    for(let rep=0;rep<5;rep++){
      const debut=performance.now();for(let i=0;i<24;i++)creer(o);
      mesures.push((performance.now()-debut)/6);
    }
    mesures.sort((a,b)=>a-b);
    console.log('DSP '+taux+' Hz : '+mesures[2].toFixed(2)+' ms/s (médiane)');
    assert.ok(mesures[2]<60,'budget de calcul : '+mesures[2]+' ms/s');
  }
});
