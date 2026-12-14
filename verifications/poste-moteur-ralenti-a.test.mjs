import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const nom='moteur-ralenti-a';
const url=new URL('../src/poste/'+nom+'.js',import.meta.url);
const source=readFileSync(url,'utf8');
const script=new vm.Script(source,{filename:'src/poste/'+nom+'.js'});
function charger(){
  const interdit=n=>()=>{throw new Error('Dépendance interdite : '+n);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Float32Array,
    Date:interdit('Date'),performance:{now:interdit('performance.now')},fetch:interdit('fetch'),
    Image:interdit('Image'),XMLHttpRequest:interdit('XMLHttpRequest'),require:interdit('require')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,creer:contexte.BITUME.poste[nom].creer};
}
function empreinte(s){return createHash('sha256').update(Buffer.from(s.gauche.buffer)).update(Buffer.from(s.droite.buffer)).digest('hex');}
function verifier(s,taux,force=1){
  const {gauche,droite}=s;
  assert.ok(gauche instanceof Float32Array&&droite instanceof Float32Array);
  assert.notEqual(gauche.buffer,droite.buffer);
  assert.equal(gauche.length,4*taux);assert.equal(droite.length,4*taux);
  let energie=0,difference=0,pic=0;
  for(const a of [gauche,droite]){
    let somme=0,derivee=0,maxDerivee=0;
    for(let i=0;i<a.length;i++){
      const x=a[i];assert.ok(Number.isFinite(x));pic=Math.max(pic,Math.abs(x));
      somme+=x;energie+=x*x;
      if(i){const d=a[i]-a[i-1];derivee+=d*d;maxDerivee=Math.max(maxDerivee,Math.abs(d));}
    }
    assert.ok(Math.abs(somme/a.length)<1e-7,'pas de composante continue');
    const joint=a[0]-a[a.length-1],rmsDerivee=Math.sqrt(derivee/(a.length-1));
    assert.ok(Math.abs(joint)<=maxDerivee+1e-7&&Math.abs(joint)<=6*rmsDerivee+1e-7,'jointure comparable aux variations naturelles');
  }
  for(let i=0;i<gauche.length;i++)difference+=(gauche[i]-droite[i])**2;
  assert.ok(pic<.9&&Math.abs(pic-.78*force)<1e-6,'crête et force');
  if(force){assert.ok(energie/(2*gauche.length)>.005*force*force);assert.ok(difference/energie>.001&&difference/energie<.2,'stéréo cohérente');}
  else assert.equal(energie,0);
}

test('enveloppe autonome, registre préservé, source sous 14 Ko',()=>{
  const {contexte,creer}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(),['poste','temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  assert.equal(typeof creer,'function');assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|Image|require|import|export)\b|\bMath\s*\.\s*random\b/);
});
test('quatre secondes, amplitudes, stéréo, moyenne et raccord sur plusieurs taux',()=>{
  const {creer}=charger();
  for(const taux of [8000,44100,48000,96000])for(const graine of [0,46,-17,'piste'])verifier(creer({taux,graine}),taux);
});
test('déterminisme, graines, variante, options gelées et buffers indépendants',()=>{
  const a=charger(),b=charger(),o=Object.freeze({taux:8000,graine:'v6',force:.65,variante:3});
  const s=a.creer(o),h=empreinte(s);verifier(s,8000,.65);
  for(const graine of [0,1,46,-17,'piste'])assert.notEqual(empreinte(a.creer({...o,graine})),h);
  assert.notEqual(empreinte(a.creer({...o,variante:4})),h);
  assert.equal(empreinte(b.creer(o)),h);const autre=a.creer(o);assert.equal(empreinte(autre),h);
  s.gauche[0]=123;s.droite[0]=123;assert.equal(empreinte(autre),h);assert.equal(empreinte(a.creer(o)),h);
});
test('options invalides, NaN, force bornée et silence',()=>{
  const {creer}=charger();const o={taux:8000};const ref=empreinte(creer(o));
  for(const graine of [undefined,null,NaN,Infinity,{},[]])assert.equal(empreinte(creer({...o,graine})),ref);
  verifier(creer({...o,force:NaN}),8000);verifier(creer({...o,force:0}),8000,0);
  verifier(creer({...o,force:-1}),8000,0);verifier(creer({...o,force:2}),8000);
  verifier(creer({taux:NaN}),48000);verifier(creer(null),48000);
});
test('vitesse de combustion V6 et irrégularité : dominante grave, pas une sinusoïde',()=>{
  const taux=8000,{gauche,droite}=charger().creer({taux,graine:46});
  const mono=Float64Array.from(gauche,(v,i)=>(v+droite[i])*.5),n=mono.length;
  function puissance(f){const a=2*Math.PI*f/taux,k=2*Math.cos(a);let q=0,r=0;
    for(let i=0;i<n;i++){const u=mono[i]+k*q-r;r=q;q=u;}return q*q+r*r-k*q*r;}
  let grave=0,autre=0,pic=0,frequence=0;
  for(let f=30;f<=800;f++){
    const p=puissance(f);if(f>=50&&f<=85){grave+=p;if(p>pic){pic=p;frequence=f;}}else autre+=p;
  }
  assert.ok(frequence>=58&&frequence<=74,'combustions du V6 à environ 66 Hz');
  assert.ok(grave>autre*.6&&grave<autre*9,'grave dominante et harmoniques présentes');
  let min=Infinity,max=0;
  for(let i=0;i<n;i+=taux/4){let e=0;for(let j=i;j<i+taux/4;j++)e+=mono[j]**2;min=Math.min(min,e);max=Math.max(max,e);}
  assert.ok(max>1.3*min,'ralenti fluctuant');
});
test('budget de calcul natif : moins de 60 ms par seconde à 48 kHz',async()=>{
  // La VM instrumentée n'est pas le contexte d'exécution du jeu.
  await import(url.href);const creer=globalThis.BITUME.poste[nom].creer;
  creer({taux:48000,graine:0});let meilleur=Infinity;
  for(let i=0;i<3;i++){const t=performance.now();creer({taux:48000,graine:i+1});meilleur=Math.min(meilleur,(performance.now()-t)/4);}
  assert.ok(meilleur<60,meilleur.toFixed(2)+' ms/s');
});
