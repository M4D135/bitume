import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/passage-rapport-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/passage-rapport-c.js'});
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),Float32Array,
    BITUME:{poste:{temoin},temoin},Date:interdit,performance:{now:interdit},
    fetch:interdit,require:interdit,Image:interdit,XMLHttpRequest:interdit,
    WebSocket:interdit,crypto:{getRandomValues:interdit}}, {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['passage-rapport-c','temoin']);
  return contexte.BITUME.poste['passage-rapport-c'].creer;
}
const empreinte=({gauche,droite})=>createHash('sha256')
  .update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function rms(x,taux,a,b){
  let s=0,i=Math.round(a*taux),fin=Math.round(b*taux);
  for(;i<fin;i++)s+=x[i]*x[i];
  return Math.sqrt(s/(fin-Math.round(a*taux)));
}
function fondamentale(x,taux,a,b){
  let meilleur=0,freq=0;
  const debut=Math.round(a*taux),fin=Math.round(b*taux);
  for(let f=300;f<=510;f+=2){
    const k=2*Math.cos(2*Math.PI*f/taux);let s1=0,s2=0;
    for(let i=debut;i<fin;i++){const s=x[i]+k*s1-s2;s2=s1;s1=s;}
    const energie=s1*s1+s2*s2-k*s1*s2;
    if(energie>meilleur){meilleur=energie;freq=f;}
  }
  return freq;
}

test('module autonome, taille et interface du registre',()=>{
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"])/);
  assert.equal(typeof charger(),'function');
});
test('0,6 s stéréo, échantillons finis, crête et moyenne, extrémités silencieuses',()=>{
  const creer=charger();let creteGlobale=0;
  for(const taux of [8000,22050,44100,48000,96000,192000])for(const graine of [0,535,-17,'boite']){
    const {gauche,droite}=creer({taux,graine,variante:1});
    assert.notEqual(gauche.buffer,droite.buffer);
    let ecart=0;
    for(const x of [gauche,droite]){
      assert.ok(x instanceof Float32Array);assert.equal(x.length,Math.round(.6*taux));
      let sum=0,p=0;
      for(const v of x){assert.ok(Number.isFinite(v));sum+=v;p=Math.max(p,Math.abs(v));}
      assert.ok(p<.9&&p>.1);creteGlobale=Math.max(creteGlobale,p);
      assert.ok(Math.abs(sum/x.length)<1e-7);
      assert.ok(Math.abs(x[0])+Math.abs(x[x.length-1])<1e-6);
    }
    for(let i=0;i<gauche.length;i++)ecart+=Math.abs(gauche[i]-droite[i]);
    assert.ok(ecart/gauche.length>.003);
  }
  assert.ok(creteGlobale<=.860001);
});
test('coupure de couple, impacts et reprise au régime inférieur',()=>{
  const taux=24000,creer=charger();
  for(const graine of [0,535,7,9,'course']){
    const {gauche:x}=creer({taux,graine,variante:1});
    const avant=rms(x,taux,.035,.080),coupe=rms(x,taux,.121,.131),apres=rms(x,taux,.32,.49);
    assert.ok(coupe<avant*.5,'coupure '+graine+': '+coupe/avant);
    assert.ok(apres>avant*.8);
    let p=0;for(let i=Math.round(.132*taux);i<Math.round(.225*taux);i++)p=Math.max(p,Math.abs(x[i]));
    assert.ok(p>avant*1.6);
    const f0=fondamentale(x,taux,.025,.085),f1=fondamentale(x,taux,.32,.44);
    assert.ok(f0>=430&&f0<=490&&f1<f0*.93&&f1>f0*.70,f0+' -> '+f1);
  }
});
test('déterminisme, variantes, force et options invalides',()=>{
  const a=charger(),b=charger(),o=Object.freeze({taux:48000,graine:'v6',force:1,variante:2});
  const x=a(o),h=empreinte(x);
  assert.notEqual(empreinte(a({...o,graine:'v7'})),h);
  assert.notEqual(empreinte(a({...o,variante:3})),h);
  assert.equal(empreinte(a(o)),h);assert.equal(empreinte(b(o)),h);
  const y=a({...o,force:.5});
  for(const k of ['gauche','droite'])for(let i=0;i<x[k].length;i++)assert.equal(y[k][i],Math.fround(x[k][i]*.5));
  assert.ok(a({...o,force:-1}).gauche.every(v=>v===0));
  x.gauche[10]=123;assert.equal(empreinte(a(o)),h);
  assert.equal(empreinte(a({taux:NaN,graine:Infinity,force:NaN,variante:null})),empreinte(a()));
  assert.equal(empreinte(a(null)),empreinte(a({})));
});
test('budget de calcul : moins de 60 ms par seconde audio à 48 kHz',t=>{
  const creer=charger(),o={taux:48000,graine:535,variante:1};
  for(let i=0;i<5;i++)creer(o);
  let meilleur=Infinity;
  for(let j=0;j<3;j++){
    const t0=performance.now();for(let i=0;i<10;i++)creer(o);
    meilleur=Math.min(meilleur,(performance.now()-t0)/6);
  }
  t.diagnostic(meilleur.toFixed(2)+' ms/s à 48 kHz');
  assert.ok(meilleur<60);
});
