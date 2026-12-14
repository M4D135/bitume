// BITUME — contrat de la planche et des cadrans procéduraux.
// node verifications/poste-cadrans.test.mjs
// Contours relevés dans la référence 1672 × 941, indépendamment du module.
// Le rendu des matières et l'assemblage FERRO/Metal restent à qualifier.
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

function enveloppeConvexe(pts) {
  const tries = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const uniques = tries.filter((p, i) => !i || p[0] !== tries[i - 1][0] || p[1] !== tries[i - 1][1]);
  const orientation = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const demi = suite => {
    const bord = [];
    for (const p of suite) {
      while (bord.length >= 2 && orientation(bord.at(-2), bord.at(-1), p) <= 0) bord.pop();
      bord.push(p);
    }
    return bord.slice(0, -1);
  };
  return [...demi(uniques), ...demi(uniques.slice().reverse())];
}
function distanceContour(point, contour) {
  assert.ok(contour.length >= 3, 'Enveloppe projetée non dégénérée');
  // Distance aux segments du bord : un point intérieur n'a pas une distance nulle.
  return Math.min(...contour.map((a, i) => {
    const b = contour[(i + 1) % contour.length], ab = moins(b, a), ap = moins(point, a);
    const t = Math.max(0, Math.min(1, dot(ap, ab) / dot(ab, ab)));
    return Math.hypot(...point.map((v, k) => v - a[k] - t * ab[k]));
  }));
}
function couperTriangle(t, z) {
  const section = [];
  for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], dz = b[2] - a[2];
    if (Math.abs(dz) < 1e-12) {
      if (Math.abs(z - a[2]) < 1e-9) section.push(a, b);
    } else {
      const u = (z - a[2]) / dz;
      if (u >= -1e-9 && u <= 1 + 1e-9) section.push(a.map((v, k) => v + u * (b[k] - v)));
    }
  }
  return section;
}
function trancheVerticale(triangles, z) {
  const intervalles = [];
  for (const t of triangles) {
    const face = cross(moins(t[1], t[0]), moins(t[2], t[0]));
    if (face[0] / Math.hypot(...face) >= -0.5) continue;
    const section = couperTriangle(t, z);
    if (section.length >= 2) {
      const ys = section.map(p => p[1]);
      intervalles.push([Math.min(...ys), Math.max(...ys)]);
    }
  }
  return intervalles.sort((a, b) => a[0] - b[0]);
}
function verifierContinuite(intervalles, bas, haut, message) {
  let couvert = bas;
  for (const [debut, fin] of intervalles) {
    if (fin < couvert) continue;
    if (debut > couvert + 1e-6) break;
    couvert = Math.max(couvert, fin);
    if (couvert >= haut) return;
  }
  assert.fail(message + ' : surface interrompue à y = ' + couvert.toFixed(6) + ', attendue jusqu\'à ' + haut);
}

const planche = pieces.find(p => p.nom === 'planche-grain');
assert.ok(planche, 'Planche peinte');
[0.022, 0.020, 0.018].forEach((canal, k) => assert.equal(planche.couleur[k], canal, 'Couleur de base exacte, canal ' + k));
const minY = Math.min(...points(planche).map(p => p[1]));
proche(minY, 0.36, 0.001, 'Cote basse de la planche');
// Les coupes traversent réellement des triangles avant, et pas seulement une boîte englobante.
for (const z of [-0.04, 0, 0.04]) {
  verifierContinuite(trancheVerticale(planche.tri, z), 0.375, 0.445, 'Continuité sous y = 0.43, z = ' + z);
}
const facesAvant = planche.tri.map(t => {
  const n = cross(moins(t[1], t[0]), moins(t[2], t[0])), aire = Math.hypot(...n);
  return { triangle: t, aire, normale: n.map(v => v / aire) };
}).filter(f => f.normale[0] < -0.5).sort((a, b) => b.aire - a.aire);
assert.ok(facesAvant.length, 'Surface avant de la planche');
const faceAvant = facesAvant[0];
const bordBas = planche.tri.filter(t => t.slice(0, 3).every(p => p[1] < 0.38) && t.slice(0, 3).some(p => Math.abs(p[2]) < 0.06));
assert.ok(bordBas.length, 'Géométrie du bord inférieur');
const normalesBord = bordBas.flatMap(t => t.slice(3));
assert.ok(normalesBord.some(n => dot(n, faceAvant.normale) > 0.85), 'Bord roulé : raccord avant');
assert.ok(normalesBord.some(n => dot(n, faceAvant.normale) < -0.85), 'Bord roulé : raccord arrière');
assert.ok(normalesBord.some(n => Math.abs(dot(n, faceAvant.normale)) < 0.5 && n[1] < -0.5), 'Bord roulé : normale intermédiaire vers le bas');
assert.ok(bordBas.some(t => Math.hypot(...moins(t[3], t[4])) > 1e-4 || Math.hypot(...moins(t[4], t[5])) > 1e-4),
  'Bord roulé : normales variables dans un même triangle');
// Plusieurs directions du profil réel éliminent une boîte aux seules normales lissées.
const directionsBord = [];
for (const t of bordBas) {
  const section = couperTriangle(t, 0);
  for (let i = 0; i < section.length; i++) for (let j = i + 1; j < section.length; j++) {
    const delta = moins(section[j], section[i]), longueur = Math.hypot(...delta);
    if (longueur < 1e-8) continue;
    const direction = delta.map(v => v / longueur);
    if (!directionsBord.some(d => Math.abs(dot(d, direction)) > 0.995)) directionsBord.push(direction);
  }
}
assert.ok(directionsBord.length >= 3, 'Bord roulé : profil géométrique courbe');

const grain = pieces.find(p => p.nom === 'planche-grain-relief');
assert.ok(grain && grain.tri.length, 'Grain géométrique non vide');
const hauteursGrain = points(grain).map(p => dot(moins(p, faceAvant.triangle[0]), faceAvant.normale));
const reliefGrain = Math.max(...hauteursGrain) - Math.min(...hauteursGrain);
assert.ok(reliefGrain > 1e-6 && Math.max(...hauteursGrain) > 1e-6, 'Grain en relief réel au-dessus de la peinture');

// 20 points visibles de limite extérieure, relevés dans l'image originale 1672 × 941.
// Incertitude de lecture : environ 1 px, jusqu'à 1,5 px sur les flancs sombres.
// Le bas central masqué par le moyeu et le contour de planche occulté sont exclus.
const cibles = [
  {
    id: 'tours', groupe: 'aiguille-tours', centre: [844, 789], rayon: 59,
    contour: [
      ['C1', 844, 729], ['C2', 802, 747], ['C3', 784.5, 789], ['C4', 802.5, 830.5],
      ['C5', 885.5, 830.5], ['C6', 903.5, 789], ['C7', 886, 747], ['C8', 814, 737]
    ]
  },
  {
    id: 'eau', groupe: 'aiguille-eau', centre: [752.5, 790], rayon: 27,
    contour: [
      ['G1', 752.5, 763], ['G2', 733.5, 771], ['G3', 726, 790],
      ['G4', 752.5, 817.5], ['G5', 779, 790], ['G6', 771.5, 771]
    ]
  },
  {
    id: 'huile', groupe: 'aiguille-huile', centre: [931, 789], rayon: 25,
    contour: [
      ['D1', 931.5, 762.5], ['D2', 912.5, 770], ['D3', 906.5, 789.5],
      ['D4', 931.5, 815], ['D5', 955.5, 789.5], ['D6', 949.5, 771.5]
    ]
  }
];
const mesures = [], erreurs = [], distancesContours = [];
for (const cible of cibles) {
  const lunette = pieces.find(p => p.nom === cible.id + '-lunette');
  assert.ok(lunette, 'Lunette ' + cible.id);
  assert.ok(Math.min(...lunette.couleur) >= 0.02 && Math.max(...lunette.couleur) < 0.2, 'Aluminium sombre de ' + cible.id);
  const projetes = points(lunette).map(projeter), b = bornes2(projetes), contour = enveloppeConvexe(projetes);
  const ecartCentre = Math.hypot(...moins(b.centre, cible.centre));
  assert.ok(ecartCentre <= 3, 'Centre ' + cible.id + ' : écart ' + ecartCentre + ' px');
  for (let k = 0; k < 2; k++) proche(b.rayon[k], cible.rayon, 3, 'Rayon ' + cible.id + ', axe ' + k);
  const ecarts = cible.contour.map(([repere, x, y]) => {
    const distance = distanceContour([x, y], contour);
    if (distance > 2) erreurs.push('Contour ' + repere + ' (' + cible.id + ') : ' + distance.toFixed(3) + ' px > 2 px');
    distancesContours.push(distance);
    return distance;
  });
  const pivot = api.pivots?.[cible.groupe];
  assert.ok(pivot, 'Pivot publié de ' + cible.groupe);
  vecteur(pivot.centre, 'Centre pivot ' + cible.groupe);
  vecteur(pivot.axe, 'Axe pivot ' + cible.groupe);
  proche(Math.hypot(...pivot.axe), 1, 1e-6, 'Axe unitaire ' + cible.groupe);
  assert.ok(Number.isFinite(pivot.angleMin) && Number.isFinite(pivot.angleMax) && pivot.angleMin < pivot.angleMax, 'Course angulaire ' + cible.groupe);
  assert.ok(Math.hypot(...moins(projeter(pivot.centre), cible.centre)) <= 3, 'Ancrage projeté ' + cible.groupe);
  const aiguille = pieces.filter(p => p.groupe === cible.groupe);
  assert.ok(aiguille.length > 0, 'Aiguille séparée ' + cible.groupe);
  const bras = pieces.find(p => p.nom === cible.id + '-aiguille');
  assert.ok(bras && bras.groupe === cible.groupe, 'Bras orange dans son groupe ' + cible.groupe);
  assert.ok(bras.couleur[0] > bras.couleur[1] && bras.couleur[1] > bras.couleur[2], 'Aiguille orange : r > g > b, ' + cible.id);
  const sommet = aiguille.flatMap(points).reduce((a, b) => Math.hypot(...moins(a, pivot.centre)) >= Math.hypot(...moins(b, pivot.centre)) ? a : b);
  const delta = moins(projeter(sommet), projeter(pivot.centre));
  assert.ok(delta[1] < -cible.rayon * 0.4 && Math.abs(delta[0]) < 3, 'Aiguille de repos vers le haut : ' + cible.groupe);
  // Rodrigues : le régime croissant doit balayer de gauche à droite.
  const r = moins(sommet, pivot.centre), n = pivot.axe;
  const tourner = angle => pivot.centre.map((v, k) => v + r[k] * Math.cos(angle) + cross(n, r)[k] * Math.sin(angle) + n[k] * dot(n, r) * (1 - Math.cos(angle)));
  assert.ok(projeter(tourner(pivot.angleMin))[0] < projeter(tourner(pivot.angleMax))[0], 'Sens de rotation ' + cible.groupe);
  mesures.push(cible.id + ' : contour max ' + Math.max(...ecarts).toFixed(3) + ' px, centre Δ' + ecartCentre.toFixed(3) + ' px');
}
const visibles = [
  { id: 1, repere: 'V1', centre: [775.5, 752] },
  { id: 2, repere: 'V2', centre: [909.5, 753] },
  { id: 5, repere: 'V3', centre: [709, 790.5] },
  { id: 3, repere: 'V4', centre: [758.5, 834] },
  { id: 4, repere: 'V5', centre: [920, 833.5] }
];
const distancesVis = [];
for (const cible of visibles) {
  const tete = pieces.find(p => p.nom === 'vis-' + cible.id + '-tete');
  assert.ok(tete, 'Tête de vis ' + cible.id + ' / ' + cible.repere);
  const centre = bornes2(points(tete).map(projeter)).centre;
  const distance = Math.hypot(...moins(centre, cible.centre));
  distancesVis.push(distance);
  if (distance > 2) erreurs.push('Vis ' + cible.repere + ' / vis-' + cible.id + ' : ' + distance.toFixed(3) + ' px > 2 px');
}
proche(api.pivots['aiguille-tours'].angleMin, -2.36, 1e-12, '0 tr/min');
proche(api.pivots['aiguille-tours'].angleMax, 2.36, 1e-12, '13000 tr/min');
const signature = JSON.stringify(pieces);
assert.ok(JSON.stringify(api.creer({})) === signature, 'Construction déterministe sans navigateur');
const avant = JSON.stringify(api.pivots);
api.creer();
assert.equal(JSON.stringify(api.pivots), avant, 'Les pivots ne dérivent pas au fil des créations');

// Muter aussi les normales des fonds et inscriptions, souvent partagées à tort avec une recette persistante.
const modifiable = api.creer(), vus = new Set();
for (const piece of modifiable) {
  for (const v of [piece.couleur, ...piece.tri.flat()]) {
    if (vus.has(v)) continue;
    vus.add(v);
    v[0] += 0.125; v[1] -= 0.25; v[2] += 0.5;
  }
}
modifiable[0].nom += '-modifie';
modifiable[0].groupe = 'groupe-modifie';
modifiable[0].tri.pop();
modifiable.pop();
if (JSON.stringify(pieces) !== signature) erreurs.push('Alias : muter une création altère un résultat déjà créé');
if (JSON.stringify(api.pivots) !== avant) erreurs.push('Alias : muter une création altère les pivots publics');
if (JSON.stringify(api.creer()) !== signature) erreurs.push('Alias : muter une création altère les créations suivantes');

const rapport = 'poste-cadrans : ' + pieces.length + ' pièces, ' + triangles + '/16000 triangles ; ' +
  distancesContours.length + ' contours max ' + Math.max(...distancesContours).toFixed(3) + ' px ; ' +
  distancesVis.length + ' vis max ' + Math.max(...distancesVis).toFixed(3) + ' px ; ' +
  'min y ' + minY.toFixed(6) + ' m, grain ' + (reliefGrain * 1000).toFixed(3) + ' mm ; ' + mesures.join(' ; ');
assert.ok(erreurs.length === 0, rapport + '\n' + erreurs.join('\n'));
console.log(rapport + ' — contrôles réussis');
