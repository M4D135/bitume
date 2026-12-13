import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/gouttes.js', import.meta.url), 'utf8');
const maths = Object.create(Math);
maths.random = () => { throw new Error('Le hasard doit provenir de la graine.'); };
const contexte = vm.createContext({ Math: maths });
vm.runInContext(source, contexte, { filename: 'src/poste/gouttes.js' });
const creer = contexte.BITUME.poste.gouttes.creer;
const OEIL = [-0.61, 0.779, 0];
const somme = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => a.map(v => v / Math.hypot(...a));

function plan({ origine = [0.1, 0.6, -0.15], u = [0, 0, 0.3], v = [0.3, 0, 0], groupe = 'coque', nom = 'capot' } = {}) {
  const a = origine.slice(), b = a.map((x, i) => x + u[i]);
  const c = b.map((x, i) => x + v[i]), d = a.map((x, i) => x + v[i]);
  const n = unit(cross(u, v));
  return { nom, tri: [[a, b, c, n, n, n], [a, c, d, n, n, n]], mat: 0.25, couleur: [0.3, 0.04, 0.02], groupe };
}

function cylindre(segments = 64) {
  const tri = [], centre = [0.6, 0.4, 0], rayon = 0.24;
  for (let i = 0; i < segments; ++i) {
    const a = i * 2 * Math.PI / segments, b = (i + 1) * 2 * Math.PI / segments;
    const na = [Math.cos(a), Math.sin(a), 0], nb = [Math.cos(b), Math.sin(b), 0];
    const pa = [centre[0] + rayon * na[0], centre[1] + rayon * na[1], -0.1];
    const pb = [centre[0] + rayon * nb[0], centre[1] + rayon * nb[1], -0.1];
    const pc = [pb[0], pb[1], 0.1], pd = [pa[0], pa[1], 0.1];
    tri.push([pa, pb, pc, na, nb, nb], [pa, pc, pd, na, nb, na]);
  }
  return { nom: 'pneu-essai', tri, mat: 0.8, couleur: [0.025, 0.025, 0.025], groupe: 'roue-avant' };
}

// Les gouttes partagent un maillage par surface. Leurs sommets ne sont pas reliés
// entre gouttes : retrouver les composantes permet de contrôler les deux budgets.
function composantes(piece) {
  const indices = new Map(), parents = [];
  const id = p => { if (!indices.has(p)) { indices.set(p, parents.length); parents.push(parents.length); } return indices.get(p); };
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  for (const t of piece.tri) {
    const a = id(t[0]), b = id(t[1]), c = id(t[2]);
    parents[racine(b)] = racine(a); parents[racine(c)] = racine(a);
  }
  const groupes = new Map();
  for (const t of piece.tri) {
    const r = racine(indices.get(t[0]));
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(t);
  }
  return Array.from(groupes.values());
}

function bord(tri) {
  const ids = new Map(), points = [], aretes = new Map();
  const id = p => { if (!ids.has(p)) { ids.set(p, points.length); points.push(p); } return ids.get(p); };
  for (const t of tri) for (let j = 0; j < 3; ++j) {
    const a = id(t[j]), b = id(t[(j + 1) % 3]);
    const cle = a < b ? `${a}:${b}` : `${b}:${a}`;
    const e = aretes.get(cle);
    if (e) ++e.n; else aretes.set(cle, { n: 1, a, b });
  }
  const contour = new Set();
  for (const e of aretes.values()) if (e.n === 1) { contour.add(points[e.a]); contour.add(points[e.b]); }
  return Array.from(contour);
}

function moyenne(points) {
  const c = [0, 0, 0];
  for (const p of points) for (let i = 0; i < 3; ++i) c[i] += p[i] / points.length;
  return c;
}

function verifier(pieces, groupes, niveau) {
  assert.ok(Array.isArray(pieces));
  assert.ok(pieces.length > 0, 'surface mouillée non vide');
  assert.ok(somme(pieces) <= 60000, 'budget global');
  for (const p of pieces) {
    assert.equal(typeof p.nom, 'string');
    assert.equal(p.mat, 1.25);
    assert.deepEqual(Array.from(p.couleur), [0.80, 0.82, 0.84]);
    assert.ok(groupes.includes(p.groupe), 'groupe hérité du support');
    const normales = new Map();
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (const v of t) {
        assert.equal(v.length, 3);
        assert.ok(v.every(Number.isFinite), 'coordonnées et normales finies');
      }
      for (let i = 3; i < 6; ++i) {
        assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-6, 'normale unitaire');
        const precedent = normales.get(t[i - 3]);
        if (precedent) assert.ok(Math.hypot(...sub(precedent, t[i])) < 1e-9, 'normale lissée partagée');
        normales.set(t[i - 3], t[i]);
      }
      const face = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      assert.ok(Math.hypot(...face) > 1e-14, 'triangle non dégénéré');
      const n = t[3].map((v, i) => v + t[4][i] + t[5][i]);
      assert.ok(dot(face, n) > 0, 'faces vers l’extérieur');
    }
    for (const c of composantes(p)) {
      assert.ok(niveau ? c.length === niveau : c.length === 12 || c.length === 32, '12 ou 32 triangles par goutte');
      assert.ok(bord(c).length >= 6, 'calotte ouverte au contact du support');
    }
  }
}

test('plan incliné : relief fini, normales lissées, matière, groupe et niveaux 12/32', () => {
  const surface = plan({ u: [0, -0.10, 0.28] });
  const n = surface.tri[0][3], origine = surface.tri[0][0];
  for (const niveau of [12, 32]) {
    const pieces = creer({ surfaces: [surface], densite: 4000, graine: 19, oeil: OEIL, niveau });
    verifier(pieces, ['coque'], niveau);
    for (const p of pieces) for (const c of composantes(p)) {
      const hauteurs = c.flatMap(t => t.slice(0, 3).map(v => dot(sub(v, origine), n)));
      assert.ok(Math.min(...hauteurs) >= -1e-7, 'goutte au-dessus du plan');
      assert.ok(Math.max(...hauteurs) > 0.00005, 'relief réel');
      assert.ok(Math.max(...hauteurs) < 0.007, 'relief millimétrique');
    }
  }
});

test('plan incliné : angles de contact entre 60 et 80 degrés, y compris les coulures', t => {
  const surface = plan({ origine: [0.1, 0.7, -0.3], u: [0, -Math.sqrt(0.75) * 0.6, 0.3], v: [0.6, 0, 0] });
  const n = surface.tri[0][3], origine = surface.tri[0][0];
  const pieces = creer({ surfaces: [surface], densite: 12000, graine: 19, oeil: OEIL, niveau: 32 });
  const angles = [];
  for (const piece of pieces) {
    const visites = new Set();
    for (const face of piece.tri) for (let i = 0; i < 3; ++i) {
      const sommet = face[i];
      if (visites.has(sommet) || Math.abs(dot(sub(sommet, origine), n)) > 1e-10) continue;
      visites.add(sommet);
      angles.push(Math.acos(Math.max(-1, Math.min(1, dot(face[i + 3], n)))) * 180 / Math.PI);
    }
  }
  assert.ok(angles.length > 200, 'contours de nombreuses gouttes et coulures examinés');
  const minimum = Math.min(...angles), maximum = Math.max(...angles);
  assert.ok(minimum >= 60 && maximum <= 80, `angles de contact mesurés : ${minimum} à ${maximum}°`);
  t.diagnostic(`Contact : ${minimum.toFixed(2)} à ${maximum.toFixed(2)} degrés sur ${angles.length} sommets de bord.`);
});

test('cylindre : gouttes sur le dessus, normales interpolées et groupe de roue', () => {
  const surface = cylindre(32);
  const pieces = creer({ surfaces: [surface], densite: 5000, graine: 71, oeil: OEIL });
  verifier(pieces, ['roue-avant']);
  const contours = pieces.flatMap(p => composantes(p).map(bord));
  const positions = contours.map(moyenne);
  assert.ok(positions.length > 40);
  for (const p of positions) {
    assert.ok(p[1] >= 0.4 - 0.004, 'pas de dépôt sous la roue');
    assert.ok(Math.abs(Math.hypot(p[0] - 0.6, p[1] - 0.4) - 0.24) < 0.003, 'contact sur le cylindre');
  }
  for (let i = 0; i < contours.length; ++i) {
    const contour = contours[i], p = positions[i];
    const normalePose = unit(cross(sub(contour[1], contour[0]), sub(contour[2], contour[0])));
    const radiale = unit([p[0] - 0.6, p[1] - 0.4, 0]);
    assert.ok(Math.abs(dot(normalePose, radiale)) > 0.9995, 'pose suivant la normale lissée, pas la facette du cylindre');
  }
  assert.ok(positions.some(p => p[0] < 0.5) && positions.some(p => p[0] > 0.7), 'deux côtés de la courbure échantillonnés');
});

test('déterminisme incluant la graine zéro, indépendance entre appels et entrées intactes', () => {
  const surfaces = [plan(), cylindre()];
  const avant = JSON.stringify(surfaces);
  const options = { surfaces, densite: 1700, graine: 0, oeil: OEIL };
  const premier = JSON.stringify(creer(options));
  const autre = JSON.stringify(creer({ ...options, graine: 1 }));
  assert.notEqual(premier, autre);
  assert.equal(JSON.stringify(creer(options)), premier);
  assert.equal(JSON.stringify(surfaces), avant, 'aucune modification des surfaces');
});

test('surface vide, triangles dégénérés, densité nulle et faces descendantes', () => {
  assert.equal(creer({ surfaces: [], oeil: OEIL }).length, 0);
  assert.equal(creer({ surfaces: [plan()], densite: 0, oeil: OEIL }).length, 0);
  const bas = plan({ u: [0, 0, -0.3] });
  assert.equal(creer({ surfaces: [bas], densite: 10000, oeil: OEIL }).length, 0);
  const nul = plan(); nul.tri = [[[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]];
  assert.equal(creer({ surfaces: [nul], densite: 10000, oeil: OEIL }).length, 0);
});

test('échantillonnage par aire et préférence aux faces tournées vers le haut', () => {
  const petit = plan({ origine: [0.1, 0.6, -0.4], u: [0, 0, 0.2], v: [0.2, 0, 0], groupe: 'petit' });
  const grand = plan({ origine: [0.1, 0.6, 0.1], u: [0, 0, 0.4], v: [0.4, 0, 0], groupe: 'grand' });
  const vertical = plan({ origine: [0.1, 0.4, -0.8], u: [0, 0, 0.2], v: [0, 0.2, 0], groupe: 'vertical' });
  const pieces = creer({ surfaces: [petit, grand, vertical], densite: 2400, graine: 104, oeil: OEIL, niveau: 12 });
  const compte = groupe => pieces.filter(p => p.groupe === groupe).reduce((n, p) => n + composantes(p).length, 0);
  assert.ok(compte('petit') > 15);
  assert.ok(compte('grand') / compte('petit') > 2.7 && compte('grand') / compte('petit') < 5.3, 'quatre fois plus d’aire, pas quatre fois plus de triangles');
  assert.ok(compte('vertical') < compte('petit') * 0.85, 'moins de pluie sur les faces verticales');
});

test('espacement Poisson : pas de grappes de centres ni de petits disques superposés', () => {
  const pieces = creer({ surfaces: [plan()], densite: 16000, graine: 53, oeil: OEIL, niveau: 12 });
  const gouttes = pieces.flatMap(p => composantes(p)).map(c => {
    const contour = bord(c), centre = moyenne(contour);
    const rayon = Math.min(...contour.map(v => Math.hypot(v[0] - centre[0], v[2] - centre[2])));
    return { centre, rayon };
  });
  assert.ok(gouttes.length > 50);
  for (let i = 0; i < gouttes.length; ++i) for (let j = 0; j < i; ++j) {
    const a = gouttes[i], b = gouttes[j];
    const distance = Math.hypot(a.centre[0] - b.centre[0], a.centre[2] - b.centre[2]);
    assert.ok(distance > 0.85 * (a.rayon + b.rayon), 'disques distincts malgré les contours irréguliers');
  }
});

test('taille minimale adaptée à la distance : aucune goutte sous un pixel', () => {
  const surface = plan({ origine: [3, 0.6, -0.2], u: [0, 0, 0.4], v: [0.4, 0, 0] });
  const pieces = creer({ surfaces: [surface], densite: 2000, graine: 83, oeil: OEIL });
  assert.ok(somme(pieces) > 0);
  const projection = v => {
    const x = v[0] + 0.61, y = v[1] - 0.779, p = 0.02245;
    const d = x * Math.cos(p) + y * Math.sin(p), u = -x * Math.sin(p) + y * Math.cos(p);
    return [840 + 1314 * v[2] / d, 470.5 - 1314 * u / d];
  };
  for (const piece of pieces) for (const c of composantes(piece)) {
    const points = c.flatMap(t => t.slice(0, 3).map(projection));
    const large = Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0]));
    const haut = Math.max(...points.map(p => p[1])) - Math.min(...points.map(p => p[1]));
    assert.ok(Math.max(large, haut) >= 0.98, 'diamètre apparent d’au moins un pixel');
  }
});

test('budget global à forte densité sur plusieurs surfaces et mesure de construction', t => {
  const surfaces = [plan({ origine: [0, 0.6, -0.5], u: [0, 0, 1], v: [1, 0, 0] }), cylindre()];
  const options = { surfaces, densite: 1000000, graine: 129, oeil: OEIL, niveau: 32 };
  const durees = [], comptes = [];
  for (let i = 0; i < 5; ++i) {
    const debut = performance.now(), pieces = creer(options);
    durees.push(performance.now() - debut); comptes.push(somme(pieces));
  }
  assert.ok(comptes.every(n => n > 0 && n <= 60000));
  assert.ok(comptes.every(n => n === comptes[0]), 'aucune sortie arrêtée selon l’horloge');
  durees.sort((a, b) => a - b);
  t.diagnostic(`${comptes[0]} triangles ; construction médiane ${durees[2].toFixed(2)} ms sur ce runtime Node (5 appels).`);
});
