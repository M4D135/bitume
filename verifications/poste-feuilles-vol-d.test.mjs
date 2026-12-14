import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/poste/feuilles-vol-d.js',import.meta.url),'utf8');
function charger(){
  const interdit=()=>{throw Error('dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({});
  const contexte=vm.createContext({BITUME:{poste:{temoin}},Math:Object.freeze(math),Date:interdit,fetch:interdit,Image:interdit,require:interdit},{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(source).runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['feuilles-vol-d','temoin']);
  return contexte.BITUME.poste['feuilles-vol-d'];
}
const empreinte=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
function verifier(e){
  for(const [nom,t] of Object.entries(e)){
    if(ArrayBuffer.isView(t)){
      assert.ok(t.length===e.n||t.length===2*e.n||t.length===3*e.n,nom);
      for(const x of t)assert.ok(Number.isFinite(x),nom);
    }else assert.ok(Number.isFinite(t),nom);
  }
  for(let i=0;i<e.n;i++){
    const j=3*i,k=2*i;
    assert.ok(e.position[j]>=-12.00001&&e.position[j]<=12.00001);
    assert.ok(e.position[j+2]>=-12.00001&&e.position[j+2]<=12.00001);
    assert.ok(e.position[j+1]>=.0019&&e.position[j+1]<100);
    assert.ok(e.mode[i]<=2);
    assert.ok(e.taille[k]>=.035-1e-7&&e.taille[k]<=.125+1e-7);
    assert.ok(e.taille[k+1]>0&&e.taille[k+1]<e.taille[k]);
    for(let c=0;c<3;c++){
      assert.ok(Math.abs(e.angles[j+c])<=Math.PI+1e-6);
      assert.ok(e.couleur[j+c]>=0&&e.couleur[j+c]<=1);
    }
  }
}
test('module autonome, taille et cotes',()=>{
  assert.ok(Buffer.byteLength(source)<=14000);
  const m=charger();assert.equal(m.creer(0,0).position.length,0);
  for(const g of [0,1,-17,0xffffffff,'automne','',NaN])verifier(m.creer(127,g));
  assert.equal(m.creer(-1,0).n,0);assert.equal(m.creer(999999,0).n,32768);
});
test('déterminisme, graines et pas de temps fixe',()=>{
  const m=charger(),a=m.creer(64,'automne'),b=charger().creer(64,'automne');
  assert.equal(empreinte(a),empreinte(b));assert.notEqual(empreinte(a),empreinte(m.creer(64,2)));
  for(let i=0;i<120;i++)m.avancer(a,1/60,[4,0,1]);
  for(let i=0;i<60;i++)m.avancer(b,1/30,[4,0,1]);
  for(const k of Object.keys(a))if(ArrayBuffer.isView(a[k]))assert.deepEqual(Array.from(a[k]),Array.from(b[k]),k);
  verifier(a);verifier(b);
});
test('sans vent : chute, contact et repos sans glissement résiduel',()=>{
  const m=charger(),e=m.creer(160,21);assert.ok(e.mode.includes(0));
  for(let i=0;i<360;i++)m.avancer(e,1/30,0);
  assert.ok(e.mode.every(x=>x===2));assert.ok(e.vitesse.every(x=>Math.abs(x)<.004));
  for(let i=0;i<e.n;i++)assert.ok(e.position[3*i+1]<.04);
  verifier(e);
});
test('vent faible : roulage ; rafale : décollage puis retombée',()=>{
  const m=charger(),e=m.creer(128,620);
  for(let i=0;i<300;i++)m.avancer(e,1/30,0);
  let roule=0;for(let i=0;i<90;i++){m.avancer(e,1/30,2.4);roule=Math.max(roule,e.mode.filter(x=>x===1).length);}
  assert.ok(roule>10);
  let vole=0;for(let i=0;i<120;i++){m.avancer(e,1/30,[7,0,1.4]);vole=Math.max(vole,e.mode.filter(x=>x===0).length);}
  assert.ok(vole>20);assert.ok(vole<=e.n);
  for(let i=0;i<450;i++)m.avancer(e,1/30,0);
  assert.ok(e.mode.every(x=>x===2));verifier(e);
});
test('avancer réutilise tous les tableaux, créations indépendantes',()=>{
  const m=charger(),e=m.creer(80,8),b=m.creer(80,8),h=empreinte(b);
  const refs=Object.entries(e).filter(([,v])=>ArrayBuffer.isView(v));
  for(let i=0;i<180;i++)assert.equal(m.avancer(e,1/60,{x:6,y:.1,z:-2}),e);
  for(const [nom,ref] of refs){assert.equal(e[nom],ref);assert.notEqual(ref,b[nom]);}
  assert.equal(empreinte(b),h);verifier(e);
});
test('entrées limites, pas négatif et pauses',()=>{
  const m=charger(),e=m.creer(40,0),h=empreinte(e);
  for(const dt of [0,-1,NaN,Infinity,null,'1'])assert.equal(empreinte(m.avancer(e,dt,5)),h);
  for(const vent of [undefined,null,NaN,Infinity,{},[NaN,Infinity,-Infinity],{x:1e30,y:-1e30,z:1e30},-25]){
    m.avancer(e,10,vent);verifier(e);
  }
  assert.ok(e.temps<=2.00001);
});
