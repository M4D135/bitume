import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/moteur-charge-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/moteur-charge-c.js'});
function charger(){
  const temoin=Object.freeze({intact:true});
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Date:interdit,
    fetch:interdit,Image:interdit,document:undefined,require:interdit,
    performance:{now:interdit},crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  vm.runInContext('Math.random=()=>{throw new Error("Math.random interdit")}',contexte);
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['moteur-charge-c','temoin']);
  return contexte.BITUME.poste['moteur-charge-c'].creer;
}
function empreinte({gauche,droite}){
  return createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
}
function verifier(s,taux){
  let energie=0,difference=0;
  for(const a of [s.gauche,s.droite]){
    assert.equal(Object.prototype.toString.call(a),'[object Float32Array]');
    assert.equal(a.length,taux*3);
    let somme=0,p=0,cr=0;
    for(let i=0;i<a.length;i++){
      const x=a[i];assert.ok(Number.isFinite(x));assert.ok(Math.abs(x)<.9);
      somme+=x;p+=x*x;cr+=Math.abs(x-a[(i+1)%a.length]);
    }
    assert.ok(Math.abs(somme/a.length)<1e-7,'pas de composante continue');
    assert.ok(Math.abs(a[0]-a.at(-1))<.035,'raccord sans saut');
    assert.ok(Math.abs(a[0]-a.at(-1))<cr/a.length+.002,'raccord inférieur à une variation typique');
    const rms=Math.sqrt(p/a.length);assert.ok(rms>.035&&rms<.4);energie+=rms;
  }
  for(let i=0;i<s.gauche.length;i++)difference+=(s.gauche[i]-s.droite[i])**2;
  assert.ok(difference/s.gauche.length>1e-6,'véritable stéréo');
  return energie;
}
// Projection complexe d'une seconde avec fenêtre de Hann : vérifie que le
// régime et ses harmoniques ne sont pas remplacés par du bruit seul.
function bande(a,taux,hz){
  let re=0,im=0;
  for(let i=0;i<taux;i++){
    const p=2*Math.PI*i/taux,v=a[i]*(.5-.5*Math.cos(p));
    re+=v*Math.cos(p*hz);im+=v*Math.sin(p*hz);
  }
  return Math.hypot(re,im)*4/taux;
}
test('module autonome, taille et garde-fous',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);
  const creer=charger();verifier(creer(),48000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|require|Image|XMLHttpRequest)\b|Math\s*\.\s*random/);
});
test('3 secondes, crête, DC, raccord et stéréo à différents taux et graines',()=>{
  const creer=charger();
  for(const taux of [8000,44100,48000,96000,192000])
    for(const graine of [0,534,'turbo'])verifier(creer({taux,graine}),taux);
});
test('déterminisme inter-VM, options immuables, variantes et force',()=>{
  const a=charger(),b=charger(),o=Object.freeze({taux:16000,graine:'v6',force:1,variante:2});
  const s=a(o),h=empreinte(s);a({graine:2,taux:8000});
  assert.equal(empreinte(a(o)),h);assert.equal(empreinte(b(o)),h);
  assert.notEqual(empreinte(a({...o,graine:'autre'})),h);
  assert.notEqual(empreinte(a({...o,variante:3})),h);
  assert.ok(verifier(a({...o,force:.1}),16000)<verifier(s,16000));
  s.gauche[0]=42;assert.equal(empreinte(a(o)),h);
  assert.equal(empreinte(a({taux:NaN,graine:Infinity,force:NaN})),empreinte(a()));
});
test('V6 : combustion à 500 Hz et harmoniques audibles',()=>{
  const taux=48000,{gauche}=charger()({taux,graine:534});
  const fond=bande(gauche,taux,500);
  assert.ok(fond>.10);assert.ok(fond>8*bande(gauche,taux,457));
  for(const hz of [1000,1500,2000])assert.ok(bande(gauche,taux,hz)>.009,'harmonique '+hz);
});
test('budget CPU : moins de 60 ms par seconde à 48 kHz, après amorçage',()=>{
  // Mesure hors du contexte instrumenté, comme un chargement normal du jeu.
  const contexte=vm.createContext({});script.runInContext(contexte);
  const creer=contexte.BITUME.poste['moteur-charge-c'].creer;
  creer({taux:48000});const mesures=[];
  for(let i=0;i<3;i++){const debut=performance.now();creer({taux:48000,graine:i});mesures.push((performance.now()-debut)/3);}
  mesures.sort((a,b)=>a-b);assert.ok(mesures[1]<60,'médiane '+mesures[1]+' ms/s');
});
