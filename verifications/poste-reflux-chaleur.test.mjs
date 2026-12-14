import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/reflux-chaleur.js',import.meta.url),'utf8');
const script = new vm.Script(source,{filename:'src/poste/reflux-chaleur.js'});
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : '+nom); };
  const compte = { allocations:0, trigo:0 };
  const math=Object.create(Math);
  for(const nom of ['sin','cos']) Object.defineProperty(math,nom,{value:v=>{compte.trigo++;return Math[nom](v);}});
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  class Tableau extends Float64Array { constructor(...args){super(...args);compte.allocations++;} }
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Float64Array:Tableau,Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste['reflux-chaleur'],compte};
}
const graines=[0,1,154,-17,0xffffffff,'reflux',''];
function valeur(e,x=-.5,y=.52,z=.04,t=.31,c=1,h=1){
  const b=new Float64Array(3);
  assert.equal(e.echantillonner(x,y,z,t,c,h,b),b);
  return [...b];
}
function empreinte(e){
  const h=createHash('sha256');
  for(let i=0;i<64;i++)h.update(JSON.stringify(valeur(e,-.55,.14+i*.018,-.36+i*.011,i*.037)));
  return h.digest('hex');
}

test('registre autonome, taille et interface type E',()=>{
  const {contexte,poste}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['reflux-chaleur','temoin']);
  assert.equal(typeof poste.creer,'function');assert.equal(typeof poste.intensite,'function');
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  assert.doesNotMatch(code,/\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

test('charge et température : extinction à froid, montée monotone, saturation',()=>{
  const {poste}=charger(),e=poste.creer();
  assert.equal(poste.intensite(1,0),0);assert.equal(poste.intensite(1,.08),0);
  assert.equal(poste.intensite(1,1),1);assert.equal(poste.intensite(0,1),.14);
  assert.equal(poste.intensite(9,99),1);
  for(let i=0;i<20;i++){
    assert.ok(poste.intensite(i/20,1)<=poste.intensite((i+1)/20,1));
    assert.ok(poste.intensite(1,i/20)<=poste.intensite(1,(i+1)/20));
  }
  assert.deepEqual(valeur(e,-.5,.52,.04,.31,1,0),[0,0,0]);
  const fort=valeur(e),faible=valeur(e,-.5,.52,.04,.31,.2,.4);
  assert.ok(fort[2]>0 && faible[2]>0 && faible[2]<fort[2]);
  for(let i=0;i<3;i++)assert.ok(Math.abs(faible[i]-fort[i]*poste.intensite(.2,.4))<1e-12);
});

test('cotes en mètres, extinction hors volume, bornes et valeurs finies',()=>{
  const {poste}=charger();
  for(const niveau of [0,1])for(const graine of graines){
    const e=poste.creer({graine,niveau});let visible=0;
    for(let i=0;i<=16;i++)for(let j=0;j<=16;j++)for(let k=0;k<=16;k++){
      const x=-1.6+i*.11,y=-.1+j*.1,z=-1+k*.125;
      const [dz,dy,p]=valeur(e,x,y,z,(i+j+k)*.13);
      assert.ok([dz,dy,p].every(Number.isFinite));
      assert.ok(Math.abs(dz)<=.029 && Math.abs(dy)<=.010 && p>=0 && p<=1);
      if(x>=0||x<=-1.5||y<=0||y>=1.4||Math.abs(z)>=.95)assert.deepEqual([dz,dy,p],[0,0,0]);
      if(p>.1)visible++;
    }
    assert.ok(visible>100,'volume thermique non vide');
    for(const a of [[0,.5,0],[-1.5,.5,0],[-.5,0,0],[-.5,1.4,0],[-.5,.5,.95]])assert.deepEqual(valeur(e,...a),[0,0,0]);
  }
});

test('NaN, infinis, valeurs extrêmes et paramètres invalides',()=>{
  const {poste}=charger(),e=poste.creer({graine:NaN});
  for(const v of [NaN,Infinity,-Infinity,undefined,null,'x']){
    for(const i of [0,1,2,3,5]){
      const args=[-.5,.52,.04,.31,1,1];args[i]=v;
      const b=new Float64Array(3);b.fill(9);e.echantillonner(...args,b);
      assert.deepEqual([...b],[0,0,0]);
    }
    assert.equal(poste.intensite(v,1),.14);
  }
  for(const t of [Number.MAX_VALUE,-Number.MAX_VALUE,0,1024,-1024])assert.ok(valeur(e,-.5,.5,0,t).every(Number.isFinite));
  const b=new Float32Array([7,7,7,7]);
  for(const i of [-1,2,NaN,Infinity,.5]){e.echantillonner(-.5,.5,0,0,1,1,b,i);assert.deepEqual([...b],[7,7,7,7]);}
  assert.equal(e.echantillonner(-.5,.5,0,0,1,1),undefined);
});

test('déterminisme, indépendance entre instances et saisons sans effet',()=>{
  const a=charger().poste,b=charger().poste;
  for(const niveau of [0,1]){
    const signatures=new Set();
    for(const graine of graines){
      const o=Object.freeze({graine,niveau});const e=a.creer(o),h=empreinte(e);
      a.creer({graine:99,niveau:1-niveau});valeur(e,-.2,.3,.2,6);
      assert.equal(empreinte(e),h);assert.equal(empreinte(b.creer(o)),h);
      for(const saison of ['printemps','ete','automne','hiver'])assert.equal(empreinte(a.creer({...o,saison})),h);
      signatures.add(h);
    }
    assert.equal(signatures.size,graines.length);
  }
  assert.equal(empreinte(a.creer()),empreinte(a.creer({graine:154})));
});

test('animation continue, mouvement et raccord temporel sans saut',()=>{
  const e=charger().poste.creer({graine:154});
  const a=valeur(e),b=valeur(e,-.5,.52,.04,.35);
  assert.ok(a.some((v,i)=>Math.abs(v-b[i])>1e-5));
  for(const t of [0,.31,15.2,-.7]){
    const v=valeur(e,-.5,.52,.04,t),w=valeur(e,-.5,.52,.04,t+1024);
    assert.ok(v.every((x,i)=>Math.abs(x-w[i])<1e-10));
  }
  const v=valeur(e,-.5,.52,.04,1024-1e-7),w=valeur(e,-.5,.52,.04,1024+1e-7);
  assert.ok(v.every((x,i)=>Math.abs(x-w[i])<1e-5));
});

test('coût borné, deux LOD, réemploi du tampon et absence de nouvelles allocations de tableau',()=>{
  const {poste,compte}=charger(),b=new Float32Array(8);
  for(const niveau of [0,1]){
    const e=poste.creer({niveau}),avant=compte.allocations;compte.trigo=0;
    const n=10000;
    for(let i=0;i<n;i++){
      b[0]=42;b[4]=13;
      assert.equal(e.echantillonner(-.5,.5,.04,i*.016,1,1,b,1),b);
      assert.equal(b[0],42);assert.equal(b[4],13);
    }
    assert.equal(compte.allocations,avant);
    assert.ok(compte.trigo>0&&compte.trigo<=(niveau===0?36:18)*n);
    compte.trigo=0;e.echantillonner(-.5,.5,.04,0,1,0,b,1);assert.equal(compte.trigo,0);
    assert.deepEqual([...b.slice(1,4)],[0,0,0]);
  }
});
