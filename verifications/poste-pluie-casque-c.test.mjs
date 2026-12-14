import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/pluie-casque-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/pluie-casque-c.js'});
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Float32Array,
    Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),
    require:interdit('require'),Image:interdit('Image'),setTimeout:interdit('setTimeout')},
  {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['pluie-casque-c','temoin']);
  return contexte.BITUME.poste['pluie-casque-c'].creer;
}
function empreinte({gauche,droite}){
  return createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
}
function stats(a,taux){
  assert.ok(a instanceof Float32Array);assert.equal(a.length,taux*6);
  let pic=0,dc=0,energie=0,diff=0;
  for(let i=0;i<a.length;i++){
    const v=a[i];assert.ok(Number.isFinite(v));pic=Math.max(pic,Math.abs(v));dc+=v;energie+=v*v;
    if(i)diff+=(v-a[i-1])**2;
  }
  assert.ok(pic<.9,'crête');assert.ok(Math.abs(dc/a.length)<1e-7,'pas de composante continue');
  assert.ok(Math.abs(a[0]-a[a.length-1])<1e-6,'raccord sans saut');
  return {pic,rms:Math.sqrt(energie/a.length),aigu:diff/Math.max(energie,1e-20)};
}

test('pluie casque : registre autonome et limite de taille',()=>{
  assert.equal(typeof charger(),'function');assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\bMath\s*\.\s*random|\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
});
test('pluie casque : 6 s stéréo, amplitude, DC et raccord, fréquences et graines variées',()=>{
  const creer=charger();
  for(const [taux,graine,force] of [[8000,0,.2],[22050,1,1],[44100,-17,.72],[48000,'averse',.7],[96000,0xffffffff,1],[192000,537,1]]){
    const {gauche,droite}=creer({taux,graine,force});
    const g=stats(gauche,taux),d=stats(droite,taux);
    assert.ok(g.rms>.003&&d.rms>.003,'fond présent');assert.ok(g.pic>g.rms*3,'impacts distincts');
    assert.notEqual(gauche.buffer,droite.buffer);let croise=0;
    for(let i=0;i<gauche.length;i++)croise+=gauche[i]*droite[i];
    const corr=croise/(g.rms*d.rms*gauche.length);assert.ok(corr>.15&&corr<.98,'champ stéréo non dupliqué');
  }
});
test('pluie casque : déterminisme, variantes, options gelées et indépendance',()=>{
  const a=charger(),b=charger(),o=Object.freeze({taux:22050,graine:537,force:.7,variante:'visiere'});
  const premier=a(o),h=empreinte(premier);
  assert.notEqual(empreinte(a({...o,graine:538})),h);
  assert.notEqual(empreinte(a({...o,variante:'coque'})),h);
  assert.equal(empreinte(a(o)),h);assert.equal(empreinte(b(o)),h);
  premier.gauche[0]=42;assert.equal(empreinte(a(o)),h);
});
test('pluie casque : force et distinction spectrale visière/coque',()=>{
  const creer=charger(),o={taux:24000,graine:123};
  const faible=stats(creer({...o,force:.1}).gauche,o.taux),fort=stats(creer({...o,force:1}).gauche,o.taux);
  assert.ok(fort.rms>faible.rms*1.35);
  const v=stats(creer({...o,force:1,variante:'visiere'}).gauche,o.taux);
  const c=stats(creer({...o,force:1,variante:'coque'}).gauche,o.taux);
  assert.ok(v.aigu>c.aigu,'visière plus brillante');
  const silence=creer({...o,force:0});assert.equal(stats(silence.gauche,o.taux).pic,0);assert.equal(stats(silence.droite,o.taux).pic,0);
});
test('pluie casque : défauts et entrées non finies',()=>{
  const creer=charger(),defaut=empreinte(creer());
  assert.equal(empreinte(creer(null)),defaut);
  assert.equal(empreinte(creer({taux:NaN,graine:Infinity,force:NaN})),defaut);
  assert.equal(empreinte(creer({force:-1,taux:8000})),empreinte(creer({force:0,taux:8000})));
});
test('pluie casque : budget CPU au taux courant, médiane de trois mesures',()=>{
  const creer=charger(),o={taux:48000,graine:537,force:1};creer(o);
  const ms=[];for(let i=0;i<3;i++){const debut=performance.now();creer(o);ms.push(performance.now()-debut);}
  ms.sort((a,b)=>a-b);assert.ok(ms[1]/6<60,`${ms[1]/6} ms/s`);
});
