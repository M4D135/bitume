import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gouttes-vernis-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gouttes-vernis-c.js'});
const nom='gouttes-vernis-c';
const K=Math.PI*.60*(3+.60*.60)/6;
const empreinte=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger(){
  const interdit=nom=>()=>{throw Error('Interdit : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout')},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),[nom,'temoin']);
  return {api:contexte.BITUME.poste[nom],contexte};
}
function verifier(e){
  for(const a of Object.values(e)){
    if(ArrayBuffer.isView(a))for(const v of a)assert.ok(Number.isFinite(v));
    else if(typeof a==='number')assert.ok(Number.isFinite(a));
  }
  for(let i=0;i<e.n;i++){
    assert.ok(e.actif[i]===0||e.actif[i]===1);
    if(!e.actif[i]){
      for(const k of ['rayon','hauteur','longueur','largeur','volume','trainee','hauteurTrainee','largeurTrainee'])assert.equal(e[k][i],0,k);
      continue;
    }
    const r=e.rayon[i],h=e.hauteur[i],a=e.longueur[i]/2,b=e.largeur[i]/2;
    assert.ok(Math.abs(e.x[i])<=.600001&&Math.abs(e.z[i])<=.300001);
    assert.ok(r>0&&r<=.005501&&h>0&&h<=.003301);
    assert.ok(Math.abs(h/r-.6)<1e-6&&a>=b&&a/b<=2.35**2+1e-5);
    assert.ok(Math.abs(a*b/(r*r)-1)<1e-6,'empreinte à aire constante');
    assert.ok(Math.abs(K*r**3/e.volume[i]-1)<1e-6,'volume de la calotte');
    assert.ok(e.trainee[i]>=0&&e.trainee[i]<=.040001);
    assert.ok(e.hauteurTrainee[i]>=0&&e.hauteurTrainee[i]<=.000381);
    assert.ok(e.largeurTrainee[i]>=0&&e.largeurTrainee[i]<=e.largeur[i]);
  }
}

test('enveloppe autonome, budget et entrées bornées',()=>{
  const {api}=charger();
  assert.deepEqual(Object.keys(api).sort(),['avancer','creer']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require|WebSocket|XMLHttpRequest)\b|\bMath\s*\.\s*random/);
  for(const [n,attendu] of [[undefined,320],[NaN,320],[-1,0],[12.9,12],[99999,8192]]){
    const e=api.creer(n,NaN);assert.equal(e.n,attendu);verifier(e);
  }
});
test('déterminisme, indépendance entre états et fractionnement temporel',()=>{
  const a=charger().api,b=charger().api;
  for(const graine of [0,46,-17,0xffffffff,'pluie','']){
    const e=a.creer(160,graine),f=b.creer(160,graine);
    assert.equal(empreinte(e),empreinte(f));
    const g=a.creer(160,graine);assert.notEqual(e.x,g.x);
    for(let i=0;i<60;i++){
      a.avancer(e,1/60,22,[.2,-.12]);
      b.avancer(f,1/120,22,[.2,-.12]);b.avancer(f,1/120,22,[.2,-.12]);
    }
    assert.equal(empreinte(e),empreinte(f));
    assert.notEqual(empreinte(e),empreinte(g));
    verifier(e);
  }
  assert.notEqual(empreinte(a.creer(160,1)),empreinte(a.creer(160,2)));
});
test('croissance sans glissement sous le seuil, pas de temps invalide neutre',()=>{
  const {api}=charger();const e=api.creer(1,12),x=e.x[0],z=e.z[0],vol=e.volume[0];
  const initial=empreinte(e);
  for(const dt of [0,-1,NaN,Infinity])assert.equal(api.avancer(e,dt,NaN,Infinity),e);
  assert.equal(empreinte(e),initial);
  for(let i=0;i<120;i++)api.avancer(e,1/120,0,0);
  assert.ok(e.volume[0]>vol);assert.equal(e.x[0],x);assert.equal(e.z[0],z);verifier(e);
});
test('fusion elliptique : masse, centre pondéré, extinction et recyclage',()=>{
  const {api}=charger();const e=api.creer(2,7);
  e.x[0]=-.0004;e.x[1]=.0004;e.z.fill(0);e.apport.fill(0);
  e.volume[0]=K*.001**3;e.volume[1]=K*.0015**3;
  const total=e.volume[0]+e.volume[1];const x=(e.x[0]*e.volume[0]+e.x[1]*e.volume[1])/total;
  api.avancer(e,1/120,0,0);
  assert.equal(e.fusions,1);assert.equal(e.actif[0],1);assert.equal(e.actif[1],0);
  assert.ok(Math.abs(e.volume[0]/total-1)<1e-6);assert.ok(Math.abs(e.x[0]-x)<1e-8);
  verifier(e);
  for(let i=0;i<180;i++)api.avancer(e,1/120,0,0);
  assert.equal(e.actif[1],1);verifier(e);
});
test('gravité, sens du vent, étirement et évacuation au bord',()=>{
  const {api}=charger();const e=api.creer(1,3);
  e.volume[0]=K*.003**3;e.x[0]=e.z[0]=0;e.apport[0]=0;
  api.avancer(e,.15,40,[.3,.25]);
  assert.ok(e.x[0]<0&&e.z[0]>0);assert.ok(e.longueur[0]>e.largeur[0]);
  assert.ok(e.trainee[0]>0&&e.hauteurTrainee[0]>0);verifier(e);
  e.x[0]=-.59999;api.avancer(e,1/120,120,.5);
  assert.equal(e.actif[0],0);assert.equal(e.pertes,1);verifier(e);
});
test('stress : valeurs finies, tableaux identiques et aucune construction de tableau typé',()=>{
  const {api,contexte}=charger();const e=api.creer(1024,528);
  const refs=Object.entries(e).filter(([,v])=>ArrayBuffer.isView(v));
  vm.runInContext('Float32Array=Uint8Array=Int32Array=Array=function(){throw Error("allocation")}',contexte);
  for(let j=0;j<180;j++){
    assert.equal(api.avancer(e,j===0?10:1/60,j%3?55:NaN,j%2?[.35,-.3]:Infinity),e);
    if(j%30===0)verifier(e);
  }
  verifier(e);for(const [k,v] of refs)assert.equal(e[k],v,k);
  assert.ok(e.fusions>0&&e.pertes>0);
  assert.ok(Math.abs(e.temps-(.25+179/60))<1e-8);
});
