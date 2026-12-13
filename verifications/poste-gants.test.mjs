/* BITUME — réception du module autonome de gants, caméra de 05-pause.png. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/gants.js', import.meta.url), 'utf8');
const interdit = () => { throw new Error('Dépendance interdite dans le générateur pur'); };
function charger() {
  const contexte = vm.createContext({ Math: Object.assign(Object.create(Math), { random: interdit }) });
  for (const nom of ['document', 'window', 'fetch', 'XMLHttpRequest', 'Image', 'WebSocket'])
    Object.defineProperty(contexte, nom, { get: interdit });
  vm.runInContext(source, contexte, { filename: 'src/poste/gants.js', timeout: 5000 });
  assert.equal(typeof contexte.BITUME?.poste?.gants?.creer, 'function');
  return contexte.BITUME.poste.gants.creer;
}
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const creer = charger(), pieces = creer();
assert.ok(Array.isArray(pieces) && pieces.length > 0);
assert.equal(empreinte(pieces), empreinte(creer({})), 'construction déterministe dans une instance');
assert.equal(empreinte(pieces), empreinte(charger()()), 'construction déterministe sans cache préalable');

const soustraire = (a, b) => a.map((v, k) => v - b[k]);
const scalaire = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const moyenne = points => [0, 1, 2].map(k => points.reduce((s, p) => s + p[k], 0) / points.length);
const matieres = new Set([16, 1.125, 1.25, 7.25, 7.375, 28.125, 29.125, 7]);
let triangles = 0;
const noms = new Set(), groupes = new Set();
for (const piece of pieces) {
  const label = `${piece.groupe}/${piece.nom}`;
  assert.ok(typeof piece.nom === 'string' && piece.nom.length > 0);
  assert.ok(!noms.has(label), `nom dupliqué : ${label}`); noms.add(label);
  assert.ok(['main-g', 'main-d'].includes(piece.groupe), label); groupes.add(piece.groupe);
  assert.ok(matieres.has(piece.mat), `matière : ${label}`);
  assert.equal(piece.couleur.length, 3, label);
  assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `couleur linéaire : ${label}`);
  assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, label);
  triangles += piece.tri.length;
  for (const tri of piece.tri) {
    assert.equal(tri.length, 6, label);
    for (const v of tri) {
      assert.equal(v.length, 3, label);
      assert.ok(v.every(Number.isFinite), `NaN/Infini : ${label}`);
    }
    const normale = croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
    const aire2 = Math.hypot(...normale);
    assert.ok(aire2 > 1e-14, `face dégénérée : ${label}`);
    for (const n of tri.slice(3)) {
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, `normale non unitaire : ${label}`);
      assert.ok(scalaire(normale, n) / aire2 > 0, `normale opposée à la face : ${label}`);
    }
  }
}
assert.equal(groupes.size, 2);
assert.ok(triangles <= 24000, `${triangles} triangles pour un budget de 24000`);

// La réflexion change l'ordre des coins : comparer des triangles canoniques,
// couleur et matière comprises, sans dépendre de l'ordre des pièces.
function cleTriangle(tri, miroir) {
  const coins = [0, 1, 2].map(i => [...tri[i], ...tri[i + 3]].map((v, k) =>
    Math.round(v * (miroir && (k === 2 || k === 5) ? -1 : 1) * 1e8)).join(','));
  return coins.sort().join(';');
}
function signature(groupe, miroir) {
  return pieces.filter(p => p.groupe === groupe).flatMap(p => p.tri.map(t =>
    `${p.mat}/${p.couleur.join(',')}/${cleTriangle(t, miroir)}`)).sort();
}
assert.deepEqual(signature('main-g', true), signature('main-d', false), 'mains en miroir, normales comprises');

const p = .02245, c = Math.cos(p), s = Math.sin(p);
function projeter(q) {
  const X = q[0] + .61, Y = q[1] - .779, d = X * c + Y * s;
  assert.ok(d > 0, 'géométrie devant la caméra');
  return [840 + 1314 * q[2] / d, 470.5 - 1314 * (-X * s + Y * c) / d];
}
const longueurNormale = Math.hypot(.9605, .2783);
const N = [-.9605 / longueurNormale, .2783 / longueurNormale, 0];
const U = [.2783 / longueurNormale, .9605 / longueurNormale, 0];
function distanceAxeTore(point) {
  const q = soustraire(point, [.308, .513, 0]);
  return Math.hypot(scalaire(q, N), Math.hypot(scalaire(q, U), q[2]) - .126);
}

// Les repères sont extraits des surfaces réellement produites ci-dessous.
// Aucun point de contrôle ou écran de rendu externe n'est nécessaire au test.
function partie(cote, nom) {
  const trouve = pieces.filter(p => p.nom === `gant-${cote}-${nom}-cuir` || p.nom === `gant-${cote}-${nom}-noir`);
  assert.equal(trouve.length, 2, `surfaces du ${nom} ${cote}`);
  return trouve;
}
function sommets(parties) {
  return [...new Map(parties.flatMap(p => p.tri.flatMap(t => t.slice(0, 3))).map(p => [p.join(','), p])).values()];
}
function extreme(parties, choisir) {
  return sommets(parties).map(projeter).reduce((a, b) => choisir(b, a) ? b : a);
}
function centreBande(cote) {
  const bande = pieces.find(p => p.nom === `gant-${cote}-dos-rouge`);
  assert.ok(bande, `bande du poignet ${cote}`);
  let aire = 0, x = 0, y = 0;
  for (const t of bande.tri) {
    const n = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
    if (scalaire(n, soustraire([-.61, .779, 0], moyenne(t.slice(0, 3)))) <= 0) continue;
    const [a, b, c] = t.slice(0, 3).map(projeter);
    const surface = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    aire += surface; x += surface * (a[0] + b[0] + c[0]) / 3; y += surface * (a[1] + b[1] + c[1]) / 3;
  }
  assert.ok(aire > 0);
  return [x / aire, y / aire];
}

// Vérification dense des surfaces qui enveloppent la jante : 28 points
// barycentriques par triangle (coins, arêtes et intérieur), pas les axes des doigts.
let jeuMinimal = Infinity;
for (const cote of ['g', 'd']) for (const nom of ['index', 'majeur', 'annulaire', 'auriculaire', 'pouce']) {
  for (const piece of partie(cote, nom)) for (const t of piece.tri) {
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6 - i; j++) {
      const q = [0, 1, 2].map(k => (t[0][k] * i + t[1][k] * j + t[2][k] * (6 - i - j)) / 6);
      jeuMinimal = Math.min(jeuMinimal, distanceAxeTore(q) - .0149);
    }
  }
}
assert.ok(jeuMinimal >= 0, `pénétration de la jante : ${(-jeuMinimal * 1000).toFixed(4)} mm`);

const reperes = [];
for (const cote of ['g', 'd']) {
  const attendu = x => cote === 'g' ? x : 1680 - x;
  const mesures = [
    ['pouce', extreme(partie(cote, 'pouce'), (a, b) => cote === 'g' ? a[0] > b[0] : a[0] < b[0]), [attendu(718), 820]],
    ['index', extreme(partie(cote, 'index'), (a, b) => a[1] < b[1]), [attendu(643), 787]],
    ['bande', centreBande(cote), [attendu(613), 910]]
  ];
  for (const [nom, obtenu, cible] of mesures) reperes.push({
    nom: `${cote}/${nom}`, pixel: obtenu.map(v => +v.toFixed(3)),
    ecart: Math.hypot(obtenu[0] - cible[0], obtenu[1] - cible[1])
  });
}
console.log(`Repères : ${JSON.stringify(reperes)} ; jeu échantillonné ${(jeuMinimal * 1000).toFixed(3)} mm.`);
for (const r of reperes) assert.ok(r.ecart <= 3, `${r.nom} : écart ${r.ecart.toFixed(3)} px > 3 px`);

console.log(`poste-gants : ${pieces.length} pièces, ${triangles} triangles ; pureté, déterminisme, normales et symétrie conformes.`);
