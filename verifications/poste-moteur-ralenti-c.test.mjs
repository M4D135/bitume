import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/moteur-ralenti-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/moteur-ralenti-c.js'});
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit,
    performance:{now:interdit},fetch:interdit,require:interdit,Image:interdit,
    XMLHttpRequest:interdit,WebSocket:interdit,crypto:{getRandomValues:interdit}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['moteur-ralenti-c','temoin']);
  return contexte.BITUME.poste['moteur-ralenti-c'].creer;
}
function empreinte(a){
  return createHash('sha256').update(Buffer.from(a.gauche.buffer)).update(Buffer.from(a.droite.buffer)).digest('hex');
}
function verifier(a,taux,silence=false){
  let energie=0,stereo=0,peak=0;
  for(const canal of [a.gauche,a.droite]){
    assert.equal(Object.prototype.toString.call(canal),'[object Float32Array]');
    assert.equal(canal.length,taux*4);
    let somme=0,e=0,d=0;
    for(let i=0;i<canal.length;i++){
      const x=canal[i];assert.ok(Number.isFinite(x));
      peak=Math.max(peak,Math.abs(x));somme+=x;e+=x*x;
      if(i)d+=(x-canal[i-1])**2;
    }
    assert.ok(Math.abs(somme/canal.length)<1e-7,'pas de composante continue');
    const raccord=Math.abs(canal[0]-canal[canal.length-1]);
    assert.ok(raccord<=2*Math.sqrt(d/(canal.length-1))+1e-8,'raccord inférieur à deux écarts RMS');
    energie+=e;
  }
  assert.ok(peak<.9);
  for(let i=0;i<a.gauche.length;i++)stereo+=(a.gauche[i]-a.droite[i])**2;
  assert.notEqual(a.gauche.buffer,a.droite.buffer);
  if(silence){assert.equal(energie,0);assert.equal(peak,0);}
  else {assert.ok(energie/a.gauche.length>.001,'signal audible');assert.ok(stereo/energie>.005,'bancs distincts');}
  return peak;
}
test('ralenti : format, durée, amplitude, boucle et silence',()=>{
  const creer=charger();
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  for(const taux of [8000,22050,44100,48000,96000]){
    for(const graine of [0,533,'automne'])verifier(creer({taux,graine,force:1}),taux);
  }
  verifier(creer({taux:8000,force:0}),8000,true);
});
test('ralenti : déterminisme, variantes et aucune mémoire partagée',()=>{
  const creer=charger(),autre=charger();
  const o=Object.freeze({taux:16000,graine:'v6',force:.8,variante:2});
  const a=creer(o),b=creer(o),h=empreinte(a);
  creer({taux:8000,graine:17});
  assert.equal(empreinte(creer(o)),h);assert.equal(empreinte(autre(o)),h);
  assert.notEqual(empreinte(creer({...o,graine:0})),h);
  assert.notEqual(empreinte(creer({...o,variante:3})),h);
  a.gauche.fill(0);assert.equal(empreinte(b),h);
});
test('ralenti : paramètres hors domaine et force progressive',()=>{
  const creer=charger();
  const h=empreinte(creer());
  assert.equal(empreinte(creer(null)),h);
  assert.equal(empreinte(creer({taux:NaN,graine:Infinity,force:NaN,variante:null})),h);
  const base={taux:8000,graine:23};
  assert.ok(verifier(creer({...base,force:.25}),8000)<verifier(creer({...base,force:1}),8000));
  verifier(creer({taux:8000,graine:0,force:-1}),8000,true);
});
test('ralenti : dominante grave, pulsations et variations de régime',()=>{
  const taux=16000,a=charger()({taux,graine:533,force:1}).gauche;
  let bas=0,e=0,eb=0;
  const k=1-Math.exp(-2*Math.PI*300/taux),blocs=[];
  for(let i=0;i<a.length;i++){
    bas+=k*(a[i]-bas);e+=a[i]*a[i];eb+=bas*bas;
  }
  assert.ok(eb/e>.6,'grave dominant');
  for(let i=0;i<a.length;i+=taux/4){let s=0;for(let j=i;j<i+taux/4;j++)s+=a[j]*a[j];blocs.push(s);}
  assert.ok(Math.max(...blocs)/Math.min(...blocs)>1.15,'ralenti irrégulier');
});
test('ralenti : budget de calcul natif inférieur à 60 ms/s',()=>{
  // Même source, contexte natif pour ne pas mesurer les proxys de la VM.
  const B={};new Function('globalThis',source)(B);
  const creer=B.BITUME.poste['moteur-ralenti-c'].creer;
  creer({taux:48000});
  for(const taux of [48000,96000,192000]){
    const mesures=[];
    for(let i=0;i<3;i++){const t=performance.now();creer({taux,graine:i,force:1});mesures.push((performance.now()-t)/4);}
    mesures.sort((a,b)=>a-b);
    assert.ok(mesures[1]<60,`${taux} Hz : ${mesures[1].toFixed(1)} ms/s`);
  }
});
