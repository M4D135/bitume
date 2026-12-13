// Pièce autonome : aucune scène, aucun rendu ni navigateur nécessaire.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const contexte = vm.createContext({});
vm.runInContext(`
  const interdit = () => { throw new Error('Dépendance interdite dans le volant'); };
  Math.random = interdit;
  Object.freeze(Math);
  for (const nom of ['window', 'document', 'fetch', 'XMLHttpRequest', 'Image',
    'WebSocket', 'setTimeout', 'setInterval']) {
    Object.defineProperty(globalThis, nom, { get: interdit });
  }
`, contexte);
for (const fichier of ['../src/carene.js', '../src/poste/volant.js']) {
  vm.runInContext(readFileSync(new URL(fichier, import.meta.url), 'utf8'), contexte,
    { filename: fichier, timeout: 10000 });
}
const construire = options => contexte.BITUME.poste.volant.creer(options);
const pieces = construire();
const C = [.308, .513, 0];
const tailleNormale = Math.hypot(.9605, .2783);
const N = [-.9605 / tailleNormale, .2783 / tailleNormale, 0];
const U = [.2783 / tailleNormale, .9605 / tailleNormale, 0];
const D = [0, 0, 1];
const sous = (a, b) => a.map((v, k) => v - b[k]);
const scalaire = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const local = p => [D, U, N].map(axe => scalaire(sous(p, C), axe));
const monde = p => C.map((v, k) => v + D[k] * p[0] + U[k] * p[1] + N[k] * p[2]);
const sommets = piece => piece.tri.flatMap(t => t.slice(0, 3));
function trouver(nom) {
  const piece = pieces.find(p => p.nom === `poste-volant-${nom}`);
  assert.ok(piece, `pièce ${nom} présente`);
  return piece;
}
function bornes(points) {
  const lo = Array(points[0].length).fill(Infinity), hi = lo.map(() => -Infinity);
  for (const p of points) for (let k = 0; k < p.length; k++) {
    lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]);
  }
  return { lo, hi };
}
function proche(reel, attendu, tolerance, nom) {
  assert.ok(Math.abs(reel - attendu) <= tolerance,
    `${nom} : ${reel.toFixed(6)}, cible ${attendu}, tolérance ${tolerance}`);
}
function projeter(p) {
  const X = p[0] + .61, Y = p[1] - .779, angle = .02245;
  const profondeur = X * Math.cos(angle) + Y * Math.sin(angle);
  const haut = -X * Math.sin(angle) + Y * Math.cos(angle);
  return [840 + p[2] * 1314 / profondeur, 470.5 - haut * 1314 / profondeur];
}

test('construction pure, pièces homogènes et budget de 14 000 triangles', () => {
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  assert.equal(new Set(pieces.map(p => p.nom)).size, pieces.length, 'noms uniques');
  const matieres = new Set([16, 1.125, 1.25, 7.25, 7.375, 7.125,
    28.125, 29.25, 29.125, 18.25, 7]);
  let triangles = 0;
  for (const p of pieces) {
    assert.match(p.nom, /^poste-volant-/);
    assert.equal(p.groupe, 'volant');
    assert.ok(matieres.has(p.mat), `${p.nom} : matière connue`);
    assert.equal(p.couleur.length, 3);
    assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1),
      `${p.nom} : couleur linéaire finie`);
    assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : géométrie non vide`);
    triangles += p.tri.length;
  }
  assert.ok(triangles <= 14000, `${triangles} triangles pour un budget de 14 000`);
  console.log(`poste-volant : ${triangles} triangles, ${pieces.length} pièces`);
});

test('aucun NaN, aucune face dégénérée, normales unitaires du côté des faces', () => {
  for (const p of pieces) for (const [i, t] of p.tri.entries()) {
    const nom = `${p.nom}, triangle ${i}`;
    assert.equal(t.length, 6, nom);
    for (const v of t) {
      assert.equal(v.length, 3, nom);
      assert.ok(v.every(Number.isFinite), `${nom} : valeurs finies`);
    }
    const face = croix(sous(t[1], t[0]), sous(t[2], t[0]));
    const aireDouble = Math.hypot(...face);
    assert.ok(aireDouble > 1e-14, `${nom} : surface strictement positive`);
    for (const n of t.slice(3)) {
      proche(Math.hypot(...n), 1, 1e-7, `${nom} : normale unitaire`);
      assert.ok(scalaire(face, n) / aireDouble > 0, `${nom} : normale et face concordantes`);
    }
  }
});

test('jante en mètres, cuir et normales tournées vers l’extérieur du boudin', () => {
  const jante = trouver('jante'), points = sommets(jante).map(local);
  assert.equal(jante.mat, 28.125);
  const rayons = points.map(p => Math.hypot(p[0], p[1]));
  proche(Math.min(...rayons), .126 - .0149, .0012, 'rayon intérieur');
  proche(Math.max(...rayons), .126 + .0149, .0012, 'rayon extérieur');
  for (const t of jante.tri) for (let i = 0; i < 3; i++) {
    const p = local(t[i]), rayon = Math.hypot(p[0], p[1]);
    const axe = monde([p[0] * .126 / rayon, p[1] * .126 / rayon, 0]);
    assert.ok(scalaire(sous(t[i], axe), t[i + 3]) > 0,
      'la peau du cuir pointe hors du boudin, y compris à l’intérieur de la jante');
  }
});

test('repères réellement construits à moins de 3 px dans la caméra 05-pause', () => {
  const points = sommets(trouver('jante')), b = bornes(points.map(local));
  const centreConstruit = monde(b.lo.map((v, k) => (v + b.hi[k]) / 2));
  const centre = projeter(centreConstruit), ecran = bornes(points.map(projeter));
  proche(centre[0], 840, 3, 'centre horizontal');
  proche(centre[1], 883, 3, 'centre vertical');
  proche(centre[0] - ecran.lo[0], 203, 3, 'rayon gauche');
  proche(ecran.hi[0] - centre[0], 203, 3, 'rayon droit');
  proche(centre[1] - ecran.lo[1], 203, 3, 'rayon supérieur');
  proche(ecran.lo[0], 636.5, 3, 'silhouette gauche');
  proche(ecran.hi[0], 1043.5, 3, 'silhouette droite');
  proche(ecran.lo[1], 679.8, 3, 'silhouette supérieure');
  // La perspective agrandit le bas hors cadre : son rayon n’est pas 203 px.
  assert.ok(ecran.hi[1] > 941, 'le bas du volant sort de la photographie');
  console.log(`poste-volant : centre (${centre.map(v => v.toFixed(3)).join(', ')}), ` +
    `rayons g/d/haut ${(centre[0] - ecran.lo[0]).toFixed(3)}/` +
    `${(ecran.hi[0] - centre[0]).toFixed(3)}/${(centre[1] - ecran.lo[1]).toFixed(3)} px`);
});

// Intersections d’un rayon parallèle à N avec la branche seule. Le signe du
// déterminant donne le sens de sa face ; une pastille noire ne simule pas un trou.
function traverser(piece, x, y) {
  const touches = [];
  for (const triangle of piece.tri) {
    const [a, b, c] = triangle.slice(0, 3).map(local);
    const bx = b[0] - a[0], by = b[1] - a[1];
    const cx = c[0] - a[0], cy = c[1] - a[1];
    const determinant = bx * cy - by * cx;
    if (Math.abs(determinant) < 1e-15) continue;
    const dx = x - a[0], dy = y - a[1];
    const u = (dx * cy - dy * cx) / determinant;
    const v = (bx * dy - by * dx) / determinant;
    if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) {
      touches.push({ w: a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]),
        sens: Math.sign(determinant) });
    }
  }
  return touches.sort((a, b) => b.w - a.w);
}

test('trois branches biseautées percées de vrais trous de 6,25 mm', () => {
  for (const [nom, x, y] of [['gauche', -.044, .006], ['droite', .044, .006], ['bas', 0, -.038]]) {
    const piece = trouver(`branche-${nom}`);
    assert.equal(piece.mat, 1.125);
    assert.equal(traverser(piece, x, y).length, 0, `${nom} : centre libre`);
    for (let j = 0; j < 8; j++) {
      const angle = 2 * Math.PI * (j + .173) / 8;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      assert.equal(traverser(piece, x + dx * .00625 * .9, y + dy * .00625 * .9).length,
        0, `${nom} : passage libre au bord intérieur ${j}`);
      const metal = traverser(piece, x + dx * .00625 * 1.3, y + dy * .00625 * 1.3);
      assert.ok(metal.length >= 2, `${nom} : métal autour du trou ${j}`);
      assert.ok(metal[0].w - metal.at(-1).w > .002, `${nom} : branche épaisse`);
      assert.equal(metal[0].sens, 1, `${nom} : face avant vers l’œil`);
      assert.equal(metal.at(-1).sens, -1, `${nom} : face arrière sortante`);
    }
  }
});

test('moyeu joint à la flasque, six empreintes de vis ouvertes au-dessus de celle-ci', () => {
  const flasque = bornes(sommets(trouver('flasque')).map(local));
  const moyeu = bornes(sommets(trouver('moyeu')).map(local));
  proche(moyeu.hi[2], flasque.lo[2], 1e-8, 'raccord sans jour du moyeu');
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + i * Math.PI / 3, vis = trouver(`vis-${i + 1}`);
    const fond = traverser(vis, .0263 * Math.cos(a), .0263 * Math.sin(a));
    assert.ok(fond.length > 0);
    assert.ok(fond.every(p => p.w > flasque.hi[2]), 'fond non masqué par la flasque');
    proche(fond[0].w, .00205, 1e-8, 'fond de l’empreinte');
    assert.ok(bornes(sommets(vis).map(local)).hi[2] - fond[0].w >= .00059,
      'empreinte réellement creuse, sans couvercle');
  }
});

test('construction déterministe et sans tableaux partagés entre deux appels', () => {
  const attendu = JSON.stringify(pieces);
  const autre = construire();
  assert.equal(JSON.stringify(autre), attendu);
  autre[0].tri[0][0][0] += 100;
  autre[0].tri[0][3][0] = 123;
  autre[0].couleur[0] = .987654321;
  autre.pop();
  assert.equal(JSON.stringify(pieces), attendu, 'la première construction est indépendante');
  assert.equal(JSON.stringify(construire()), attendu, 'la mutation ne contamine pas les appels suivants');
  assert.equal(JSON.stringify(construire({ usure: 0 })), JSON.stringify(construire({ usure: 0 })));
});
