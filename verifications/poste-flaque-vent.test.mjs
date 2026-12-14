import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/flaque-vent.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/flaque-vent.js' });
function charger() {
  const interdit = () => { throw new Error('Dépendance interdite'); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ Math: Object.freeze(math),
    BITUME: { poste: { temoin }, temoin }, Date: interdit, fetch: interdit,
    Image: interdit, document: interdit, require: interdit, XMLHttpRequest: interdit,
    performance: Object.freeze({ now: interdit }), crypto: Object.freeze({ getRandomValues: interdit })
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['flaque-vent', 'temoin']);
  return contexte.BITUME.poste['flaque-vent'];
}
const f = charger();
const champs = [
  { vent: 0, pluie: 0 }, { vent: .35, direction: -1.7, pluie: 0 },
  { vent: 1, direction: 2.4, pluie: 0 }, { vent: 0, pluie: 1 },
  { vent: .82, direction: .4, pluie: .76 }, { vent: .1, direction: 12, pluie: .21 }
].map(Object.freeze);
const proche = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} / ${b}`);
function mesurer(x, z, t, o, eps = 1e-5) {
  const h = f.hauteur(x, z, t, o), p = f.pente(x, z, t, o);
  assert.ok([h, p.dx, p.dz].every(Number.isFinite));
  assert.equal(h, p.hauteur);
  assert.equal(p.dx, f.penteX(x, z, t, o));
  assert.equal(p.dz, f.penteZ(x, z, t, o));
  proche(p.dx, (f.hauteur(x + eps, z, t, o) - f.hauteur(x - eps, z, t, o)) / (2 * eps), 3e-6, 'dx');
  proche(p.dz, (f.hauteur(x, z + eps, t, o) - f.hauteur(x, z - eps, t, o)) / (2 * eps), 3e-6, 'dz');
  assert.ok(Math.abs(h) < .008, 'rides millimétriques');
  assert.ok(Math.hypot(p.dx, p.dz) < .8, 'pente bornée');
  // Normale de l'eau : (-dh/dx, 1, -dh/dz), unitaire et orientée vers le haut.
  const l = Math.hypot(p.dx, 1, p.dz);
  proche(Math.hypot(p.dx / l, 1 / l, p.dz / l), 1, 1e-12, 'normale');
  assert.ok(1 / l > 0);
}
test('enveloppe autonome, taille et options invalides', () => {
  assert.ok(Buffer.byteLength(source) <= 14000);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:Date|document|window|fetch|Image|XMLHttpRequest|require|WebSocket)\b|\bMath\s*\.\s*random|\bimport\s*\(/);
  for (const o of [undefined, null, {}, { vent: NaN, pluie: Infinity, direction: NaN }]) {
    assert.equal(f.hauteur(1, -1, 2, o), 0);
    assert.equal(f.penteX(1, -1, 2, o), 0);
  }
  for (const x of [NaN, Infinity, -Infinity, Number.MAX_VALUE]) {
    assert.equal(f.hauteur(x, 0, 0, champs[4]), 0);
    assert.equal(f.hauteur(0, x, 0, champs[4]), 0);
    assert.equal(f.hauteur(0, 0, x, champs[4]), 0);
  }
});
test('dérivées spatiales exactes, amplitude et normales sur six climats', () => {
  for (const o of champs) for (let i = 0; i < 360; i++) {
    mesurer(Math.sin(i * 1.37) * 13, Math.cos(i * .83) * 17, i * .173 - 20, o);
  }
});
test('continuité aux frontières du hachage, aux changements de goutte et à t négatif', () => {
  const o = champs[3], eps = 1e-7;
  for (let i = -10; i <= 10; i++) for (let j = -5; j <= 5; j++) {
    const x = i * .44, z = j * .44 + .123, t = i * .37 - j * .53;
    mesurer(x, z, t, o);
    mesurer(z, x, t, o);
    for (const [a, b] of [[f.pente(x - eps, z, t, o), f.pente(x + eps, z, t, o)],
      [f.pente(z, x - eps, t, o), f.pente(z, x + eps, t, o)]]) {
      proche(a.hauteur, b.hauteur, 1e-6, 'joint spatial h');
      proche(a.dx, b.dx, 1e-4, 'joint spatial dx');
      proche(a.dz, b.dz, 1e-4, 'joint spatial dz');
    }
  }
  // Cellule (0,0) : phase 0, période 1,13 s, nouvelle position à chaque cycle.
  for (let n = -3; n <= 3; n++) for (let i = 0; i < 30; i++) {
    const x = .02 + (i % 6) * .075, z = .02 + Math.floor(i / 6) * .09, t = n * 1.13;
    const a = f.pente(x, z, t - eps, o), b = f.pente(x, z, t + eps, o);
    proche(a.hauteur, b.hauteur, 1e-6, 'joint temporel h');
    proche(a.dx, b.dx, 1e-4, 'joint temporel dx');
    proche(a.dz, b.dz, 1e-4, 'joint temporel dz');
  }
});
test('direction, propagation et activité distincte de pluie et vent', () => {
  const a = { vent: 1, pluie: 0, direction: 0 }, b = { ...a, direction: Math.PI / 2 };
  let energieVent = 0, energiePluie = 0, evolution = 0;
  for (let i = 0; i < 180; i++) {
    const x = i * .073 - 6, z = Math.sin(i) * 2, t = i * .053;
    const p = f.pente(x, z, t, a), q = f.pente(-z, x, t, b);
    proche(p.hauteur, q.hauteur, 1e-12, 'rotation du champ');
    proche(p.dx, q.dz, 1e-11, 'rotation dx');
    proche(p.dz, -q.dx, 1e-11, 'rotation dz');
    energieVent += p.hauteur ** 2;
    energiePluie += f.hauteur(x, z, t, champs[3]) ** 2;
    evolution += Math.abs(p.hauteur - f.hauteur(x, z, t + .13, a));
  }
  assert.ok(energieVent > 1e-7 && energiePluie > 1e-8 && evolution > .005);
});
test('déterminisme, indépendance des instances et sortie réutilisable', () => {
  const o = champs[4], a = f.creer(o), b = charger().creer(o);
  const sortie = { hauteur: 0, dx: 0, dz: 0 };
  const mem = a.evaluer(2, 1, 3), valeurs = { ...mem };
  assert.equal(a.evaluer(-1, 4, 6), mem);
  assert.equal(a.pente(2, 1, 3), mem);
  assert.deepEqual({ ...mem }, valeurs);
  assert.deepEqual({ ...b.evaluer(2, 1, 3) }, valeurs);
  assert.notEqual(b.evaluer(2, 1, 3), mem);
  assert.equal(f.pente(2, 1, 3, o, sortie), sortie);
  assert.deepEqual(sortie, valeurs);
  assert.notEqual(f.pente(2, 1, 3, o), f.pente(2, 1, 3, o));
  for (let i = 0; i < 12000; i++) {
    assert.equal(a.evaluer(i * .013, -i * .027, i * .02, champs[i % champs.length]), mem);
    assert.ok(Number.isFinite(mem.hauteur + mem.dx + mem.dz));
  }
  assert.deepEqual({ ...a.evaluer(2, 1, 3) }, valeurs);
});
