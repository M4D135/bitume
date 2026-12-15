// La cuve ferme l'habitacle : aucun rayon de l'œil passant par l'ouverture ne doit sortir de la voiture.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c = vm.createContext({});
for (const n of ['coque', 'cuve', 'cadrans']) vm.runInContext(fs.readFileSync(new URL(`../src/poste/${n}.js`, import.meta.url), 'utf8'), c);
const P = c.BITUME.poste, faces = noms => noms.flatMap(n => P[n].creer({}).flatMap(p => p.tri.map(t => t.slice(0, 3))));
const tri = faces(['coque', 'cuve', 'cadrans']), sansCuve = faces(['coque', 'cadrans']), sous = (a, b) => a.map((v, i) => v - b[i]);
const OEIL = [-.61, .779, 0];
function touche(d, liste, limite = Infinity) {
  for (const [a, b, e] of liste) {
    const u = b.map((v, i) => v - a[i]), w = e.map((v, i) => v - a[i]);
    const p = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]], det = u[0] * p[0] + u[1] * p[1] + u[2] * p[2];
    if (Math.abs(det) < 1e-12) continue;
    const s = OEIL.map((v, i) => v - a[i]), f = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
    if (f < -1e-9 || f > 1 + 1e-9) continue;
    const q = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]], g = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
    if (g < -1e-9 || f + g > 1 + 1e-9) continue;   // une arête commune appartient aux deux faces
    const distance = (w[0] * q[0] + w[1] * q[1] + w[2] * q[2]) / det;
    if (distance > .01 && distance <= limite) return true;
  }
  return false;
}
// Points visés : le plan de l'ouverture, à hauteur des bords de la coque, du bord bas de l'image jusque sous la planche.
function trous(liste) {
  const r = [];
  for (let x = .0; x <= 1.15; x += .05) for (let z = -.225; z <= .2251; z += .0125) if (!touche(sous([x, .50, z], OEIL), liste)) r.push(x.toFixed(2) + ' ' + z.toFixed(3));
  return r;
}
test('par l\'ouverture du cockpit, chaque rayon de l\'œil rencontre la voiture, jamais la route', () => {
  assert.deepEqual(trous(tri), []);
  assert(trous(sansCuve).length > 50, 'le contrôle doit voir le trou quand la cuve manque');
});
test('les quatre coupelles des retours peints restent devant le doublage', () => {
  const doublage = faces(['cuve']);
  const panneau = P.coque.creer().find(p => p.nom === 'coque-retour-laque');
  assert.equal(panneau.mat, 17.125);
  const retours = panneau.tri.map(t => t.slice(0, 3));
  for (const [x, y, z] of [[.4763,.4964,-.235],[.3266,.5009,-.235],[.4997,.4845,.235],[.2967,.5009,.235]]) {
    const d = sous([x,y,z], OEIL);
    assert.ok(touche(d, retours, 1.00001), 'tôle manquante sous la fixation');
    assert.equal(touche(d, doublage, 1), false, 'le doublage recouvre la fixation');
  }
});
test('la cuve reste légère et dans la largeur de la coque', () => {
  const pieces = P.cuve.creer({}), n = pieces.reduce((s, p) => s + p.tri.length, 0);
  assert(n < 400, 'triangles : ' + n);
  for (const p of pieces) for (const t of p.tri) for (const v of t) assert(v.every(Number.isFinite));
  for (const p of pieces) for (const t of p.tri) { assert.equal(t.length, 6, 'trois sommets, trois normales'); for (const v of t.slice(0, 3)) assert(Math.abs(v[2]) <= .2625); }
});
