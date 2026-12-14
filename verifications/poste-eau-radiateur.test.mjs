import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/eau-radiateur.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/eau-radiateur.js'});
const champs=['positions','axes','tailles','couleurs','opacites','phases'];
const facteurs=[3,3,2,3,1,1];
const graines=[0,46,-17,0xffffffff,'radiateur',''];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const ctx=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),
    fetch:interdit('fetch'),Image:interdit('Image'),performance:{now:interdit('performance.now')}},
    {codeGeneration:{strings:false,wasm:false}});
  script.runInContext(ctx,{timeout:1000});
  assert.equal(ctx.BITUME.temoin,temoin);assert.equal(ctx.BITUME.poste.temoin,temoin);
  return {ctx,m:ctx.BITUME.poste['eau-radiateur']};
}
function empreinte(s){
  const h=createHash('sha256');h.update(JSON.stringify([s.nombre,s.pression,s.capacite]));
  for(const c of champs)h.update(Buffer.from(s[c].buffer));return h.digest('hex');
}
function verifier(s){
  assert.ok(Number.isInteger(s.nombre)&&s.nombre>=0&&s.nombre<=s.capacite);
  assert.ok(Number.isFinite(s.pression)&&s.pression>=0&&s.pression<=1);
  for(let k=0;k<champs.length;k++){
    const a=s[champs[k]];assert.equal(a.length,s.capacite*facteurs[k]);
    assert.equal(Object.prototype.toString.call(a),'[object Float32Array]');
    assert.ok(a.every(Number.isFinite));assert.ok(a.subarray(s.nombre*facteurs[k]).every(x=>x===0));
  }
  for(let i=0;i<s.nombre;i++){
    const b=i*3,c=i*2;
    assert.ok(Math.abs(Math.hypot(s.axes[b],s.axes[b+1],s.axes[b+2])-1)<1e-6);
    assert.ok(s.positions[b+1]>=0&&s.positions[b+1]<2.5);
    assert.ok(Math.abs(s.positions[b])<4&&Math.abs(s.positions[b+2])<4);
    assert.ok(s.tailles[c]>0&&s.tailles[c]<.3&&s.tailles[c+1]>=s.tailles[c]&&s.tailles[c+1]<1);
    assert.ok(s.opacites[i]>=0&&s.opacites[i]<=1);
    for(let j=0;j<3;j++)assert.ok(s.couleurs[b+j]>=.8&&s.couleurs[b+j]<=1);
  }
}
function moy(s,champ,facteur,indice=0){let a=0;for(let i=0;i<s.nombre;i++)a+=s[champ][i*facteur+indice];return a/s.nombre;}

test('enveloppe autonome, budget de 14 Ko, export limité',()=>{
  const {ctx,m}=charger();assert.deepEqual(Object.keys(ctx.BITUME.poste).sort(),['eau-radiateur','temoin']);
  assert.deepEqual(Object.keys(m).sort(),['creer','densite','evaluer','pression']);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b|\bMath\s*\.\s*random|\bimport\s*(?:\(|['"{*])/);
});
test('pression décroissante, extinction et absence de vapeur à froid',()=>{
  const {m}=charger(),e=m.creer();let avant=1;
  for(let i=0;i<=520;i++){const p=m.pression(i/100,1);assert.ok(p<=avant);avant=p;}
  assert.equal(m.pression(0,1),1);assert.equal(m.pression(5.2,1),0);
  assert.equal(m.pression(1,.5),m.pression(1,1)*.5);
  for(const t of [-1,0,1,5,8,NaN,Infinity]){assert.equal(m.evaluer(e,t,0).nombre,0);verifier(e.sortie);}
  assert.equal(m.evaluer(e,7.4,1).nombre,0);assert.equal(m.evaluer(e,1,1).pression,m.pression(1,1));
});
for(const [niveau,budget] of [[0,224],[1,112],[2,48]])test('bornes, axes, cotes, budget niveau '+niveau,()=>{
  const {m}=charger();
  for(const graine of graines){const e=m.creer({graine,niveau});assert.equal(e.capacite,budget);
    for(let i=0;i<=75;i++)for(const h of [.05,.4,1])verifier(m.evaluer(e,i/10,h,8,-8));
    assert.ok(m.evaluer(e,.8,1).nombre>0);assert.equal(m.evaluer(e,7,1).nombre,0);
  }
});
test('colonnes denses puis filaments plus minces et allongés, vent et charge',()=>{
  const {m}=charger(),e=m.creer({graine:46});let s=m.evaluer(e,1.25,1);
  const large=moy(s,'tailles',2),aspect=moy(s,'tailles',2,1)/large,n=s.nombre,alpha=moy(s,'opacites',1);
  s=m.evaluer(e,3.8,1);const fin=moy(s,'tailles',2),aspectFin=moy(s,'tailles',2,1)/fin;
  assert.ok(fin<large*.5&&aspectFin>aspect*1.35&&s.nombre<n&&moy(s,'opacites',1)<alpha);
  const x=moy(m.evaluer(e,1.25,1,0,0),'positions',3),z=moy(m.evaluer(e,1.25,1,0,0),'positions',3,2);
  s=m.evaluer(e,1.25,1,3,-3);assert.ok(moy(s,'positions',3)>x&&moy(s,'positions',3,2)<z);
  assert.ok(moy(m.evaluer(e,1.25,.25),'opacites',1)<alpha);
});
test('déterminisme, indépendance entre instances et retours temporels',()=>{
  const {m}=charger(),autre=charger().m;
  for(const graine of graines){const o=Object.freeze({graine,niveau:0}),a=m.creer(o),b=autre.creer(o);
    const attendu=empreinte(m.evaluer(a,.9,.8,.2,-.4));m.evaluer(a,4,1);
    assert.equal(empreinte(m.evaluer(a,.9,.8,.2,-.4)),attendu);
    assert.equal(empreinte(autre.evaluer(b,.9,.8,.2,-.4)),attendu);
    a.sortie.positions[0]=999;assert.equal(empreinte(autre.evaluer(b,.9,.8,.2,-.4)),attendu);
    assert.equal(empreinte(m.evaluer(a,.9,.8,.2,-.4)),attendu);
  }
  assert.notEqual(empreinte(m.evaluer(m.creer({graine:1}),1,1)),empreinte(m.evaluer(m.creer({graine:2}),1,1)));
});
test('réutilisation des tampons sans construction après creer, valeurs invalides',()=>{
  const {m,ctx}=charger(),e=m.creer(),s=e.sortie,refs=champs.map(c=>s[c]);
  vm.runInContext('for(const k of ["Array","Float32Array","Float64Array","Object"])globalThis[k]=function(){throw Error(k)}',ctx);
  for(const t of [NaN,Infinity,-Infinity,-1,0,.2,1,4,8])for(const h of [NaN,Infinity,-1,0,1,2]){
    assert.equal(m.evaluer(e,t,h,NaN,Infinity),s);verifier(s);champs.forEach((c,i)=>assert.equal(s[c],refs[i]));
  }
  assert.equal(m.evaluer(e,1,1,NaN,Infinity).nombre,m.evaluer(e,1,1,0,0).nombre);
});
test('masque optique borné, continu au bord, sans NaN',()=>{
  const {m}=charger();
  for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++)for(const p of [0,1,NaN,Infinity,Number.MAX_VALUE]){
    const d=m.densite(i/20,j/20,p);assert.ok(Number.isFinite(d)&&d>=0&&d<=1);
    if(i*i+j*j>=400)assert.equal(d,0);
  }
  assert.ok(m.densite(0,0,0)>.5);assert.ok(m.densite(.999,0,0)<.00001);
  assert.equal(m.densite(NaN,0,0),0);assert.equal(m.densite(0,Infinity,0),0);
});
