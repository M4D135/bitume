import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/feuilles-vol-a.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/feuilles-vol-a.js'});
const graines=[0,46,-17,0xffffffff,'automne',''];
const empreinte=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function charger(){
  const interdit=nom=>()=>{throw new Error('Dépendance interdite : '+nom);};
  const math=Object.create(Math);
  Object.defineProperty(math,'random',{value:interdit('Math.random')});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({BITUME:{poste:{temoin},temoin},Math:Object.freeze(math),Date:interdit('Date'),fetch:interdit('fetch'),Image:interdit('Image'),require:interdit('require'),performance:Object.freeze({now:interdit('performance.now')})},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  return {contexte,poste:contexte.BITUME.poste['feuilles-vol-a']};
}
function verifier(e){
  for(const [nom,v] of Object.entries(e)){
    if(ArrayBuffer.isView(v)){
      assert.equal(v.length,nom==='couleur'?3*e.n:e.n,nom);
      for(const x of v)assert.ok(Number.isFinite(x),nom+' non fini');
    }else assert.ok(Number.isFinite(v),nom);
  }
  for(let i=0;i<e.n;i++){
    assert.ok(e.x[i]>=-35.00001&&e.x[i]<=16.00001);
    assert.ok(Math.abs(e.z[i])<=5.20001);
    assert.ok(e.taille[i]>=.09999&&e.taille[i]<=.22001);
    assert.ok(e.largeur[i]>=.47999*e.taille[i]&&e.largeur[i]<=.86001*e.taille[i]);
    assert.ok(e.mode[i]<=2);
    const p=e.tangage[i],b=e.roulis[i],a=e.lacet[i];
    const cp=Math.cos(p),sp=Math.sin(p),cb=Math.cos(b),sb=Math.sin(b),ca=Math.cos(a),sa=Math.sin(a);
    const sol=.004+Math.hypot(.5*e.taille[i]*sp,.5*e.largeur[i]*cp*sb);
    assert.ok(e.y[i]>=sol-1e-6&&e.y[i]<8,'hauteur et contact sol');
    if(e.mode[i]!==1){assert.ok(Math.abs(e.y[i]-sol)<1e-6);assert.equal(e.vy[i],0);}
    assert.ok(Math.abs(Math.hypot(e.nx[i],e.ny[i],e.nz[i])-1)<1e-6);
    assert.ok(Math.abs(e.nx[i]-(-ca*sp*cb+sa*sb))<1e-6);
    assert.ok(Math.abs(e.ny[i]-cp*cb)<1e-6);
    assert.ok(Math.abs(e.nz[i]-(sa*sp*cb+ca*sb))<1e-6);
  }
  assert.ok(e.couleur.every(x=>x>=0&&x<=1));
}
const avancer=(p,e,n,vent,dt=1/60)=>{for(let i=0;i<n;i++)assert.equal(p.avancer(e,dt,vent),e);};

test('feuilles : module autonome, API et enveloppe de 14 Ko',()=>{
  const {contexte,poste}=charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['feuilles-vol-a','temoin']);
  assert.deepEqual(Object.keys(poste).sort(),['avancer','creer']);
  assert.ok(Buffer.byteLength(source)<=14000);
  const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  assert.doesNotMatch(code,/\b(?:Math\s*\.\s*random|Date|document|window|fetch|Image|require|XMLHttpRequest|WebSocket)\b/);
  for(const n of [undefined,0,-1,NaN,Infinity]){const e=poste.creer(n);assert.equal(e.n,0);avancer(poste,e,2,0);verifier(e);}
  assert.equal(poste.creer(4.9).n,4);
});

test('feuilles : dimensions, normales, couleurs, ancrage et données finies',()=>{
  const {poste}=charger();
  for(const g of graines){
    const e=poste.creer(80,g);verifier(e);
    for(const vent of [0,{x:4,z:1},[10,-5],-12,{x:NaN,z:Infinity},10000]){
      avancer(poste,e,18,vent);verifier(e);
    }
    const h=empreinte(e);
    for(const dt of [0,-1,NaN,Infinity,undefined])assert.equal(poste.avancer(e,dt,10),e);
    assert.equal(empreinte(e),h);
    poste.avancer(e,1e9,0);verifier(e);
  }
});

test('feuilles : répartition des limbes et budget linéaire en mémoire',()=>{
  const {poste}=charger(),e=poste.creer(384,46);
  assert.ok(e.z.filter(x=>Math.abs(x)>=4.25).length>e.n*.65);
  assert.ok(e.mode.filter(x=>x===1).length>e.n*.04&&e.mode.filter(x=>x===1).length<e.n*.18);
  const octets=Object.values(e).filter(ArrayBuffer.isView).reduce((a,v)=>a+v.byteLength,0);
  assert.equal(octets,93*e.n);
  assert.ok(new Set(e.taille).size>e.n*.95);
});

test('feuilles : chute en balancier, roulement, envol puis dépôt',()=>{
  const {poste:p}=charger(),e=p.creer(256,46);
  const i=e.mode.findIndex(x=>x===1);
  e.y[i]=3.5;e.vy[i]=-.6;
  let gauche=false,droite=false;
  for(let k=0;k<100;k++){p.avancer(e,1/60,0);gauche ||= e.vz[i]<-.025;droite ||= e.vz[i]>.025;}
  assert.ok(gauche&&droite,'alternance latérale');assert.ok(e.y[i]<3.3);
  avancer(p,e,360,0);assert.ok(e.mode.every(x=>x===0));
  let roule=false,vole=false,haut=0;
  for(let k=0;k<240;k++){
    p.avancer(e,1/60,{x:10,z:3});roule ||= e.mode.some(x=>x===2);vole ||= e.mode.some(x=>x===1);haut=Math.max(haut,...e.y);
  }
  assert.ok(roule&&vole&&haut>.45,'rafale : roulage et véritable envol');
  avancer(p,e,420,0);assert.ok(e.mode.every(x=>x===0));verifier(e);
});

test('feuilles : déterminisme, indépendance des instances et pas fixe',()=>{
  const p=charger().poste,q=charger().poste;
  for(const g of graines){
    const a=p.creer(24,g),b=q.creer(24,g),c=p.creer(24,g);
    assert.equal(empreinte(a),empreinte(b));
    p.creer(24,'autre');
    avancer(p,a,30,[7,2],1/30);avancer(q,b,60,[7,2]);avancer(p,c,120,[7,2],1/120);
    assert.equal(empreinte(a),empreinte(b));assert.equal(empreinte(a),empreinte(c));
    const avant=empreinte(b);a.x[0]=42;assert.equal(empreinte(b),avant);
  }
  assert.notEqual(empreinte(p.creer(24,1)),empreinte(p.creer(24,2)));
});

test('feuilles : identité de tous les tampons, sans constructeur après creer',()=>{
  const {contexte,poste:p}=charger(),e=p.creer(64,46);
  const refs=Object.entries(e).filter(([,v])=>ArrayBuffer.isView(v));
  vm.runInContext('for (const k of ["Float32Array","Uint8Array","ArrayBuffer","Array","Object"]) globalThis[k]=function(){throw Error("allocation : "+k)};',contexte);
  avancer(p,e,90,8);
  for(const [k,v] of refs){assert.equal(e[k],v,k);assert.equal(e[k].buffer,v.buffer,k);}
  verifier(e);
});
