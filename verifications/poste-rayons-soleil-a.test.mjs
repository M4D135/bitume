import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rayons-soleil-a.js', import.meta.url), 'utf8');
const contexte = vm.createContext({});
vm.runInContext(source, contexte);
const poste = contexte.BITUME.poste['rayons-soleil-a'];
const oeil = [5.50711, .72017, 2.07289];
const soleil = [-.75, .22, -.65];
const options = { soleil, camera: oeil, graine: 46, temps: 0 };
const copie = v => JSON.parse(JSON.stringify(v));
const proche = (a, b, e = 1e-10) => assert.ok(Math.abs(a - b) < e, a + ' != ' + b);
const calculer = poste.calculer;

test('registre autonome, taille et interface du poste', () => {
  assert.equal(typeof poste.creer, 'function');
  assert.equal(typeof calculer, 'function');
  assert.ok(Buffer.byteLength(source) <= 14000);
  assert.doesNotMatch(source, /Math\.random|Date\.now|performance\.now|\bdocument\b|\bfetch\s*\(/);
});

test('14 nappes, unités monde, soleil vers le sol, bornes et variabilité', () => {
  const r = calculer(options);
  assert.equal(r.length, 14);
  const n = Math.hypot(...soleil);
  for (const v of r) {
    assert.deepEqual(Object.keys(v).sort(), ['direction', 'largeur', 'longueur', 'opacite', 'position']);
    assert.equal(v.position.length, 3);
    assert.equal(v.direction.length, 3);
    assert.ok([...v.position, ...v.direction, v.longueur, v.largeur, v.opacite].every(Number.isFinite));
    proche(Math.hypot(...v.direction), 1);
    v.direction.forEach((a, i) => proche(a, -soleil[i] / n));
    assert.ok(v.position[1] > 4 && v.position[1] < 30);
    assert.ok(v.longueur > 10 && v.longueur < 75);
    assert.ok(v.largeur > .3 && v.largeur < 2.2);
    assert.ok(v.position[1] + v.direction[1] * v.longueur >= .21999);
    assert.ok(v.opacite > 0 && v.opacite <= .18);
  }
  assert.equal(new Set(r.map(v => v.opacite)).size, 14);
  assert.equal(new Set(r.map(v => v.position.join(','))).size, 14);
});

test('cadrage maquette 01 : trois rais principaux en diagonale haut-droite', () => {
  const a = -1.30062185, b = -.00326737;
  const F = [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)];
  const R = [Math.cos(a), 0, Math.sin(a)];
  const U = [-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)];
  const dot = (v, w) => v.reduce((s, x, i) => s + x * w[i], 0);
  const focal = 470.5 / Math.tan(35 * Math.PI / 360);
  function proj(p) {
    const v = p.map((x, i) => x - oeil[i]), d = dot(v, F);
    assert.ok(d > 0);
    return [836 + focal * dot(v, R) / d, 470.5 - focal * dot(v, U) / d];
  }
  const r = calculer(options);
  for (const v of r.slice(0, 3)) {
    const [x, y] = proj(v.position);
    const [ex, ey] = proj(v.position.map((p, i) => p + v.direction[i] * v.longueur));
    assert.ok(x > 1400 && x < 1540 && y > 115 && y < 200);
    assert.ok(ex > 1040 && ex < 1330 && ey > 330 && ey < 440);
    assert.ok(Math.atan2(ey - y, x - ex) > .4 && Math.atan2(ey - y, x - ex) < 1.1);
  }
  assert.ok(Math.min(...r.slice(0, 3).map(v => v.opacite)) > Math.max(...r.slice(3).map(v => v.opacite)));
});

test('même graine, même instant, sans dépendance à l’ordre des appels', () => {
  const debut = copie(calculer(options));
  assert.notDeepEqual(copie(calculer({ ...options, graine: 47 })), debut);
  calculer({ ...options, temps: 1e12, camera: [1000, 0, 1000] });
  assert.deepEqual(copie(calculer(options)), debut);
  assert.deepEqual(copie(poste.creer().calculer(options)), debut);
  const immuables = Object.freeze({ soleil: Object.freeze([...soleil]), camera: Object.freeze([...oeil]), graine: 46, temps: 0 });
  assert.deepEqual(copie(calculer(immuables)), debut);
});

test('aucun nouvel objet de résultat par image et instances indépendantes', () => {
  const a = poste.creer(), b = poste.creer();
  const r = a.calculer(options), objets = [...r], points = r.map(v => v.position), axes = r.map(v => v.direction);
  const snapshot = copie(r), autre = b.calculer({ ...options, graine: 77 });
  assert.notEqual(autre, r);
  assert.deepEqual(copie(r), snapshot);
  for (let i = 0; i < 120; i++) {
    assert.equal(a.calculer({ ...options, temps: i / 60 }), r);
    for (let j = 0; j < r.length; j++) {
      assert.equal(r[j], objets[j]);
      assert.equal(r[j].position, points[j]);
      assert.equal(r[j].direction, axes[j]);
    }
  }
});

test('ancrage indépendant de la caméra, transmission lente et boucle continue', () => {
  const a = copie(calculer(options));
  const b = copie(calculer({ ...options, camera: { x: 10, y: 1, z: 15 }, temps: 1 / 60 }));
  for (let i = 0; i < a.length; i++) {
    assert.deepEqual(a[i].position, b[i].position);
    assert.deepEqual(a[i].direction, b[i].direction);
    assert.equal(a[i].longueur, b[i].longueur);
    assert.equal(a[i].largeur, b[i].largeur);
  }
  const c = copie(calculer({ ...options, temps: 1 / 60 }));
  assert.ok(c.some((v, i) => v.opacite !== a[i].opacite));
  c.forEach((v, i) => assert.ok(Math.abs(v.opacite - a[i].opacite) < .001));
  const d = calculer({ ...options, temps: 240 });
  d.forEach((v, i) => proche(v.opacite, a[i].opacite));
});

test('nuit, soleil vertical, caméra distante et entrées dégradées', () => {
  for (const s of [[0, -1, 0], [1, 0, 0], [0, 1, 0]]) {
    assert.ok(calculer({ ...options, soleil: s }).every(v => v.opacite === 0));
  }
  assert.ok(calculer({ ...options, camera: [1e6, 0, 0] }).every(v => v.opacite === 0));
  for (const o of [undefined, null, {}, { soleil: [0, 0, 0], camera: [NaN, Infinity, -Infinity] }, { soleil: [1e308, 1e308, 1e308], temps: 1e308 }, { soleil: { x: 1, y: .2, z: 1 }, camera: { position: oeil }, graine: 'automne' }]) {
    const r = calculer(o);
    assert.equal(r.length, 14);
    for (const v of r) {
      assert.ok([...v.position, ...v.direction, v.longueur, v.largeur, v.opacite].every(Number.isFinite));
      proche(Math.hypot(...v.direction), 1);
      assert.ok(v.longueur > 0 && v.largeur > 0 && v.opacite >= 0 && v.opacite <= .18);
    }
  }
});
