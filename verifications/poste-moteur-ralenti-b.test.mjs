import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/moteur-ralenti-b.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/moteur-ralenti-b.js'});
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),Float32Array,
    BITUME:{poste:{temoin},temoin},Date:interdit('Date'),fetch:interdit('fetch'),
    Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})
  },{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['moteur-ralenti-b','temoin']);
  return contexte.BITUME.poste['moteur-ralenti-b'].creer;
}
const empreinte=({gauche,droite})=>createHash('sha256').update(Buffer.from(gauche.buffer)).update(Buffer.from(droite.buffer)).digest('hex');
function verifier(son,taux,force=1){
  assert.deepEqual(Object.keys(son).sort(),['droite','gauche']);
  let energie=0,produit=0,energieD=0,pic=0;
  for(const a of [son.gauche,son.droite]){
    assert.ok(a instanceof Float32Array);
    assert.equal(a.length,4*taux);
    let somme=0,carres=0,pas2=0;
    for(let i=0;i<a.length;i++){
      const x=a[i];assert.ok(Number.isFinite(x));
      pic=Math.max(pic,Math.abs(x));somme+=x;carres+=x*x;
      if(i)pas2+=(x-a[i-1])**2;
    }
    assert.ok(Math.abs(somme/a.length)<1e-7,'pas de composante continue');
    assert.ok(Math.abs(a[0]-a[a.length-1])<=6*Math.sqrt(pas2/(a.length-1))+1e-7,'raccord comparable aux pas internes');
    if(force>0)assert.ok(Math.sqrt(carres/a.length)>.05*force,'signal audible');
    energie+=carres;
  }
  assert.ok(pic<.9&&Math.abs(pic-.82*force)<1e-6,'crête et force');
  let energieG=0;
  for(let i=0;i<son.gauche.length;i++){
    const g=son.gauche[i],d=son.droite[i];produit+=g*d;energieG+=g*g;energieD+=d*d;
  }
  if(force>0)assert.ok(produit/Math.sqrt(energieG*energieD)>.25&&produit/Math.sqrt(energieG*energieD)<.999,'stéréo corrélée non identique');
  else assert.equal(energie,0);
}
test('module autonome, taille et registre',()=>{
  assert.equal(typeof charger(),'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
});
test('4 secondes, amplitude, DC, raccord et stéréo pour plusieurs taux et graines',()=>{
  const creer=charger();
  for(const taux of [8000,22050,44100,48000,96000,192000]){
    for(const graine of [0,440,'v6'])verifier(creer({taux,graine,variante:2}),taux);
  }
});
test('force linéaire et silence, options invalides sans NaN',()=>{
  const creer=charger();
  for(const force of [0,.15,.5,1])verifier(creer({taux:8000,force}),8000,force);
  verifier(creer({taux:NaN,graine:Infinity,force:NaN,variante:null}),48000);
  assert.equal(empreinte(creer({taux:8000,force:-1})),empreinte(creer({taux:8000,force:0})));
});
test('déterminisme, diversité des graines et variantes, tableaux indépendants',()=>{
  const a=charger(),b=charger(),options=Object.freeze({taux:8000,graine:'v6',variante:3});
  const s=a(options),h=empreinte(s);
  a({taux:8000,graine:77});
  assert.equal(empreinte(a(options)),h);assert.equal(empreinte(b(options)),h);
  s.gauche.fill(0);assert.equal(empreinte(a(options)),h);
  const hashes=new Set();for(const graine of [0,1,-17,'v6'])for(const variante of [0,1])hashes.add(empreinte(a({taux:8000,graine,variante})));
  assert.equal(hashes.size,8);
});
test('ralenti grave, ni silence local ni bourdonnement parfaitement régulier',()=>{
  const {gauche:a}=charger()({taux:8000,graine:440});
  let e=0,d=0,min=Infinity,max=0;
  for(let j=0;j<a.length;j+=800){let s=0;for(let i=j;i<j+800;i++){s+=a[i]*a[i];if(i)d+=(a[i]-a[i-1])**2;}
    e+=s;min=Math.min(min,s);max=Math.max(max,s);}
  assert.ok(d/e<.16,'énergie principalement grave');
  assert.ok(min>0&&max/min>1.3&&max/min<12,'enveloppe irrégulière mais ralenti continu');
  let diff=0;for(let i=0;i<a.length-160;i++)diff+=(a[i]-a[i+160])**2;
  assert.ok(diff/e>.03,'les cycles successifs diffèrent');
});
test('coût inférieur à 60 ms par seconde de son, taux usuels',()=>{
  const creer=charger();
  creer({taux:48000});
  for(const taux of [44100,48000,96000]){
    const mesures=[];for(let i=0;i<3;i++){const t=performance.now();creer({taux,graine:i});mesures.push((performance.now()-t)/4);}
    mesures.sort((a,b)=>a-b);assert.ok(mesures[1]<60,taux+" Hz : "+mesures[1].toFixed(1)+" ms/s");
  }
});
