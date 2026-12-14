import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/rayons-soleil-c.js',import.meta.url),'utf8');
const script=new vm.Script(source,{filename:'src/poste/rayons-soleil-c.js'});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const graines=[0,1,46,20261214,-17,0xffffffff,'automne',''];
const soleil=[.68,.37,.63],camera=[0,1.5,0];
function charger(){
  const interdit=()=>{throw new Error('Dépendance interdite');};
  const math=Object.create(Math);Object.defineProperty(math,'random',{value:interdit});
  const temoin=Object.freeze({intact:true});
  const contexte=vm.createContext({Math:Object.freeze(math),BITUME:{poste:{temoin},temoin},Date:interdit,fetch:interdit,Image:interdit,require:interdit,document:undefined},{codeGeneration:{strings:false,wasm:false}});
  script.runInContext(contexte,{timeout:1000});
  assert.equal(contexte.BITUME.temoin,temoin);assert.equal(contexte.BITUME.poste.temoin,temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(),['rayons-soleil-c','temoin']);
  return contexte.BITUME.poste['rayons-soleil-c'];
}
function verifier(nappes){
  assert.equal(nappes.length,14);
  for(const r of nappes){
    assert.deepEqual(Object.keys(r).sort(),['direction','largeur','longueur','opacite','position']);
    for(const v of [r.position,r.direction]){assert.equal(v.length,3);assert.ok(v.every(Number.isFinite));}
    assert.ok(Math.abs(Math.hypot(...r.direction)-1)<1e-12);
    assert.ok(r.position[1]>8&&r.position[1]<16);
    assert.ok(r.longueur>0&&r.longueur<=50);
    assert.ok(r.largeur>=.94&&r.largeur<=3.74);
    assert.ok(r.opacite>=0&&r.opacite<=.24);
    assert.ok(r.position[1]+r.direction[1]*r.longueur>=.30-1e-9);
  }
}
test('autonomie, format, budget et cas limites',()=>{
  const f=charger();assert.ok(Buffer.byteLength(source)<=14*1024);
  for(const graine of graines)for(const s of [soleil,[0,1,0],[1,.001,0],[0,-1,0],[0,0,0],[NaN,Infinity,-Infinity],[Number.MAX_VALUE,Number.MAX_VALUE,0]])
    for(const c of [camera,[1200,1.6,-230],[Infinity,NaN,-Infinity]])verifier(f.calculer({soleil:s,camera:c,graine,temps:17}));
  verifier(f.calculer());verifier(f.calculer({temps:Number.MAX_VALUE}));
  assert.ok(f.calculer({soleil:[0,-1,0]}).every(r=>r.opacite===0));
});
test('lumière parallèle, intensités non uniformes et déterminisme entre VM',()=>{
  const f=charger(),b=charger(),variantes=new Set();
  for(const graine of graines){
    const o=Object.freeze({soleil:Object.freeze(soleil.slice()),camera:Object.freeze(camera.slice()),graine,temps:3});
    const a=f.calculer(o),h=hash(a);variantes.add(h);
    assert.ok(new Set(a.map(r=>r.opacite)).size>=8);assert.ok(a.some(r=>r.opacite>.02));
    for(const r of a)for(let i=0;i<3;i++)assert.ok(Math.abs(r.direction[i]+soleil[i]/Math.hypot(...soleil))<1e-12);
    f.calculer({graine:'intercalée',temps:999});
    assert.equal(hash(f.calculer(o)),h);assert.equal(hash(b.calculer(o)),h);
  }
  assert.equal(variantes.size,graines.length);
});
test('tampons distincts, références stables, animation lente',()=>{
  const f=charger(),a=f.creer(),b=f.creer();
  const o={soleil,camera,graine:46,temps:2,sortie:a};
  assert.equal(f.calculer(o),a);const objets=a.slice(),pos=a.map(r=>r.position),dir=a.map(r=>r.direction);
  const avant=JSON.parse(JSON.stringify(a)),h=hash(a);
  f.calculer({...o,sortie:b,temps:4});assert.equal(hash(a),h);
  f.calculer({...o,temps:2+1/60});
  for(let i=0;i<14;i++){
    assert.equal(a[i],objets[i]);assert.equal(a[i].position,pos[i]);assert.equal(a[i].direction,dir[i]);
    assert.ok(Math.abs(a[i].opacite-avant[i].opacite)<.001);
    assert.ok(Math.hypot(...a[i].position.map((v,k)=>v-avant[i].position[k]))<.003);
  }
  assert.equal(f.calculer({}),f.calculer({graine:3}));
});
test('ancrage monde et recyclage invisible aux bords',()=>{
  const f=charger(),a=f.creer(),b=f.creer();
  for(let x=-90;x<90;x+=.5){
    f.calculer({soleil,camera:[x,1.5,0],graine:46,sortie:a});
    f.calculer({soleil,camera:[x+.5,1.5,0],graine:46,sortie:b});
    for(let i=0;i<14;i++){
      const saut=Math.abs(a[i].position[0]-b[i].position[0]);
      if(saut>1){assert.ok(a[i].opacite<.002&&b[i].opacite<.002);}
      else assert.ok(saut<1e-10);
      assert.ok(Math.abs(a[i].opacite-b[i].opacite)<.02);
    }
  }
});
