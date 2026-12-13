// BITUME — contrat de la planche et des cadrans procéduraux.
// node verifications/poste-cadrans.test.mjs
// Réception : trois rendus Blender, deux corrections visuelles ; matières approchées.
// L'identité des pixels et l'assemblage FERRO/Metal restent à qualifier.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/poste/cadrans.js', import.meta.url), 'utf8');
const maths = Object.create(Math);
maths.random = () => { throw new Error('La géométrie ne doit pas dépendre de Math.random'); };
const contexte = { Math: maths, BITUME: {} };
runInNewContext(source, contexte, { filename: 'src/poste/cadrans.js', timeout: 5000 });
const api = contexte.BITUME.poste?.cadrans;
assert.equal(typeof api?.creer, 'function', 'API B.poste.cadrans.creer');
const pieces = api.creer();
const moins = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const proche = (valeur, cible, marge, message) => assert.ok(Math.abs(valeur - cible) <= marge, `${message} : ${valeur}, attendu ${cible} ± ${marge}`);
const vecteur = (v, message) => assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), message);
const points = p => p.tri.flatMap(t => t.slice(0, 3));
function projeter([x, y, z]) {
  const X = x + 0.61, Y = y - 0.779, p = 0.02245;
  const d = X * Math.cos(p) + Y * Math.sin(p);
  assert.ok(d > 0, 'Un sommet est derrière la caméra');
  return [840 + 1314 * z / d, 470.5 - 1314 * (-X * Math.sin(p) + Y * Math.cos(p)) / d];
}
function bornes2(pts) {
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const p of pts) for (let k = 0; k < 2; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  return { centre: lo.map((v, k) => (v + hi[k]) / 2), rayon: lo.map((v, k) => (hi[k] - v) / 2) };
}

assert.ok(Array.isArray(pieces) && pieces.length > 0, 'Liste de pièces non vide');
const noms = new Set(), materiaux = new Set([16, 1.125, 1.25, 7.25, 7.375, 28.125, 29.125, 7]);
let triangles = 0;
for (const piece of pieces) {
  assert.ok(typeof piece.nom === 'string' && piece.nom.length && !noms.has(piece.nom), 'Noms uniques et explicites');
  noms.add(piece.nom);
  assert.ok(typeof piece.groupe === 'string' && piece.groupe.length, `Groupe de ${piece.nom}`);
  assert.ok(materiaux.has(piece.mat), `Matière autorisée de ${piece.nom}`);
  vecteur(piece.couleur, `Couleur linéaire de ${piece.nom}`);
  assert.ok(piece.couleur.every(v => v >= 0 && v <= 1), `Réflectance dans [0,1] : ${piece.nom}`);
  assert.ok(Array.isArray(piece.tri) && piece.tri.length, `Maillage non vide : ${piece.nom}`);
  triangles += piece.tri.length;
  for (const [i, t] of piece.tri.entries()) {
    assert.ok(Array.isArray(t) && t.length === 6, `Triangle [A,B,C,nA,nB,nC] : ${piece.nom}/${i}`);
    t.forEach(v => vecteur(v, `Pas de NaN/Inf : ${piece.nom}/${i}`));
    const face = cross(moins(t[1], t[0]), moins(t[2], t[0]));
    const aireDouble = Math.hypot(...face);
    assert.ok(aireDouble > 1e-14, `Triangle non dégénéré : ${piece.nom}/${i}`);
    for (const n of t.slice(3)) {
      proche(Math.hypot(...n), 1, 1e-6, `Normale unitaire : ${piece.nom}/${i}`);
      assert.ok(dot(face, n) / aireDouble > 0, `Orientation face/normale : ${piece.nom}/${i}`);
    }
  }
  if (/lunette|boitier|rehaut|moyeu|aiguille|cuvette|tete|planche-grain/.test(piece.nom)) {
    const volume = piece.tri.reduce((s, t) => s + dot(t[0], cross(t[1], t[2])) / 6, 0);
    assert.ok(volume > 0, `Volume orienté vers l'extérieur : ${piece.nom}`);
  }
}
assert.ok(triangles <= 16000, `Budget : ${triangles}/16000 triangles`);

// Les cibles sont celles de la référence 1672×941, indépendantes des constantes du module.
const cibles = [
  { id: 'tours', groupe: 'aiguille-tours', centre: [844, 788], rayon: 59 },
  { id: 'eau', groupe: 'aiguille-eau', centre: [752, 790], rayon: 27 },
  { id: 'huile', groupe: 'aiguille-huile', centre: [932, 789], rayon: 25 }
];
const mesures = [];
for (const cible of cibles) {
  const lunette = pieces.find(p => p.nom === `${cible.id}-lunette`);
  assert.ok(lunette, `Lunette ${cible.id}`);
  const b = bornes2(points(lunette).map(projeter));
  const ecartCentre = Math.hypot(...moins(b.centre, cible.centre));
  assert.ok(ecartCentre <= 3, `Centre ${cible.id} : écart ${ecartCentre} px`);
  for (let k = 0; k < 2; k++) proche(b.rayon[k], cible.rayon, 3, `Rayon ${cible.id}, axe ${k}`);
  const pivot = api.pivots?.[cible.groupe];
  assert.ok(pivot, `Pivot publié de ${cible.groupe}`);
  vecteur(pivot.centre, `Centre pivot ${cible.groupe}`);
  vecteur(pivot.axe, `Axe pivot ${cible.groupe}`);
  proche(Math.hypot(...pivot.axe), 1, 1e-6, `Axe unitaire ${cible.groupe}`);
  assert.ok(Number.isFinite(pivot.angleMin) && Number.isFinite(pivot.angleMax) && pivot.angleMin < pivot.angleMax, `Course angulaire ${cible.groupe}`);
  assert.ok(Math.hypot(...moins(projeter(pivot.centre), cible.centre)) <= 3, `Ancrage projeté ${cible.groupe}`);
  const aiguille = pieces.filter(p => p.groupe === cible.groupe);
  assert.ok(aiguille.length > 0, `Aiguille séparée ${cible.groupe}`);
  const sommet = aiguille.flatMap(points).reduce((a, b) => Math.hypot(...moins(a, pivot.centre)) >= Math.hypot(...moins(b, pivot.centre)) ? a : b);
  const delta = moins(projeter(sommet), projeter(pivot.centre));
  assert.ok(delta[1] < -cible.rayon * 0.4 && Math.abs(delta[0]) < 3, `Aiguille de repos vers le haut : ${cible.groupe}`);
  // Rodrigues : le régime croissant doit balayer de gauche à droite.
  const r = moins(sommet, pivot.centre), n = pivot.axe;
  const tourner = angle => pivot.centre.map((v, k) => v + r[k] * Math.cos(angle) + cross(n, r)[k] * Math.sin(angle) + n[k] * dot(n, r) * (1 - Math.cos(angle)));
  assert.ok(projeter(tourner(pivot.angleMin))[0] < projeter(tourner(pivot.angleMax))[0], `Sens de rotation ${cible.groupe}`);
  mesures.push(`${cible.id} : centre Δ${ecartCentre.toFixed(3)} px, rayon Δ${Math.max(...b.rayon.map(r => Math.abs(r - cible.rayon))).toFixed(3)} px`);
}
proche(api.pivots['aiguille-tours'].angleMin, -2.36, 1e-12, '0 tr/min');
proche(api.pivots['aiguille-tours'].angleMax, 2.36, 1e-12, '13000 tr/min');
assert.equal(JSON.stringify(api.creer({})), JSON.stringify(pieces), 'Construction déterministe sans navigateur');
const avant = JSON.stringify(api.pivots);
api.creer();
assert.equal(JSON.stringify(api.pivots), avant, 'Les pivots ne dérivent pas au fil des créations');
console.log(`poste-cadrans : ${pieces.length} pièces, ${triangles}/16000 triangles ; ${mesures.join(' ; ')} — contrôles réussis`);
