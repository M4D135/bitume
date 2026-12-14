import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/embruns-roue-d.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/embruns-roue-d.js'});
const champs=['x','y','z','vx','vy','vz','age','duree','taille','opacite','salissure','rayonInitial','remous','expansion','type'];
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  let verrou=false, allocations=0;
  const constructeur=C=>function(n){
    assert.ok(!verrou,'allocation de tableau après creer'); allocations++; return new C(n);
  };
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},
    Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),
    require:interdit('require'),Float32Array:constructeur(Float32Array),Uint8Array:constructeur(Uint8Array),
    performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['embruns-roue-d','temoin']);
  const api=contexte.BITUME.poste['embruns-roue-d'];
  return {api,verrouiller(){verrou=true;},allocations:()=>allocations};
}
function rouler(api,e,secondes,v,m,hz=60){
  for(let i=0;i<Math.round(secondes*hz);i++)assert.equal(api.avancer(e,1/hz,v,m),e);
  return e;
}
function empreinte(e){
  const h=createHash('sha256');
  for(const k of champs)h.update(Buffer.from(e[k].buffer));
  h.update(JSON.stringify([e.rng,e.emis,e.actifs,e.curseur,e.credit,e.phase]));
  return h.digest('hex');
}
function verifier(e){
  let gouttes=0,brume=0;
  for(const k of champs){
    assert.ok(ArrayBuffer.isView(e[k]));assert.equal(e[k].length,e.n);
    assert.ok(e[k].every(Number.isFinite),k+' : valeur non finie');
  }
  for(let i=0;i<e.n;i++){
    const t=e.type[i];assert.ok(t<=2);assert.ok(e.y[i]>=0);
    assert.ok(e.opacite[i]>=0&&e.opacite[i]<=1);
    assert.ok(e.salissure[i]>=0&&e.salissure[i]<=1);
    if(!t){assert.equal(e.opacite[i],0);continue;}
    assert.ok(e.age[i]>=0&&e.age[i]<e.duree[i]+1e-6);
    assert.ok(Math.abs(e.x[i])<100&&e.y[i]<8&&Math.abs(e.z[i])<25);
    if(t===1){gouttes++;assert.ok(e.taille[i]>.0003&&e.taille[i]<.0031);}
    else{brume++;assert.ok(e.taille[i]>=.016&&e.taille[i]<.51);assert.ok(e.opacite[i]<.1);}
  }
  assert.equal(e.actifs,gouttes+brume);assert.ok(e.actifs<=e.n);
  return {gouttes,brume};
}

test('embruns : module autonome, limite de taille et tableaux préalloués',()=>{
  const c=charger(),e=c.api.creer(512,622),refs=champs.map(k=>e[k]);
  assert.equal(c.allocations(),champs.length);c.verrouiller();
  rouler(c.api,e,3,40,1);rouler(c.api,e,2,0,0);
  champs.forEach((k,i)=>assert.equal(e[k],refs[i]));
  assert.equal(c.allocations(),champs.length);assert.equal(e.actifs,0);verifier(e);
  assert.ok(Buffer.byteLength(source,'utf8')<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Date|document|window|fetch|Image|require)\b|\bMath\s*\.\s*random/);
});
test('embruns : cône arrière bilatéral, gouttes puis brume dilatée',()=>{
  const {api}=charger(),e=api.creer(1024,622);
  rouler(api,e,1,35,1);const {gouttes,brume}=verifier(e);
  assert.ok(gouttes>50&&brume>100);
  let arriere=0,gauche=0,droite=0,large=0;
  for(let i=0;i<e.n;i++)if(e.type[i]){
    if(e.x[i]<0)arriere++;if(e.z[i]<-.15)gauche++;if(e.z[i]>.15)droite++;
    if(e.type[i]===2&&e.taille[i]>.07)large++;
  }
  assert.equal(arriere,e.actifs);assert.ok(gauche>30&&droite>30&&large>50);
  const inverse=rouler(api,api.creer(256,622),1,-30,1);
  assert.ok(inverse.x.some((x,i)=>inverse.type[i]&&x>1));
});
test('embruns : humidité, vitesse, extinction et capacité',()=>{
  const {api}=charger();
  const sim=(v,m)=>rouler(api,api.creer(512,7),2,v,m);
  const sec=sim(40,0),immobile=sim(0,1),humide=sim(40,.25),mouille=sim(40,1),lent=sim(8,1);
  assert.equal(sec.emis,0);assert.equal(immobile.emis,0);
  assert.ok(mouille.emis>humide.emis*2&&mouille.emis>lent.emis*2);
  for(const e of [sec,immobile,humide,mouille,lent])verifier(e);
  const emis=mouille.emis;rouler(api,mouille,2,0,0);assert.equal(mouille.emis,emis);assert.equal(mouille.actifs,0);
  for(const n of [0,1,3,16])verifier(rouler(api,api.creer(n,0),3,100,1));
  assert.equal(api.creer(1e9,0).n,16384);assert.equal(api.creer(-1,0).n,0);
});
test('embruns : déterminisme, indépendance des états et du rafraîchissement',()=>{
  const a=charger().api,b=charger().api;
  for(const graine of [0,1,-17,0xffffffff,'route humide','']){
    const x=rouler(a,a.creer(128,graine),2,28,.8,30);
    const y=rouler(b,b.creer(128,graine),2,28,.8,120);
    assert.equal(empreinte(x),empreinte(y));
    const z=rouler(a,a.creer(128,graine),2,28,.8,60);
    assert.equal(empreinte(x),empreinte(z));
    const avant=empreinte(x);z.x[0]=42;assert.equal(empreinte(x),avant);
  }
  assert.notEqual(empreinte(rouler(a,a.creer(128,1),1,30,1)),empreinte(rouler(a,a.creer(128,2),1,30,1)));
});
test('embruns : entrées non finies, temps négatif, variations et bornes',()=>{
  const {api}=charger(),e=api.creer(NaN,Infinity);
  assert.equal(e.n,512);const avant=empreinte(e);
  for(const dt of [NaN,Infinity,-1,0,undefined])api.avancer(e,dt,50,1);
  assert.equal(empreinte(e),avant);
  for(const v of [NaN,Infinity,-Infinity,undefined])api.avancer(e,.25,v,1);
  assert.equal(e.emis,0);
  for(let i=0;i<120;i++){
    api.avancer(e,1/60,i%2?100:-100,i%3?2:NaN);verifier(e);
  }
  api.avancer(e,100,1e9,1e9);verifier(e);
});
