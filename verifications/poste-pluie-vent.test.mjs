import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/pluie-vent.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/pluie-vent.js' });
const graines = [0, 1, -17, 0xffffffff, 'orage', ''];
const empreinte = a => createHash('sha256').update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  let allocations = 0;
  class F32 extends Float32Array { constructor(...a) { super(...a); allocations++; } }
  class F64 extends Float64Array { constructor(...a) { super(...a); allocations++; } }
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'), performance: { now: interdit('performance.now') },
    crypto: { getRandomValues: interdit('crypto.getRandomValues') }, fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'),
    Image: interdit('Image'), require: interdit('require'), Float32Array: F32, Float64Array: F64
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['pluie-vent', 'temoin']);
  return { creer: contexte.BITUME.poste['pluie-vent'].creer, allocations: () => allocations };
}
function verifier(p) {
  const a = p.instances, s = p.pasInstance;
  assert.equal(s, 8);
  assert.ok(a instanceof Float32Array);
  assert.equal(a.length, p.nombre * s);
  assert.ok(p.nombre <= 6000);
  assert.equal(p.couches.length, 3);
  assert.equal(p.ordre.join(','), '2,1,0');
  let total = 0, precedent = 0;
  for (const c of p.couches) {
    assert.equal(c.debut, total); total += c.nombre;
    assert.ok(c.rayon > precedent); precedent = c.rayon;
    for (let i = c.debut * s; i < total * s; i += s) {
      for (let j = 0; j < s; j++) assert.ok(Number.isFinite(a[i + j]), 'NaN/infini');
      assert.ok(Math.abs(a[i]) <= c.rayon && Math.abs(a[i+2]) <= c.rayon);
      assert.ok(Math.abs(a[i+1]) <= c.hauteur);
      const l = Math.hypot(a[i+3], a[i+4], a[i+5]);
      assert.ok(l >= .065 - 1e-6 && l <= 2.2 + 1e-6);
      assert.ok(a[i+4] > 0, 'queue vers le haut');
      assert.ok(a[i+6] >= 0 && a[i+6] <= c.alpha + 1e-6);
      assert.ok(a[i+7] >= .0011 - 1e-7 && a[i+7] <= .0038 + 1e-7);
      if (a[i+6] > 0) {
        assert.ok(Math.abs(a[i]+a[i+3]) <= c.rayon + 1e-5);
        assert.ok(Math.abs(a[i+1]+a[i+4]) <= c.hauteur + 1e-5);
        assert.ok(Math.abs(a[i+2]+a[i+5]) <= c.rayon + 1e-5);
      }
    }
  }
  assert.equal(total, p.nombre);
}

test('module autonome, taille et budget pour toutes les quantités', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const { creer } = charger();
  for (const nombre of [0, 1, 2, 3, 17, 6000, 12000, -1, NaN, Infinity]) {
    const p = creer({ nombre }); verifier(p);
    assert.equal(p.nombre, Number.isFinite(nombre) ? Math.min(6000, Math.max(0, nombre)) : 6000);
  }
  assert.deepEqual(Array.from(creer().couches, c => c.nombre), [900, 2100, 3000]);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random/);
});

test('inclinaison physique du vent, signe et longueur selon vitesse relative', () => {
  const { creer } = charger();
  const p = creer({ nombre: 1000, vent: { vx: 0, vz: 0, rafales: 0 } });
  const a = p.instances, chute0 = a[4];
  assert.ok(a[3] === 0 && a[5] === 0);
  p.pas(0, { vx: 0, vz: 12, rafales: 0 });
  const inclinaison = Math.atan2(-a[5], a[4]);
  const chute = 12 * a[4] / -a[5];
  assert.ok(chute >= 4.2 && chute <= 9.3);
  assert.ok(Math.abs(inclinaison - Math.atan2(12, chute)) < 1e-6);
  assert.ok(a[5] < 0 && a[4] > 0 && Math.abs(a[3]) === 0);
  assert.ok(Math.hypot(a[4], a[5]) > chute0);
  const immobile = Math.hypot(a[3], a[4], a[5]);
  p.pas(0, { vx: 0, vz: 12, rafales: 0 }, undefined, { vx: 40 });
  assert.ok(Math.hypot(a[3], a[4], a[5]) > immobile);
  assert.ok(Math.abs(Math.atan2(-a[5], a[4]) - inclinaison) < 1e-6);
  p.pas(0, { vx: 0, vz: -12, rafales: 0 }); assert.ok(a[5] > 0);
});

test('rafales spatialement cohérentes, variables et animées', () => {
  const { creer } = charger();
  const p = creer({ graine: 3, vent: { vx: 12, vz: 0, rafales: 0 } });
  const calme = p.instances.slice(), a = p.instances;
  p.pas(0, { vx: 12, vz: 0, rafales: 1 });
  const rapport = i => (a[i+3]/a[i+4]) / (calme[i+3]/calme[i+4]);
  let min = Infinity, max = -Infinity, proches = 0;
  for (let i = 0; i < a.length; i += 8) {
    const v = rapport(i); min = Math.min(min, v); max = Math.max(max, v);
    if (i < 7200) for (let j = i + 8; j < Math.min(i + 800, 7200); j += 8) {
      if (Math.hypot(a[i]-a[j], a[i+2]-a[j+2]) < .5) {
        assert.ok(Math.abs(v-rapport(j)) < .12); proches++;
      }
    }
  }
  assert.ok(proches > 10 && max - min > .6);
  const avant = empreinte(a); p.pas(.15, { vx: 12, vz: 0, rafales: 1 });
  assert.notEqual(empreinte(a), avant); verifier(p);
});

test('recyclage aux bords, déplacement caméra et réemploi des buffers', () => {
  const vm = charger(), p = vm.creer({ graine: 13, nombre: 6000 });
  const a = p.instances, n = vm.allocations();
  let passages = 0;
  for (let f = 1; f <= 20; f++) {
    const avant = a.slice();
    assert.equal(p.pas(1/120, { vx: 2, vz: 12, rafales: 1 }, { x: f * .15, y: 1.6, z: 0 }, { vx: 18 }), a);
    for (let i = 0; i < a.length; i += 8) {
      if (Math.abs(a[i]-avant[i]) > 10 || Math.abs(a[i+1]-avant[i+1]) > 10 || Math.abs(a[i+2]-avant[i+2]) > 10) {
        if (f > 1) { assert.ok(avant[i+6] < .05 && a[i+6] < .05); passages++; }
      }
    }
  }
  // Les copies faites PAR LE TEST utilisent le constructeur instrumenté.
  assert.equal(vm.allocations(), n + 20); assert.ok(passages > 0); verifier(p);
});

test('déterminisme inter-VM, options intactes et indépendance', () => {
  const a = charger(), b = charger(), hashes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ graine, nombre: 512, oeil: Object.freeze({ x: 12, y: 2, z: -5 }) });
    const p = a.creer(o), q = b.creer(o);
    for (let i = 0; i < 10; i++) {
      const v = Object.freeze({ vx: i, vz: -12, rafales: .8 });
      const oeil = Object.freeze({ x: 12 + i, y: 2, z: -5 });
      assert.equal(empreinte(p.pas(.04, v, oeil)), empreinte(q.pas(.04, v, oeil)));
    }
    hashes.add(empreinte(q.instances)); p.instances[0] = 123;
    assert.notEqual(q.instances[0], 123); verifier(q);
  }
  assert.equal(hashes.size, graines.length);
});

test('intensité nulle, entrées hors domaine et neutralité saisonnière', () => {
  const { creer } = charger(), p = creer({ nombre: 100, pluie: 0 });
  assert.ok(p.instances.every((v,i) => i % 8 !== 6 || v === 0));
  p.pas(NaN, { vx: NaN, vz: Infinity, rafales: NaN }, { x: Infinity, y: NaN, z: -Infinity }, { vx: NaN }, 1);
  verifier(p); assert.ok(p.instances.some((v,i) => i % 8 === 6 && v > 0));
  p.pas(1e300, { vx: 1e300, vz: -1e300 }, { x: 1e300, y: -1e300, z: 1e300 }); verifier(p);
  const h = empreinte(creer({ nombre: 100 }).instances);
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) assert.equal(empreinte(creer({ nombre: 100, saison }).instances), h);
});
