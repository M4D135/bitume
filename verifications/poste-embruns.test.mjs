import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/embruns.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/embruns.js' });
const hash = a => createHash('sha256').update(new Uint8Array(a.buffer)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'), require: interdit('require') },
  { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['embruns', 'temoin']);
  return { contexte, creer: contexte.BITUME.poste.embruns.creer };
}
function verifier(a, altitude = 0) {
  assert.equal(a.stride, 10);
  assert.equal(Object.prototype.toString.call(a.instances), '[object Float32Array]');
  assert.equal(a.instances.length, a.nombre * 10);
  assert.ok(a.nombre >= 0 && a.nombre <= 1500);
  for (let j = 0; j < a.instances.length; j += 10) {
    const [x,y,z,dx,dz,l,h,w,alpha,t] = a.instances.subarray(j,j+10);
    assert.ok([x,y,z,dx,dz,l,h,w,alpha,t].every(Number.isFinite));
    assert.ok(y >= altitude && y <= altitude + 1.3, 'brume basse');
    assert.ok(Math.abs(Math.hypot(dx,dz)-1) < 1e-6, 'axe normalisé');
    assert.ok(l > 0 && l < 6 && h > 0 && h < .4 && w > 0 && w < .6);
    assert.ok(alpha >= 0 && alpha <= .063 && t >= .59 && t <= 1);
  }
}
function avancer(a, vent, n = 240) { for (let i=0;i<n;i++) assert.equal(a.pas(1/60,vent),a.instances); }
function moyenne(a, index) {
  let s=0; for(let j=index;j<a.instances.length;j+=10)s+=a.instances[j]; return s/a.nombre;
}
function opaciteMax(a) {
  let m=0;for(let j=8;j<a.instances.length;j+=10)m=Math.max(m,a.instances[j]);return m;
}

test('embruns : registre autonome, budget et entrées dégradées', () => {
  const { creer } = charger();
  assert.ok(Buffer.byteLength(source,'utf8') <= 14000);
  for (const [options, compte] of [[undefined,900],[null,900],[{nombre:0},0],[{nombre:-4},0],
    [{nombre:1501},1500],[{nombre:NaN},900],[{nombre:17.9},17],
    [{nombre:31,graine:Infinity,sources:[null,{x:NaN,y:Infinity,rayonX:-1}]},31]]) {
    const a=creer(options);assert.equal(a.nombre,compte);verifier(a);
    for (const v of [null,NaN,Infinity,-1,{vx:Infinity,vz:NaN},{force:Infinity,direction:NaN}, {vx:1e300,vz:-1e300}]) {
      a.pas(.25,v);verifier(a);
      const avant=hash(a.instances);a.pas(NaN,v);assert.equal(hash(a.instances),avant);
    }
  }
});
test('embruns : eau au calme, advection, rotation et dissipation', () => {
  const { creer }=charger();const a=creer({nombre:1500,graine:13,sources:[{x:10,y:2,z:-5,type:'vague'}]});
  avancer(a,0);assert.equal(opaciteMax(a),0);verifier(a,2);
  avancer(a,{vx:20,vz:0});verifier(a,2);
  assert.ok(moyenne(a,0)>13);assert.ok(Math.abs(moyenne(a,2)+5)<2);
  assert.ok(moyenne(a,3)>.90);assert.ok(moyenne(a,5)>8*moyenne(a,6));assert.ok(opaciteMax(a)>.01);
  avancer(a,{vx:0,vz:-20});assert.ok(moyenne(a,2)<-8);assert.ok(moyenne(a,4)<-.98);
  avancer(a,0,600);assert.ok(opaciteMax(a)<1e-7);verifier(a,2);
});
test('embruns : recyclage au voisinage de zéro alpha', () => {
  const { creer }=charger();const a=creer({nombre:400,graine:'vague',type:'vague'});
  avancer(a,1);const prev=new Float32Array(a.instances.length);let retours=0;
  for(let i=0;i<600;i++) {
    prev.set(a.instances);a.pas(1/120,1);
    for(let j=0;j<prev.length;j+=10)if(prev[j]-a.instances[j]>2){
      retours++;assert.ok(prev[j+8]<.001 && a.instances[j+8]<.001,'pas de flash au retour');
    }
  }
  assert.ok(retours>500);verifier(a);
});
test('embruns : déterminisme, indépendance et saisons sans influence', () => {
  const { creer }=charger(), autre=charger().creer;
  for (const graine of [0,13,-17,0xffffffff,'Atlantique','']) {
    const o=Object.freeze({graine,nombre:90,sources:Object.freeze([Object.freeze({x:4,z:5})])});
    const a=creer(o),b=autre(o),c=creer({...o,saison:'hiver'}),d=creer({...o,graine:graine+'x'});
    for(let i=0;i<150;i++) {
      const vent={force:.8,direction:i*.007};a.pas(1/60,vent);b.pas(1/60,vent);c.pas(1/60,vent);d.pas(1/60,vent);
    }
    assert.equal(hash(a.instances),hash(b.instances));assert.equal(hash(a.instances),hash(c.instances));
    assert.notEqual(hash(a.instances),hash(d.instances));a.instances[0]=123;assert.notEqual(hash(a.instances),hash(b.instances));
  }
});
test('embruns : aucun nouveau buffer après creer', () => {
  const { creer,contexte }=charger();const a=creer({nombre:1500});const buffer=a.instances.buffer;
  vm.runInContext('Float32Array = Float64Array = ArrayBuffer = Array = function(){throw Error("allocation");}',contexte);
  avancer(a,{vitesse:24,direction:1},60);assert.equal(a.instances.buffer,buffer);verifier(a);
});
