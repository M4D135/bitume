import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/flaques.js', import.meta.url), 'utf8');
const maths = Object.create(Math);
maths.random = () => { throw new Error('Hasard global interdit'); };
const contexte = vm.createContext({ Math: maths, BITUME: { poste: { temoin: 17 } } });
for (const cle of ['document', 'window', 'Image', 'fetch', 'XMLHttpRequest', 'require']) {
  Object.defineProperty(contexte, cle, { get() { throw new Error(`${cle} interdit`); } });
}
vm.runInContext(source, contexte, { timeout: 2000, filename: 'flaques.js' });
const creer = contexte.BITUME.poste.flaques.creer;
assert.equal(contexte.BITUME.poste.temoin, 17);

const EPS = 1e-8;
const copies = objet => JSON.parse(JSON.stringify(objet));
const clePoint = p => p.map(n => n.toFixed(9)).join(',');
const aire2 = (a, b, c) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
const aireTriangle = tri => Math.abs(aire2(...tri)) / 2;
const longueur = points => points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - points[i][0], p[2] - points[i][2]), 0);
const droite = (metres = 80, profil = () => 0) => Array.from({ length: metres / 2 + 1 }, (_, i) => [0, profil(i * 2), i * 2]);
const arc = (rayon = 30, metres = 80, sens = 1) => Array.from({ length: metres / 2 + 1 }, (_, i) => {
  const a = i * 2 / rayon;
  return [sens * rayon * (1 - Math.cos(a)), 0, rayon * Math.sin(a)];
});
const boucleFermee = () => {
  const rayon = 30, n = Math.ceil(2 * Math.PI * rayon / 2);
  const points = Array.from({ length: n }, (_, i) => [rayon * Math.cos(i * 2 * Math.PI / n), 0, rayon * Math.sin(i * 2 * Math.PI / n)]);
  points.push([...points[0]]);
  return points;
};
const serpentin = () => {
  const points = [[0, 0, 0]];
  for (let i = 1; i <= 60; i++) {
    const cap = 0.72 * Math.sin((i - 0.5) * 2 / 22);
    const p = points.at(-1);
    points.push([p[0] + 2 * Math.sin(cap), 0, p[2] + 2 * Math.cos(cap)]);
  }
  return points;
};

function distanceAxe(p, points) {
  let minimum = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz)));
    minimum = Math.min(minimum, Math.hypot(p[0] - a[0] - t * dx, p[2] - a[2] - t * dz));
  }
  return minimum;
}

// SAT de deux triangles convexes : une arête commune ne constitue pas un recouvrement.
function intersectionPositive(a, b) {
  for (const t of [a, b]) {
    for (let k = 0; k < 3; k++) {
      const p = t[k], q = t[(k + 1) % 3];
      const nx = q[2] - p[2], nz = p[0] - q[0];
      const norme = Math.hypot(nx, nz);
      const pa = a.map(v => v[0] * nx + v[2] * nz);
      const pb = b.map(v => v[0] * nx + v[2] * nz);
      if (Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)) <= EPS * norme) return false;
    }
  }
  return true;
}

function sansRecouvrement(pieces) {
  const triangles = pieces.flatMap(p => p.tri.map((t, i) => ({
    nom: `${p.nom}/${i}`, t: t.slice(0, 3),
    xmin: Math.min(...t.slice(0, 3).map(v => v[0])), xmax: Math.max(...t.slice(0, 3).map(v => v[0])),
    zmin: Math.min(...t.slice(0, 3).map(v => v[2])), zmax: Math.max(...t.slice(0, 3).map(v => v[2]))
  }))).sort((a, b) => a.xmin - b.xmin);
  for (let i = 0; i < triangles.length; i++) {
    const a = triangles[i];
    for (let j = i + 1; j < triangles.length && triangles[j].xmin < a.xmax - EPS; j++) {
      const b = triangles[j];
      if (b.zmin >= a.zmax - EPS || b.zmax <= a.zmin + EPS) continue;
      assert.equal(intersectionPositive(a.t, b.t), false, `Recouvrement ${a.nom} / ${b.nom}`);
    }
  }
}

function contours(pieces) {
  const boucles = [];
  for (const piece of pieces) {
    const aretes = new Map(), sommets = new Map();
    for (const tri of piece.tri) {
      for (let i = 0; i < 3; i++) {
        const a = clePoint(tri[i]), b = clePoint(tri[(i + 1) % 3]);
        sommets.set(a, tri[i]); sommets.set(b, tri[(i + 1) % 3]);
        const cle = [a, b].sort().join('|');
        const e = aretes.get(cle);
        if (e) e.n++; else aretes.set(cle, { a, b, n: 1 });
      }
    }
    const voisins = new Map();
    for (const { a, b, n } of aretes.values()) {
      assert.ok(n <= 2, `Arête non-manifold : ${piece.nom}`);
      if (n !== 1) continue;
      for (const [v, w] of [[a, b], [b, a]]) {
        if (!voisins.has(v)) voisins.set(v, []);
        voisins.get(v).push(w);
      }
    }
    for (const vs of voisins.values()) assert.equal(vs.length, 2, `Bord ouvert ou croisé : ${piece.nom}`);
    const visites = new Set();
    for (const debut of voisins.keys()) {
      if (visites.has(debut)) continue;
      const boucle = [];
      let precedent, courant = debut;
      do {
        assert.ok(!visites.has(courant), `Cycle interrompu : ${piece.nom}`);
        visites.add(courant); boucle.push(sommets.get(courant));
        const suivant = voisins.get(courant).find(v => v !== precedent);
        precedent = courant; courant = suivant;
      } while (courant !== debut);
      for (let i = 0; i < boucle.length; i++) {
        const a = boucle[i], b = boucle[(i + 1) % boucle.length];
        for (let j = i + 2; j < boucle.length; j++) {
          if (i === 0 && j === boucle.length - 1) continue;
          const c = boucle[j], d = boucle[(j + 1) % boucle.length];
          assert.ok(!(aire2(a, b, c) * aire2(a, b, d) < -EPS && aire2(c, d, a) * aire2(c, d, b) < -EPS), `Contour croisé : ${piece.nom}`);
        }
      }
      boucles.push(boucle);
    }
  }
  return boucles;
}

function verifier(options, { collisions = true, bords = true } = {}) {
  const pieces = creer(options);
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  let triangles = 0, aire = 0;
  const noms = new Set();
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-flaques-/);
    assert.ok(!noms.has(piece.nom), `Nom dupliqué : ${piece.nom}`); noms.add(piece.nom);
    assert.equal(piece.groupe, 'flaques'); assert.equal(piece.mat, 16);
    assert.deepEqual(Array.from(piece.couleur), [0.030, 0.028, 0.026]);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0);
    const normales = new Map();
    for (const t of piece.tri) {
      assert.equal(t.length, 6);
      for (const v of t) {
        assert.equal(v.length, 3); assert.ok(v.every(Number.isFinite), `Coordonnée invalide : ${piece.nom}`);
      }
      assert.ok(aire2(...t) < -1e-12, `Face dégénérée ou vers le bas : ${piece.nom}`);
      triangles++; aire += aireTriangle(t);
      for (let k = 0; k < 3; k++) {
        const n = t[k + 3], cle = clePoint(t[k]);
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-7, `Normale non unitaire : ${piece.nom}`);
        assert.ok(n[1] > 0, `Normale descendante : ${piece.nom}`);
        if (normales.has(cle)) {
          assert.ok(Math.hypot(...n.map((v, j) => v - normales.get(cle)[j])) < 1e-6, `Normales non lissées : ${piece.nom}`);
        } else normales.set(cle, n);
      }
      if (bords) {
        const echantillons = [...t.slice(0, 3)];
        for (let k = 0; k < 3; k++) echantillons.push(t[k].map((v, j) => (v + t[(k + 1) % 3][j]) / 2));
        echantillons.push(t[0].map((v, j) => (v + t[1][j] + t[2][j]) / 3));
        for (const v of echantillons) assert.ok(distanceAxe(v, options.points) <= options.largeur / 2 + 1e-7, `Sortie de piste : ${piece.nom}`);
      }
    }
  }
  const metres = longueur(options.points), couverture = aire / (metres * options.largeur);
  assert.ok(triangles <= Math.floor(metres * (options.niveau === 1 ? 12 : 60)) + 1e-7, `Budget : ${triangles} triangles / ${metres} m`);
  assert.ok(couverture >= 0.12 - 1e-8 && couverture <= 0.18 + 1e-8, `Couverture ${(couverture * 100).toFixed(3)} %`);
  if (collisions) sansRecouvrement(pieces);
  return { pieces, triangles, couverture, boucles: contours(pieces) };
}

test('contrat, couverture, largeur, contours et recouvrements — deux niveaux', () => {
  for (const niveau of [0, 1]) {
    for (const [nom, points, largeur] of [
      ['droite étroite', droite(), 6], ['droite', droite(), 8], ['droite large', droite(), 12],
      ['virage droit', arc(), 8], ['virage gauche', arc(30, 80, -1), 8], ['enchaînement en S', serpentin(), 8]
    ]) {
      const mesure = verifier({ points, largeur, graine: 42017, niveau });
      console.log(`${nom}, N${niveau} : ${mesure.triangles} triangles, ${(100 * mesure.couverture).toFixed(3)} %`);
    }
  }
});

test('plusieurs graines, déterminisme et absence de mutation', () => {
  const options = { points: droite(), largeur: 8, graine: 71, niveau: 0 };
  const copie = copies(options), premier = JSON.stringify(creer(options));
  creer({ ...options, graine: 19, niveau: 1 });
  assert.equal(JSON.stringify(creer(options)), premier);
  assert.equal(JSON.stringify(creer(copies(options))), premier);
  assert.deepEqual(options, copie);
  assert.notEqual(JSON.stringify(creer({ ...options, graine: 72 })), premier);
  for (const graine of [0, 1, 0xffffffff, -19, 8675309]) {
    for (const niveau of [0, 1]) verifier({ ...options, graine, niveau }, { bords: false });
  }
});

test('boucle fermée : raccord sans superposition ni sortie de piste', () => {
  for (const niveau of [0, 1]) verifier({ points: boucleFermee(), largeur: 8, graine: 42017, niveau });
});

test('tronçons courts : couverture et budget conservés', () => {
  for (const metres of [2, 6, 10]) for (const niveau of [0, 1]) {
    verifier({ points: droite(metres), largeur: 8, graine: 37, niveau });
  }
});

test('régressions de couverture : route étroite et petits tronçons au niveau 1', () => {
  for (const [metres, largeur, graine] of [[80, 3.8, 8], [80, 4, 8], [2, 8, 9], [6, 5, 9], [6, 6, 9]]) {
    verifier({ points: droite(metres), largeur, graine, niveau: 1 });
  }
});

test('suivi de la pente, biseau et eau à 5 mm au plus', () => {
  for (const niveau of [0, 1]) {
    for (const profil of [s => s * 0.08, s => Math.sin(s / 11) * 0.7]) {
      const points = droite(80, profil);
      const { pieces, boucles } = verifier({ points, largeur: 8, graine: 37, niveau });
      const sol = z => {
        const i = Math.max(0, Math.min(points.length - 2, Math.floor(z / 2)));
        return points[i][1] + (points[i + 1][1] - points[i][1]) * (z / 2 - i);
      };
      let maximum = 0, minimum = 1;
      for (const piece of pieces) for (const t of piece.tri) {
        for (const p of [...t.slice(0, 3), t[0].map((v, k) => (v + t[1][k] + t[2][k]) / 3)]) {
          const h = p[1] - sol(p[2]);
          assert.ok(h >= -1e-8 && h <= 0.005 + 1e-8, `Hauteur ${h} m au-dessus du sol`);
          maximum = Math.max(maximum, h); minimum = Math.min(minimum, h);
        }
      }
      assert.ok(maximum - minimum > 0.0002, 'Le bord doit s’amincir');
      const hauteurBord = boucles.flat().reduce((s, p) => s + p[1] - sol(p[2]), 0) / boucles.flat().length;
      assert.ok(hauteurBord < maximum - 0.0001, 'Bord moins haut que le cœur des flaques');
    }
  }
});

function intervallesTrace(pieces, x) {
  const intervalles = [];
  for (const piece of pieces) for (const t of piece.tri) {
    const zs = [];
    for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3];
      if (Math.abs(a[0] - x) < EPS) zs.push(a[2]);
      if ((a[0] - x) * (b[0] - x) < 0) zs.push(a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]));
    }
    if (zs.length >= 2) intervalles.push([Math.min(...zs), Math.max(...zs)]);
  }
  intervalles.sort((a, b) => a[0] - b[0]);
  const fusion = [];
  for (const [a, b] of intervalles) {
    if (fusion.length && a <= fusion.at(-1)[1] + EPS) fusion.at(-1)[1] = Math.max(fusion.at(-1)[1], b);
    else fusion.push([a, b]);
  }
  return fusion;
}

test('traînées dans les deux traces de roues et chapelets de petites flaques', () => {
  for (const niveau of [0, 1]) {
    const { pieces, boucles } = verifier({ points: droite(), largeur: 8, graine: 42017, niveau }, { collisions: false, bords: false });
    for (const x of [-0.85, 0.85]) {
      const longueurs = intervallesTrace(pieces, x).map(([a, b]) => b - a);
      assert.ok(Math.max(...longueurs) >= 3, `Trace trop courte à ${x} m`);
      assert.ok(longueurs.reduce((a, b) => a + b, 0) >= 20, `Trace trop discontinue à ${x} m`);
    }
    const aires = boucles.map(ps => Math.abs(ps.reduce((s, p, i) => s + p[0] * ps[(i + 1) % ps.length][2] - p[2] * ps[(i + 1) % ps.length][0], 0)) / 2);
    assert.ok(aires.filter(a => a < 0.7).length >= 4, 'Petites flaques satellites absentes');
    assert.ok(aires.some(a => a > 2), 'Grande nappe absente');
  }
});

test('davantage d’eau côté intérieur des deux sens de virage', () => {
  for (const niveau of [0, 1]) for (const sens of [-1, 1]) {
    const pieces = creer({ points: arc(30, 80, sens), largeur: 8, graine: 42017, niveau });
    let interieur = 0, exterieur = 0;
    for (const piece of pieces) for (const t of piece.tri) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3;
      if (Math.hypot(x - sens * 30, z) < 30) interieur += aireTriangle(t); else exterieur += aireTriangle(t);
    }
    assert.ok(interieur > exterieur * 1.15, `Virage ${sens}, N${niveau} : intérieur ${interieur}, extérieur ${exterieur}`);
  }
});

test('entrées impropres : résultat vide, sans NaN ni exception', () => {
  for (const options of [undefined, {}, { points: [] }, { points: [[0, 0, 0]] },
    { points: [[0, 0, 0], [0, 0, 0]], largeur: 8 },
    { points: [[0, 0, 0], [0, NaN, 2]], largeur: 8 },
    { points: [[0, 0, 0], [Infinity, 0, 2]], largeur: 8 },
    ...[0, -4, NaN, Infinity].map(largeur => ({ points: droite(), largeur }))]) {
    assert.deepEqual(Array.from(creer(options)), []);
  }
});
