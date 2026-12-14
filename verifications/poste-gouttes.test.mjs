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
const OEIL = [-0.61, 0.779, 0], SOLEIL = [0.35, 0.78, 0.52];
const somme = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => a.map(v => v / Math.hypot(...a));
const reflet = p => p.nom.endsWith('-eclats');
const corps = pieces => pieces.filter(p => !reflet(p));
const uniques = triangles => Array.from(new Set(triangles.flatMap(t => t.slice(0, 3))));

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

// Les sommets sont partagés dans une goutte, jamais entre gouttes distinctes.
// Retrouver les composantes permet de mesurer les corps et les éclats séparément.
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
    const cle = a < b ? a + ':' + b : b + ':' + a;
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

function mesurer(tri) {
  const contour = bord(tri), centre = moyenne(contour);
  let diametre = 0;
  for (const a of contour) for (const b of contour) diametre = Math.max(diametre, Math.hypot(...sub(a, b)));
  return { tri, contour, centre, diametre, rayon: diametre / 2, coulure: diametre > 0.006 };
}
const gouttes = pieces => corps(pieces).flatMap(p => composantes(p).map(mesurer));
const aireProjetee = (tri, n) => tri.reduce((a, t) => a + Math.abs(dot(cross(sub(t[1], t[0]), sub(t[2], t[0])), n)) / 2, 0);
const projection = v => {
  const x = v[0] + 0.61, y = v[1] - 0.779, p = 0.02245;
  const d = x * Math.cos(p) + y * Math.sin(p), u = -x * Math.sin(p) + y * Math.cos(p);
  return [840 + 1314 * v[2] / d, 470.5 - 1314 * u / d];
};

function verifier(pieces, groupes, niveau) {
  assert.ok(Array.isArray(pieces));
  assert.ok(pieces.length > 0, 'surface mouillée non vide');
  assert.ok(somme(pieces) <= 14000, 'budget global de 14 000 triangles, éclats inclus');
  const noms = new Set();
  for (const p of pieces) {
    assert.equal(typeof p.nom, 'string');
    assert.ok(!noms.has(p.nom), 'noms uniques'); noms.add(p.nom);
    assert.equal(p.mat, 1.25);
    if (reflet(p)) {
      assert.equal(p.couleur.length, 3);
      assert.ok(p.couleur.every(x => Number.isFinite(x) && x >= 0.45 && x <= 1), 'petit éclat clair');
      assert.ok(p.couleur[0] >= p.couleur[1] && p.couleur[1] >= p.couleur[2], 'éclat chaud');
    } else assert.deepEqual(Array.from(p.couleur), [0.20, 0.19, 0.18], 'corps sombre');
    assert.ok(groupes.includes(p.groupe), 'groupe hérité du support');
    const normales = new Map();
    for (const t of p.tri) {
      assert.equal(t.length, 6);
      for (const v of t) {
        assert.equal(v.length, 3);
        assert.ok(v.every(Number.isFinite), 'coordonnées et normales sans NaN ni infini');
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
      if (reflet(p)) {
        assert.equal(c.length, 2, 'un petit losange de reflet');
        assert.equal(bord(c).length, 4);
      } else {
        const g = mesurer(c);
        assert.ok(g.coulure ? c.length === 32 : niveau ? c.length === niveau : [6, 12, 32].includes(c.length), 'détail adapté sans changer les dimensions');
        assert.ok(g.contour.length >= 6, 'calotte ou filet ouverts au contact du support');
      }
    }
  }
}

test('plan incliné : relief fini, normales lissées, matière, groupe et niveaux 12/32', () => {
  const surface = plan({ u: [0, -0.10, 0.28] });
  const n = surface.tri[0][3], origine = surface.tri[0][0];
  for (const niveau of [12, 32]) {
    const pieces = creer({ surfaces: [surface], densite: 4000, graine: 19, oeil: OEIL, niveau });
    verifier(pieces, ['coque'], niveau);
    for (const g of gouttes(pieces)) {
      const hauteurs = uniques(g.tri).map(v => dot(sub(v, origine), n));
      assert.ok(Math.min(...hauteurs) >= -1e-7, 'goutte au-dessus du plan');
      assert.ok(Math.max(...hauteurs) > 0.00005, 'relief réel');
      assert.ok(Math.max(...hauteurs) <= 0.0007 + 1e-9, 'relief aplati inférieur à 0,7 mm');
      assert.ok(g.contour.every(p => Math.abs(dot(sub(p, origine), n)) < 1e-9), 'contour posé sur le support');
    }
  }
});

test('capot : des centaines de perles de diamètre 1–4 mm, hauteur exactement 0,35 rayon', t => {
  const surface = plan();
  const pieces = creer({ surfaces: [surface], graine: 19, oeil: OEIL });
  const perles = gouttes(pieces).filter(g => !g.coulure);
  assert.ok(perles.length >= 200, 'des centaines de perles sur 0,09 m² de capot');
  for (const g of perles) {
    assert.ok(g.diametre >= 0.001 - 1e-10 && g.diametre <= 0.004 + 1e-10, 'diamètre physique 1–4 mm');
    const hauteur = Math.max(...uniques(g.tri).map(p => p[1] - 0.6));
    assert.ok(Math.abs(hauteur / g.rayon - 0.35) < 1e-8, 'rapport hauteur/rayon = 0,35');
  }
  t.diagnostic(perles.length + ' perles ; ' + somme(pieces) + ' triangles avec les éclats.');
});

test('coulures : 10–40 mm, largeur fine et écoulement tangent vers l’arrière et le bas', () => {
  const surface = plan({ origine: [0.1, 0.55, -0.25], u: [0, 0, 0.5], v: [0.5, 0.1, 0] });
  const n = surface.tri[0][3], force = [-1, -0.45, 0];
  const courant = unit(force.map((v, i) => v - dot(force, n) * n[i]));
  assert.ok(courant[0] < 0 && courant[1] < 0, 'support choisi pour distinguer arrière et bas');
  const pieces = creer({ surfaces: [surface], densite: 2500, graine: 17, oeil: OEIL, niveau: 12 });
  const toutes = gouttes(pieces), filets = toutes.filter(g => g.coulure);
  assert.ok(filets.length >= 3 && filets.length < toutes.length * 0.15, 'quelques filets parmi les perles');
  for (const g of filets) {
    const contour = g.contour.slice().sort((a, b) => dot(a, courant) - dot(b, courant));
    const debut = contour[0], fin = contour.at(-1), axe = sub(fin, debut);
    const longueur = dot(axe, courant);
    assert.ok(longueur >= 0.010 - 1e-9 && longueur <= 0.040 + 1e-9, 'longueur du filet 10–40 mm');
    assert.ok(dot(unit(axe), courant) > 0.999999, 'axe suivant le vent et la gravité projetés');
    const cote = unit(cross(n, courant)), largeurs = contour.map(p => dot(p, cote));
    assert.ok(Math.max(...largeurs) - Math.min(...largeurs) <= 0.004 + 1e-9, 'largeur de quelques millimètres');
  }
});

test('éclats : pièces distinctes, petite aire, côté éclairé et contact avec les perles', t => {
  const pieces = creer({ surfaces: [plan({ nom: 'pneu-plan' })], densite: 5000, graine: 31, oeil: OEIL, niveau: 12 });
  const perles = gouttes(pieces), eclats = pieces.filter(reflet).flatMap(composantes);
  assert.ok(perles.length > 40);
  assert.equal(eclats.length, perles.length, 'un éclat distinct par perle exposée');
  let maximumAire = 0;
  for (const tri of eclats) {
    const centre = moyenne(uniques(tri));
    const g = perles.reduce((a, b) => Math.hypot(centre[0] - a.centre[0], centre[2] - a.centre[2]) < Math.hypot(centre[0] - b.centre[0], centre[2] - b.centre[2]) ? a : b);
    const decalage = [centre[0] - g.centre[0], 0, centre[2] - g.centre[2]];
    assert.ok(dot(decalage, SOLEIL) > 0, 'éclat du côté du soleil, même quand le regard change son orientation');
    const rapport = aireProjetee(tri, [0, 1, 0]) / aireProjetee(g.tri, [0, 1, 0]);
    maximumAire = Math.max(maximumAire, rapport);
    assert.ok(rapport < 0.04, 'moins de 4 % de l’aire du contour réel de la perle');
    for (const q of uniques(tri)) {
      let ecart = null;
      for (const f of g.tri) {
        const a = sub(f[1], f[0]), b = sub(f[2], f[0]), w = sub(q, f[0]);
        const det = a[0] * b[2] - a[2] * b[0];
        if (Math.abs(det) < 1e-20) continue;
        const u = (w[0] * b[2] - w[2] * b[0]) / det, v = (a[0] * w[2] - a[2] * w[0]) / det;
        if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) {
          ecart = q[1] - (f[0][1] + u * a[1] + v * b[1]); break;
        }
      }
      assert.ok(ecart !== null && ecart > 0 && ecart < 0.000015, 'éclat posé sur le maillage, séparation inférieure à 15 µm');
    }
  }
  t.diagnostic('Aire claire maximale : ' + (maximumAire * 100).toFixed(2) + ' % du contour réel de la perle.');
});

test('cylindre : gouttes sur le dessus, normales interpolées et groupe de roue', () => {
  const surface = cylindre(32);
  const pieces = creer({ surfaces: [surface], densite: 5000, graine: 71, oeil: OEIL });
  verifier(pieces, ['roue-avant']);
  const perles = gouttes(pieces);
  assert.ok(perles.length > 40);
  for (const g of perles) {
    const p = g.centre, contour = g.contour;
    assert.ok(p[1] >= 0.4 - 0.002, 'pas de dépôt sous la roue');
    assert.ok(Math.abs(Math.hypot(p[0] - 0.6, p[1] - 0.4) - 0.24) < 0.003, 'contact sur le cylindre facetté');
    const normalePose = unit(cross(sub(contour[1], contour[0]), sub(contour[2], contour[0])));
    const radiale = unit([p[0] - 0.6, p[1] - 0.4, 0]);
    assert.ok(Math.abs(dot(normalePose, radiale)) > 0.9995, 'pose suivant la normale lissée');
  }
  assert.ok(perles.some(g => g.centre[0] < 0.5) && perles.some(g => g.centre[0] > 0.7), 'deux côtés de la courbure échantillonnés');
});

test('coque courbe : le contour des coulures reste sur les triangles du support', () => {
  const surface = cylindre(32); surface.nom = 'coque-courbe'; surface.groupe = 'coque';
  const pieces = creer({ surfaces: [surface], densite: 4000, graine: 73, oeil: OEIL, niveau: 12 });
  const filets = gouttes(pieces).filter(g => g.coulure);
  assert.ok(filets.length >= 2, 'plusieurs filets franchissent les facettes');
  for (const g of filets) for (const p of g.contour) {
    const pose = surface.tri.some(f => {
      const u = sub(f[1], f[0]), v = sub(f[2], f[0]), w = sub(p, f[0]), n = unit(cross(u, v));
      if (Math.abs(dot(w, n)) > 1e-8) return false;
      const uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), den = uu * vv - uv * uv;
      const b = (vv * dot(w, u) - uv * dot(w, v)) / den, c = (uu * dot(w, v) - uv * dot(w, u)) / den;
      return b >= -1e-7 && c >= -1e-7 && b + c <= 1 + 1e-7;
    });
    assert.ok(pose, 'aucun bord de filet flottant ni prolongé hors du support');
  }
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
  assert.deepEqual(Object.keys(contexte.BITUME.poste.gouttes), ['creer'], 'interface du module conservée');
});

test('noms des corps et groupes conservés, y compris deux surfaces de même nom', () => {
  const surfaces = [plan({ groupe: 'coque-g' }), plan({ origine: [0.1, 0.6, 0.3], groupe: 'coque-d' })];
  const pieces = creer({ surfaces, densite: 1000, graine: 5, oeil: OEIL });
  for (let i = 0; i < surfaces.length; i++) {
    const nom = 'gouttes-capot-' + i;
    assert.ok(pieces.some(p => p.nom === nom && p.groupe === surfaces[i].groupe), 'nom du corps historique');
    assert.ok(pieces.some(p => p.nom === nom + '-eclats' && p.groupe === surfaces[i].groupe), 'éclat attaché au même groupe');
  }
});

test('surface vide, triangles invalides, densité nulle, faces descendantes et normales de repli', () => {
  assert.equal(creer().length, 0);
  assert.equal(creer(null).length, 0);
  assert.equal(creer({ surfaces: [] }).length, 0);
  for (const densite of [0, -1, NaN, Infinity]) assert.equal(creer({ surfaces: [plan()], densite }).length, 0);
  const bas = plan({ u: [0, 0, -0.3] });
  assert.equal(creer({ surfaces: [bas], densite: 10000 }).length, 0);
  const nul = plan(); nul.tri = [[[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[NaN, 0, 0], [1, 0, 0], [0, 1, 0]], null];
  assert.equal(creer({ surfaces: [null, {}, nul], densite: 10000 }).length, 0);
  const surface = plan();
  for (const t of surface.tri) t.splice(3, 3, [NaN, 0, 0], [0, 0, 0], [0, Infinity, 0]);
  const pieces = creer({ surfaces: [surface], densite: 1000, graine: NaN, oeil: [NaN, 0, 0] });
  verifier(pieces, ['coque']);
});

test('échantillonnage par aire et préférence aux faces tournées vers le haut', () => {
  const petit = plan({ origine: [0.1, 0.6, -0.4], u: [0, 0, 0.2], v: [0.2, 0, 0], groupe: 'petit' });
  const grand = plan({ origine: [0.1, 0.6, 0.1], u: [0, 0, 0.4], v: [0.4, 0, 0], groupe: 'grand' });
  const vertical = plan({ origine: [0.1, 0.4, -0.8], u: [0, 0, 0.2], v: [0, 0.2, 0], groupe: 'vertical' });
  const pieces = creer({ surfaces: [petit, grand, vertical], densite: 2400, graine: 104, oeil: OEIL, niveau: 12 });
  const compte = groupe => corps(pieces).filter(p => p.groupe === groupe).reduce((n, p) => n + composantes(p).length, 0);
  assert.ok(compte('petit') > 15);
  assert.ok(compte('grand') / compte('petit') > 2.7 && compte('grand') / compte('petit') < 5.3, 'quatre fois plus d’aire, pas quatre fois plus de triangles');
  assert.ok(compte('vertical') < compte('petit') * 0.85, 'moins de pluie sur les faces verticales');
});

test('dépôt plus dense sur la carrosserie que sur la gomme et le métal', () => {
  const surfaces = [
    plan({ nom: 'capot', groupe: 'peinture', origine: [0.1, 0.6, -0.7] }),
    plan({ nom: 'pneu', groupe: 'gomme' }),
    plan({ nom: 'chrome', groupe: 'metal', origine: [0.1, 0.6, 0.4] })
  ];
  const pieces = creer({ surfaces, densite: 3500, graine: 13, oeil: OEIL, niveau: 12 });
  const compte = groupe => corps(pieces).filter(p => p.groupe === groupe).reduce((n, p) => n + composantes(p).length, 0);
  assert.ok(compte('gomme') > 15 && compte('metal') > 10, 'les autres supports restent mouillés');
  assert.ok(compte('peinture') > compte('gomme') * 2 && compte('peinture') > compte('metal') * 3, 'priorité au capot');
});

test('flanc vertical : davantage de perles en haut qu’en bas', () => {
  const surface = plan({ nom: 'flanc', origine: [0.1, 0.2, 0.3], u: [0.6, 0, 0], v: [0, 0.6, 0] });
  const toutes = gouttes(creer({ surfaces: [surface], densite: 5500, graine: 47, oeil: OEIL, niveau: 12 }));
  const haut = toutes.filter(g => g.centre[1] > 0.6).length, bas = toutes.filter(g => g.centre[1] < 0.4).length;
  assert.ok(bas > 20, 'zone basse échantillonnée');
  assert.ok(haut > bas * 1.3, 'le haut des flancs reçoit davantage de pluie');
});

test('espacement Poisson : les petites perles ne se superposent pas', () => {
  const pieces = creer({ surfaces: [plan()], densite: 16000, graine: 53, oeil: OEIL, niveau: 12 });
  const perles = gouttes(pieces).filter(g => !g.coulure);
  assert.ok(perles.length > 200);
  for (let i = 0; i < perles.length; ++i) for (let j = 0; j < i; ++j) {
    const a = perles[i], b = perles[j], distance = Math.hypot(...sub(a.centre, b.centre));
    assert.ok(distance > a.rayon + b.rayon, 'disques distincts malgré la forte densité');
  }
});

test('oeil : le détail change sans agrandir les perles physiques ; tailles sous-pixel autorisées', () => {
  const surface = plan({ origine: [3, 0.6, -0.2], u: [0, 0, 0.4], v: [0.4, 0, 0] });
  const options = { surfaces: [surface], densite: 1000, graine: 83, oeil: OEIL };
  const proches = creer({ ...options, oeil: [2.4, 0.779, 0], niveau: 12 });
  const lointaines = creer({ ...options, oeil: [-20, 0.779, 0], niveau: 12 });
  assert.equal(JSON.stringify(corps(proches)), JSON.stringify(corps(lointaines)), 'aucune taille imposée en pixels par la distance');
  const autoPres = gouttes(creer({ ...options, oeil: [2.4, 0.779, 0] })), autoLoin = gouttes(creer({ ...options, oeil: [-20, 0.779, 0] }));
  assert.equal(autoPres.length, autoLoin.length, 'les petites perles ne sont pas supprimées au loin');
  for (let i = 0; i < autoPres.length; i++) {
    assert.ok(Math.hypot(...sub(autoPres[i].centre, autoLoin[i].centre)) < 1e-10, 'pose indépendante du détail');
    assert.ok(Math.abs(autoPres[i].diametre - autoLoin[i].diametre) < 1e-10, 'diamètre indépendant du détail');
  }
  const pieces = creer(options), perles = gouttes(pieces).filter(g => !g.coulure);
  let sousPixel = 0;
  for (const g of perles) {
    const points = uniques(g.tri).map(projection);
    const large = Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0]));
    const haut = Math.max(...points.map(p => p[1])) - Math.min(...points.map(p => p[1]));
    if (Math.max(large, haut) < 1) sousPixel++;
    assert.ok(g.diametre <= 0.004 + 1e-10);
  }
  assert.ok(sousPixel > perles.length / 2, 'la majorité reste fine à distance dans la caméra de référence');
});

test('budget global à forte densité sur plusieurs surfaces et mesure de construction', t => {
  const surfaces = [plan({ origine: [0, 0.6, -0.5], u: [0, 0, 1], v: [1, 0, 0] }), cylindre()];
  for (const niveau of [12, 32, 'auto']) {
    const pieces = creer({ surfaces, densite: 1000000, graine: 129, oeil: OEIL, niveau });
    assert.ok(somme(pieces) > 13000 && somme(pieces) <= 14000, 'budget partagé entre toutes les surfaces et tous les matériaux');
  }
  const options = { surfaces, densite: 1000000, graine: 129, oeil: OEIL, niveau: 32 };
  const durees = [], comptes = [];
  for (let i = 0; i < 3; ++i) {
    const debut = performance.now(), pieces = creer(options);
    durees.push(performance.now() - debut); comptes.push(somme(pieces));
  }
  assert.ok(comptes.every(n => n === comptes[0]), 'aucune sortie arrêtée selon l’horloge');
  durees.sort((a, b) => a - b);
  t.diagnostic(comptes[0] + ' triangles ; construction médiane ' + durees[1].toFixed(2) + ' ms sur ce runtime Node (3 appels, sans seuil matériel).');
});
