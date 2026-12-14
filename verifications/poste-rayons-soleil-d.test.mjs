import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rayons-soleil-d.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/rayons-soleil-d.js' });
const empreinte = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const soleil = Object.freeze([-.78, .245, -.576]);
const camera = Object.freeze({ pos: Object.freeze([5.50711, .72017, 2.07289]), yaw: -1.30062185, fov: 35 });
const graines = [0, 1, 46, -17, 20261214, 0xffffffff, 'automne', ''];
const copier = v => JSON.parse(JSON.stringify(v));
function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math), BITUME: { poste: { temoin } },
    Date: interdit('Date'), fetch: interdit('fetch'), Image: interdit('Image'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    XMLHttpRequest: interdit('XMLHttpRequest'), WebSocket: interdit('WebSocket'), require: interdit('require')
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  return { contexte, effet: contexte.BITUME.poste['rayons-soleil-d'] };
}
function verifier(nappes, s, sol = 0) {
  assert.equal(nappes.length, 14);
  const norme = s && Math.hypot(...s);
  for (const n of nappes) {
    assert.deepEqual(Object.keys(n).sort(), ['direction', 'largeur', 'longueur', 'opacite', 'position']);
    assert.equal(n.position.length, 3);
    assert.equal(n.direction.length, 3);
    assert.ok([...n.position, ...n.direction, n.longueur, n.largeur, n.opacite].every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...n.direction) - 1) < 1e-12);
    if (norme) for (let k = 0; k < 3; k++) assert.ok(Math.abs(n.direction[k] + s[k] / norme) < 1e-12);
    assert.ok(n.position[1] >= sol + 8.8 && n.position[1] <= sol + 15.01);
    assert.ok(n.longueur > 0 && n.longueur <= 59);
    assert.ok(n.largeur >= .65 && n.largeur <= 4.10);
    assert.ok(n.opacite >= 0 && n.opacite <= .24);
    assert.ok(n.position[1] + n.direction[1] * n.longueur >= sol + .35 - 1e-8);
  }
}

test('rayons : module autonome, contrat et taille', () => {
  const { contexte, effet } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['rayons-soleil-d', 'temoin']);
  assert.equal(typeof effet.calculer, 'function');
  assert.equal(typeof effet.creer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source.replace(/\/\/[^\r\n]*/g, ''), /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|Date)\b|\bMath\s*\.\s*random\b/);
  verifier(effet.calculer(), soleil);
});

test('rayons : 14 nappes, cotes, direction physique et opacités non uniformes', () => {
  const { effet } = charger();
  for (const graine of graines) {
    const nappes = effet.calculer({ soleil, camera, graine, temps: 4.2 });
    verifier(nappes, soleil);
    assert.ok(new Set(nappes.map(n => n.opacite.toFixed(5))).size >= 10);
    assert.ok(nappes.filter(n => n.opacite > .005).length >= 10);
    assert.equal(new Set(nappes.map(n => n.position.join(','))).size, 14);
  }
});

test('rayons : déterminisme intercalé, nouvelles VM et graines distinctes', () => {
  const a = charger().effet, b = charger().effet;
  const variantes = new Set();
  for (const graine of graines) {
    const o = Object.freeze({ soleil, camera, graine, temps: 31.7 });
    const h = empreinte(a.calculer(o)); variantes.add(h);
    a.calculer({ soleil: [1, -.2, 0], camera: [1000, 4, 800], temps: 900 });
    assert.equal(empreinte(a.calculer(o)), h);
    assert.equal(empreinte(b.calculer(o)), h);
  }
  assert.equal(variantes.size, graines.length);
});

test('rayons : pool et vecteurs stables, instances indépendantes', () => {
  const { effet } = charger();
  const a = effet.creer(), b = effet.creer();
  const options = { soleil, camera, graine: 46, temps: 0 };
  const nappes = a.calculer(options), objets = nappes.slice();
  const positions = objets.map(n => n.position), directions = objets.map(n => n.direction);
  const autre = b.calculer(options), h = empreinte(autre);
  for (let j = 0; j < 1000; j++) {
    const v = a.calculer({ soleil, camera, graine: j, temps: j / 60 });
    assert.equal(v, nappes);
    for (let i = 0; i < 14; i++) {
      assert.equal(v[i], objets[i]); assert.equal(v[i].position, positions[i]); assert.equal(v[i].direction, directions[i]);
    }
  }
  assert.equal(empreinte(autre), h);
  assert.notEqual(nappes, autre);
});

test('rayons : crépuscule continu, obscurité et zénith', () => {
  const { effet } = charger();
  for (const s of [[-1, .045, -.6], [1, 0, 0], [1, -.1, 0], [0, 1, 0], [0, -1, 0]]) {
    const n = effet.calculer({ soleil: s, camera }); verifier(n, s);
    if (s[1] <= 0 || s[1] === 1) assert.ok(n.every(v => v.opacite === 0));
    else assert.ok(n.some(v => v.opacite > 0));
  }
  const a = copier(effet.calculer({ soleil, camera, temps: 100 }));
  const b = effet.calculer({ soleil, camera, temps: 100.1 });
  for (let i = 0; i < 14; i++) {
    assert.ok(Math.abs(a[i].opacite - b[i].opacite) < .003);
    assert.equal(a[i].position.join(','), b[i].position.join(','));
  }
});

test('rayons : ancrage dans le monde, recyclage invisible et altitude du sol', () => {
  const { effet } = charger();
  let ancien;
  for (let x = -120; x <= 120; x += .25) {
    const n = copier(effet.calculer({ soleil, camera: { pos: [x, 1, 0], altitudeSol: 123 }, temps: 0 }));
    verifier(n, soleil, 123);
    if (ancien) for (let i = 0; i < 14; i++) {
      if (n[i].position.join(',') !== ancien[i].position.join(',')) {
        assert.ok(n[i].opacite < .001 && ancien[i].opacite < .001, 'recyclage sans saut visible');
      }
      assert.ok(Math.abs(n[i].opacite - ancien[i].opacite) < .015, 'fondu spatial continu');
    }
    ancien = n;
  }
});

test('rayons : options absentes ou extrêmes, aucun NaN ni infini', () => {
  const { effet } = charger();
  const defaut = empreinte(effet.calculer());
  for (const o of [null, {}, false, { soleil: [NaN, Infinity, -Infinity], camera: [NaN, NaN, NaN], graine: NaN, temps: Infinity }, { soleil: [0, 0, 0] }]) {
    verifier(effet.calculer(o)); assert.equal(empreinte(effet.calculer(o)), defaut);
  }
  for (const o of [{ soleil: [1e308, 1e308, -1e308], camera: { pos: [1e308, -1e308, -1e308] }, temps: 1e308 },
    { soleil: [1e-308, 1e-308, -1e-308], camera: { x: 2, z: 3 } },
    { soleil: { sunDirection: soleil }, camera: { position: camera.pos } }]) verifier(effet.calculer(o));
});
