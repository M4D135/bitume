import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/gouttes-vernis-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/gouttes-vernis-d.js'});
const hash=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),
    Date:interdit('Date'),performance:Object.freeze({now:interdit('performance.now')}),
    fetch:interdit('fetch'),XMLHttpRequest:interdit('XMLHttpRequest'),Image:interdit('Image'),
    require:interdit('require'),setTimeout:interdit('setTimeout')},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['gouttes-vernis-d','temoin']);
  return {contexte,p:contexte.BITUME.poste['gouttes-vernis-d']};
}
const champs=['x','z','rayon','hauteur','allongement','angle','asymetrie','vx','vz','trace','usure','accroche','age','attente'];
function verifier(e){
  for(const k of champs){
    assert.equal(Object.prototype.toString.call(e[k]),'[object Float32Array]',k);
    assert.equal(e[k].length,e.n,k);
    assert.ok(e[k].every(Number.isFinite),k+' fini');
  }
  for(let i=0;i<e.n;i++){
    assert.ok(Math.abs(e.x[i])<=.550001&&Math.abs(e.z[i])<=.360001,'panneau en mètres');
    assert.ok(e.rayon[i]>=0&&e.rayon[i]<=.008001,'rayon');
    assert.ok(e.hauteur[i]>=0&&e.hauteur[i]<=e.rayon[i]+1e-8,'hauteur');
    assert.ok(e.allongement[i]>=1&&e.allongement[i]<=2.8,'allongement');
    assert.ok(Math.abs(e.angle[i])<=Math.PI+1e-6,'angle');
    assert.ok(e.asymetrie[i]>=0&&e.asymetrie[i]<=.220001,'asymétrie');
    assert.ok(e.trace[i]>=0&&e.trace[i]<=.091,'trace');
    assert.ok(e.usure[i]>=0&&e.usure[i]<=1,'usure');
    assert.ok(Math.hypot(e.vx[i],e.vz[i])<=.681,'vitesse locale');
  }
  assert.ok(e.reste>=0&&e.reste<1/120+1e-10);
}
test('registre autonome, taille, valeurs par défaut et capacité bornée',()=>{
  const {p}=charger();
  assert.equal(Buffer.byteLength(source,'utf8')<=14000,true);
  assert.deepEqual(Object.keys(p).sort(),['avancer','creer']);
  assert.equal(p.creer().n,1200);
  assert.equal(p.creer(-5,0).n,0);
  assert.equal(p.creer(4.9,0).n,4);
  assert.equal(p.creer(1e9,0).n,8192);
  for(const g of [0,1,-17,0xffffffff,'vernis','',undefined,NaN])verifier(p.creer(160,g));
});
test('états et graines isolés, déterminisme inter-VM, pas fixe',()=>{
  const {p}=charger(),q=charger().p;
  const a=p.creer(180,621),b=q.creer(180,621),c=p.creer(180,622);
  assert.notEqual(hash(a),hash(c));
  for(let i=0;i<80;i++){
    p.avancer(a,1/60,30,.13);q.avancer(b,1/120,30,.13);q.avancer(b,1/120,30,.13);
    p.avancer(c,1/60,55,-.2);
  }
  assert.equal(hash(a),hash(b));
  assert.notEqual(a.x,b.x);
  verifier(a);verifier(b);verifier(c);
});
test('croissance au repos, hystérésis, étirement et fuite vers l’arrière',()=>{
  const {p}=charger();const e=p.creer(1,46);
  e.x[0]=0;e.z[0]=0;e.rayon[0]=.0005;
  for(let i=0;i<60;i++)p.avancer(e,1/60,0,0);
  assert.ok(e.rayon[0]>.0005);assert.equal(e.vx[0],0);
  e.rayon[0]=.003;e.x[0]=.3;e.z[0]=0;
  for(let i=0;i<45;i++)p.avancer(e,1/60,65,.2);
  assert.ok(e.x[0]<.23&&e.vx[0]<-.08);assert.ok(e.trace[0]>.01);
  assert.ok(e.allongement[0]>1.2);
  for(let i=0;i<200;i++)p.avancer(e,1/60,90,.5);
  assert.ok(e.sorties>0);verifier(e);
});
test('fusion : conservation r³ hors apport de pluie, un emplacement libéré',()=>{
  const {p}=charger();const e=p.creer(2,621);
  e.x[0]=0;e.x[1]=.001;e.z.fill(0);e.rayon[0]=.002;e.rayon[1]=.003;
  const avant=e.rayon[0]**3+e.rayon[1]**3;
  p.avancer(e,1/120,0,0);
  assert.equal(e.fusions,1);assert.equal(e.rayon[1],0);
  assert.ok(e.rayon[0]**3>=avant&&e.rayon[0]**3<avant*1.003);
  assert.ok(e.x[0]>.0005&&e.x[0]<.001);
  assert.ok(e.attente[1]>0);verifier(e);
});
test('tableaux réutilisés, aucune construction de tableau pendant avancer, entrées non finies',()=>{
  const {p,contexte}=charger();const e=p.creer(350,0);
  const refs=Object.entries(e).filter(([,v])=>ArrayBuffer.isView(v));
  const avant=hash(e);
  for(const dt of [0,-1,NaN,Infinity])assert.equal(p.avancer(e,dt,80,.5),e);
  assert.equal(hash(e),avant);
  vm.runInContext('Float32Array=Int32Array=Float64Array=Uint32Array=Array=function(){throw Error("allocation")}',contexte);
  for(let i=0;i<180;i++)p.avancer(e,1/60,i%3?50:NaN,i%2?.2:Infinity);
  for(const [k,v] of refs)assert.equal(e[k],v,k);
  assert.equal(e.n,350);verifier(e);
});
