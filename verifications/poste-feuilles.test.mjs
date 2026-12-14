// Mission 10 : feuilles d'érable au sol, module autonome et deux budgets de détail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';

const chemin = new URL('../src/poste/feuilles.js', import.meta.url);
const programme = new Script(readFileSync(chemin, 'utf8'), { filename: chemin.pathname });
const GRAINES = [0, 1, 7, 47, -17, 20261214, 0x7fffffff, 0xffffffff];
const BUDGETS = [3200, 700];
const TOL = 1e-8;

function charger() {
  const interdit = () => { throw new Error('Dépendance ambiante interdite dans feuilles'); };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value: interdit });
  const voisin = Object.freeze({ intact: true });
  const contexte = createContext({
    BITUME: { poste: { voisin }, voisin },
    Math: maths,
    Date: class { constructor() { interdit(); } static now() { interdit(); } },
    performance: Object.freeze({ now: interdit }),
    fetch: interdit,
    XMLHttpRequest: interdit,
    WebSocket: interdit,
    Image: interdit,
    require: interdit,
    setTimeout: interdit,
    setInterval: interdit
  });
  programme.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.voisin, voisin, 'autres modules préservés');
  assert.equal(contexte.BITUME.poste.voisin, voisin, 'autres pièces préservées');
  const feuilles = contexte.BITUME.poste.feuilles;
  assert.equal(typeof feuilles?.creer, 'function', 'API creer accessible sans moteur ni DOM');
  return feuilles;
}

const F = charger();
const cache = new Map();
function creer(graine, niveau) {
  const cle = graine + ':' + niveau;
  if (!cache.has(cle)) cache.set(cle, F.creer(Object.freeze({ graine, niveau })));
  return cache.get(cle);
}
const nombreTriangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const serialiser = pieces => JSON.stringify(pieces);
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const produit = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function vecteur(v, message) {
  assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), message);
}

function mesurer(piece) {
  const uniques = new Map();
  for (const tri of piece.tri) for (const p of tri.slice(0, 3)) uniques.set(p.join(','), p);
  const points = [...uniques.values()];
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let a = 0; a < 3; a++) {
    min[a] = Math.min(min[a], p[a]);
    max[a] = Math.max(max[a], p[a]);
  }
  let diametre2 = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const dx = points[i][0] - points[j][0], dz = points[i][2] - points[j][2];
    diametre2 = Math.max(diametre2, dx * dx + dz * dz);
  }
  return { min, max, diametre: Math.sqrt(diametre2),
    centre: [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2] };
}


// Reconstitution par les arêtes, sans supposer le nombre ni l'ordre des triangles.
// Le limbe est la plus grande composante reliée par des arêtes ; le pétiole peut
// lui être attaché par un seul sommet et ne compte pas comme un sixième lobe.
function contourLimbe(piece) {
  const points = [], positions = new Map(), aretes = new Map();
  const triangles = piece.tri.map(tri => tri.slice(0, 3).map(p => {
    const cle = p.join(',');
    if (!positions.has(cle)) { positions.set(cle, points.length); points.push(p); }
    return positions.get(cle);
  }));
  triangles.forEach((tri, i) => {
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3], cle = [Math.min(a, b), Math.max(a, b)].join(':');
      if (!aretes.has(cle)) aretes.set(cle, { a, b, triangles: [] });
      aretes.get(cle).triangles.push(i);
    }
  });
  const liens = triangles.map(() => []);
  for (const a of aretes.values()) {
    assert.ok(a.triangles.length <= 2, piece.nom + ' : arête non multiple');
    if (a.triangles.length === 2) {
      const [i, j] = a.triangles;
      liens[i].push(j); liens[j].push(i);
    }
  }
  const vus = new Set();
  let limbe = [];
  for (let i = 0; i < triangles.length; i++) if (!vus.has(i)) {
    const pile = [i], composante = [];
    vus.add(i);
    while (pile.length) {
      const j = pile.pop(); composante.push(j);
      for (const k of liens[j]) if (!vus.has(k)) { vus.add(k); pile.push(k); }
    }
    if (composante.length > limbe.length) limbe = composante;
  }
  const selection = new Set(limbe), bord = new Map();
  for (const { a, b, triangles: voisins } of aretes.values()) {
    if (voisins.filter(i => selection.has(i)).length !== 1) continue;
    if (!bord.has(a)) bord.set(a, []);
    if (!bord.has(b)) bord.set(b, []);
    bord.get(a).push(b); bord.get(b).push(a);
  }
  assert.ok([...bord.values()].every(v => v.length === 2), piece.nom + ' : contour simple');
  const depart = bord.keys().next().value, ordre = [];
  let precedent = -1, courant = depart;
  do {
    ordre.push(courant);
    const suivant = bord.get(courant).find(i => i !== precedent);
    precedent = courant; courant = suivant;
    assert.ok(ordre.length <= bord.size, piece.nom + ' : contour fermé');
  } while (courant !== depart);
  assert.equal(ordre.length, bord.size, piece.nom + ' : un seul contour du limbe');
  return ordre.map(i => [points[i][0], points[i][2]]);
}

function nombreLobes(contour) {
  // Une pointe majeure domine les sinus voisins de plus de 6 % du diamètre.
  // La proéminence radiale écarte les petites dents, même avec un contour détaillé.
  const origine = contour[0], p = contour.map(a => [a[0] - origine[0], a[1] - origine[1]]);
  let aire = 0, cx = 0, cz = 0, diametre = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], poids = a[0] * b[1] - b[0] * a[1];
    aire += poids; cx += (a[0] + b[0]) * poids; cz += (a[1] + b[1]) * poids;
    for (const q of p) diametre = Math.max(diametre, Math.hypot(a[0] - q[0], a[1] - q[1]));
  }
  cx /= 3 * aire; cz /= 3 * aire;
  const rayons = p.map(a => Math.hypot(a[0] - cx, a[1] - cz)), n = rayons.length;
  let lobes = 0;
  for (let i = 0; i < n; i++) {
    if (!(rayons[i] >= rayons[(i + n - 1) % n] && rayons[i] > rayons[(i + 1) % n])) continue;
    const creux = [];
    for (const sens of [-1, 1]) {
      let minimum = rayons[i];
      for (let j = 1; j < n; j++) {
        const r = rayons[(i + sens * j + n) % n];
        if (r > rayons[i]) break;
        minimum = Math.min(minimum, r);
      }
      creux.push(minimum);
    }
    if (rayons[i] - Math.max(...creux) > 0.06 * diametre) lobes++;
  }
  return lobes;
}

const orientation2D = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function aireCommune(a, b) {
  // Découpage convexe exact : les arêtes communes ont une aire nulle.
  let polygone = a;
  const signe = Math.sign(orientation2D(...b));
  for (let i = 0; i < 3; i++) {
    const debut = b[i], fin = b[(i + 1) % 3], sortie = [];
    for (let j = 0; j < polygone.length; j++) {
      const p = polygone[j], q = polygone[(j + 1) % polygone.length];
      const dp = signe * orientation2D(debut, fin, p), dq = signe * orientation2D(debut, fin, q);
      const dedansP = dp >= 0, dedansQ = dq >= 0;
      if (dedansP) sortie.push(p);
      if (dedansP !== dedansQ) {
        const t = dp / (dp - dq);
        sortie.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
    polygone = sortie;
    if (polygone.length < 3) return 0;
  }
  let aire = 0;
  for (let i = 1; i < polygone.length - 1; i++) aire += orientation2D(polygone[0], polygone[i], polygone[i + 1]);
  return Math.abs(aire) / 2;
}

test('module autonome : 60 pièces nommées, quatre teintes linéaires et une matière par pièce', () => {
  for (const niveau of [0, 1]) for (const graine of GRAINES) {
    const pieces = creer(graine, niveau);
    assert.ok(Array.isArray(pieces));
    assert.equal(pieces.length, 60, '60 feuilles aux deux niveaux');
    assert.equal(new Set(pieces.map(p => p.nom)).size, 60, 'noms uniques');
    for (const p of pieces) {
      assert.match(p.nom, /^poste-feuilles-\d+$/);
      assert.equal(p.groupe, 'feuilles');
      assert.equal(p.mat, 27, 'matière feuillage');
      vecteur(p.couleur, p.nom + ' : couleur finie');
      assert.ok(p.couleur.every(v => v >= 0 && v <= 1), 'couleur linéaire bornée');
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, 'géométrie présente');
    }
    assert.equal(new Set(pieces.map(p => JSON.stringify(p.couleur))).size, 4,
      'ocre, rouille, brun et or présents');
  }
});

test('sommets finis, triangles non dégénérés, normales unitaires et faces vers le haut', () => {
  for (const niveau of [0, 1]) for (const graine of GRAINES) {
    for (const p of creer(graine, niveau)) for (const [i, tri] of p.tri.entries()) {
      const repere = p.nom + ', niveau ' + niveau + ', graine ' + graine + ', triangle ' + i;
      assert.ok(Array.isArray(tri) && tri.length === 6, repere + ' : format [A,B,C,nA,nB,nC]');
      for (let v = 0; v < 6; v++) vecteur(tri[v], repere + ' : vecteur ' + v + ' fini');
      const normaleFace = produit(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      const longueurFace = Math.hypot(...normaleFace);
      assert.ok(longueurFace > 1e-12, repere + ' : aire non nulle');
      assert.ok(normaleFace[1] > 0, repere + ' : dessus orienté vers +y');
      for (const n of tri.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, repere + ' : normale unitaire');
        assert.ok(n[1] > 0, repere + ' : normale supérieure');
        assert.ok(scalaire(normaleFace, n) / longueurFace > 0, repere + ' : normale cohérente avec la face');
      }
    }
  }
});

test('budgets : niveau 0 au plus 3200 triangles et niveau 1 au plus 700', () => {
  for (const graine of GRAINES) {
    const nombres = [0, 1].map(niveau => nombreTriangles(creer(graine, niveau)));
    for (const niveau of [0, 1]) {
      assert.ok(nombres[niveau] > 0 && nombres[niveau] <= BUDGETS[niveau],
        'graine ' + graine + ', niveau ' + niveau + ' : ' + nombres[niveau] + ' triangles');
    }
    assert.ok(nombres[1] < nombres[0], 'allègement effectif');
  }
});

test('cotes : carré centré de 4 m, feuilles de 6 à 11 cm et appui à 2 mm', () => {
  for (const niveau of [0, 1]) for (const graine of GRAINES) {
    for (const p of creer(graine, niveau)) {
      const m = mesurer(p), repere = p.nom + ', niveau ' + niveau + ', graine ' + graine;
      assert.ok(m.min[0] >= -2 - TOL && m.max[0] <= 2 + TOL, repere + ' : emprise x');
      assert.ok(m.min[2] >= -2 - TOL && m.max[2] <= 2 + TOL, repere + ' : emprise z');
      assert.ok(Math.abs(m.min[1] - 0.002) <= TOL, repere + ' : appui à 2 mm');
      assert.ok(m.max[1] <= 0.018 + TOL, repere + ' : courbure limitée');
      // Diamètre projeté : reste indépendant de l'angle de la feuille, pétiole compris.
      assert.ok(m.diametre >= 0.06 - TOL && m.diametre <= 0.11 + TOL,
        repere + ' : diamètre ' + m.diametre + ' m');
    }
  }
});

test('répartition : accumulation vers x = +2, sans pondération par les triangles', () => {
  for (const graine of GRAINES) {
    const centres = creer(graine, 0).map(p => mesurer(p).centre);
    const positif = centres.filter(c => c[0] >= 0).length;
    const avant = centres.filter(c => c[0] >= 1).length;
    const arriere = centres.filter(c => c[0] < -1).length;
    assert.ok(positif > centres.length / 2, 'graine ' + graine + ' : majorité vers +x');
    assert.ok(avant > arriere, 'graine ' + graine + ' : bande +2 plus dense que bande -2');
    assert.ok(centres.some(c => c[0] < -1) && centres.some(c => c[0] > 1),
      'les deux extrémités du tapis sont occupées');
    assert.ok(centres.some(c => c[1] < -1) && centres.some(c => c[1] > 1),
      'répartition sur la largeur du tapis');
  }
});

test('les niveaux de détail conservent les 60 feuilles, leurs teintes et leurs emplacements', () => {
  for (const graine of GRAINES) {
    const detail = creer(graine, 0);
    const loin = new Map(creer(graine, 1).map(p => [p.nom, p]));
    for (const p of detail) {
      const q = loin.get(p.nom);
      assert.ok(q, p.nom + ' existe au niveau 1');
      assert.equal(JSON.stringify(p.couleur), JSON.stringify(q.couleur), 'teinte stable');
      const a = mesurer(p), b = mesurer(q);
      // Le contour simplifié peut déplacer légèrement le centre de sa boîte.
      assert.ok(Math.hypot(a.centre[0] - b.centre[0], a.centre[1] - b.centre[1]) <= 0.015,
        p.nom + ' : pas de déplacement de la feuille au changement de niveau');
      assert.ok(Math.abs(a.diametre - b.diametre) <= 0.01, p.nom + ' : taille conservée');
    }
  }
});

test('déterminisme : graine, appels indépendants, contexte neuf et options par défaut', () => {
  const autre = charger();
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ graine: 47, niveau });
    const initial = serialiser(F.creer(options));
    F.creer({ graine: -17, niveau: 1 - niveau });
    assert.equal(serialiser(F.creer(options)), initial, 'ordre des appels sans effet');
    assert.equal(serialiser(autre.creer(options)), initial, 'même géométrie dans un contexte neuf');
    assert.notEqual(serialiser(F.creer({ graine: 48, niveau })), initial, 'la graine agit');
    const modifiable = F.creer(options);
    modifiable[0].tri[0][0][0] += 100;
    modifiable[0].couleur[0] = 100;
    assert.equal(serialiser(F.creer(options)), initial, 'aucune sortie mutable partagée entre créations');
  }
  const defaut = F.creer();
  assert.equal(defaut.length, 60);
  assert.equal(serialiser(defaut), serialiser(F.creer({})), 'options omises ou vides');
  assert.equal(serialiser(defaut), serialiser(autre.creer()), 'défaut reproductible');
  assert.ok(nombreTriangles(defaut) <= BUDGETS[0]);
});

test('lissage : normales identiques aux positions communes dans chaque feuille', () => {
  for (const niveau of [0, 1]) for (const graine of GRAINES) {
    for (const p of creer(graine, niveau)) {
      const normales = new Map();
      let partages = 0;
      for (const tri of p.tri) for (let i = 0; i < 3; i++) {
        const cle = tri[i].join(','), n = tri[i + 3], precedent = normales.get(cle);
        if (precedent) {
          partages++;
          assert.ok(Math.hypot(...soustraire(n, precedent)) < 1e-7,
            p.nom + ', niveau ' + niveau + ', graine ' + graine + ' : raccord lissé');
        } else normales.set(cle, n);
      }
      assert.ok(partages > 0, p.nom + ' : sommets partagés présents');
    }
  }
});

test('silhouette : cinq lobes majeurs conservés aux deux niveaux', () => {
  for (const niveau of [0, 1]) for (const graine of GRAINES) {
    for (const p of creer(graine, niveau)) {
      assert.equal(nombreLobes(contourLimbe(p)), 5,
        p.nom + ', niveau ' + niveau + ', graine ' + graine + ' : cinq lobes');
    }
  }
});

test('limbe et pétiole : aucune paire de triangles ne se recouvre dans une feuille', () => {
  for (const niveau of [0, 1]) for (const graine of GRAINES) {
    for (const p of creer(graine, niveau)) {
      const triangles = p.tri.map(tri => tri.slice(0, 3).map(v => [v[0], v[2]]));
      for (let i = 0; i < triangles.length; i++) for (let j = i + 1; j < triangles.length; j++) {
        assert.ok(aireCommune(triangles[i], triangles[j]) < 1e-12,
          p.nom + ', niveau ' + niveau + ', graine ' + graine + ' : recouvrement ' + i + '/' + j);
      }
    }
  }
});

