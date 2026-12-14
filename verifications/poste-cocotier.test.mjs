import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/cocotier.js', import.meta.url), 'utf8');
const BUDGETS = [6000, 1100, 150];
const MATERIAUX = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);

function charger() {
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', {
    value() { throw new Error('Le générateur ne doit pas appeler Math.random.'); }
  });
  Object.freeze(math);
  const voisin = { conserve: true };
  const sandbox = { Math: math, BITUME: { voisin, poste: { temoin: voisin } } };
  for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require']) {
    Object.defineProperty(sandbox, nom, {
      get() { throw new Error(`Accès interdit à ${nom} dans le module autonome.`); }
    });
  }
  const contexte = vm.createContext(sandbox);
  new vm.Script(source, { filename: 'src/poste/cocotier.js' }).runInContext(contexte, { timeout: 10000 });
  assert.equal(typeof contexte.BITUME.poste.cocotier?.creer, 'function');
  assert.equal(contexte.BITUME.voisin, voisin, 'Le module conserve les autres modules BITUME.');
  assert.equal(contexte.BITUME.poste.temoin, voisin, 'Le module conserve les autres pièces du poste.');
  return {
    creer(options) {
      // La fonction conserve les globals interdits de sa VM. Ce test contrôle la
      // géométrie, pas un délai mural dépendant de la charge des rendus sur l'hôte.
      return contexte.BITUME.poste.cocotier.creer(options);
    }
  };
}

const module = charger();
const serialiser = (options) => JSON.stringify(module.creer(options));

function vecteur(v, message) {
  assert.ok(Array.isArray(v) && v.length === 3, `${message} : vecteur à trois composantes`);
  for (const nombre of v) assert.ok(Number.isFinite(nombre), `${message} : composante finie`);
}

function examiner(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'Le cocotier possède des pièces.');
  const noms = new Set();
  const palmes = new Set();
  const palmesVertes = new Set();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let stipe = 0;
  let noix = 0;
  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string');
    assert.match(piece.nom, /^poste-cocotier-[a-z0-9-]+$/);
    assert.ok(!noms.has(piece.nom), `Nom unique : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'cocotier');
    assert.ok(MATERIAUX.has(piece.mat), `${piece.nom} : matière connue`);
    vecteur(piece.couleur, `${piece.nom} couleur`);
    assert.ok(piece.couleur.every(v => v >= 0 && v <= 1), `${piece.nom} : couleur linéaire bornée`);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : géométrie non vide`);
    triangles += piece.tri.length;
    if (piece.nom.startsWith('poste-cocotier-stipe-')) stipe += piece.tri.length;
    if (piece.nom.startsWith('poste-cocotier-noix-')) noix += piece.tri.length;
    const palme = /^poste-cocotier-palme-(\d{2})(?:-|$)/.exec(piece.nom);
    if (palme) {
      palmes.add(Number(palme[1]));
      if (piece.mat === 27) palmesVertes.add(Number(palme[1]));
    }
    for (const tri of piece.tri) {
      assert.ok(Array.isArray(tri) && tri.length === 6, `${piece.nom} : triangle [A,B,C,nA,nB,nC]`);
      for (let j = 0; j < 6; j++) vecteur(tri[j], `${piece.nom} vecteur ${j}`);
      for (let j = 0; j < 3; j++) {
        for (let axe = 0; axe < 3; axe++) {
          min[axe] = Math.min(min[axe], tri[j][axe]);
          max[axe] = Math.max(max[axe], tri[j][axe]);
        }
        assert.ok(Math.abs(Math.hypot(...tri[j + 3]) - 1) < 1e-6, `${piece.nom} : normale unitaire`);
      }
      const u = tri[1].map((v, i) => v - tri[0][i]);
      const v = tri[2].map((c, i) => c - tri[0][i]);
      const normaleFace = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const aireDouble = Math.hypot(...normaleFace);
      assert.ok(aireDouble > 1e-12, `${piece.nom} : triangle non dégénéré`);
      for (const n of tri.slice(3)) {
        const accord = normaleFace[0] * n[0] + normaleFace[1] * n[1] + normaleFace[2] * n[2];
        assert.ok(accord > 0, `${piece.nom} : normales accordées au sens de la face`);
      }
    }
  }
  assert.ok(triangles <= BUDGETS[niveau], `Niveau ${niveau} : ${triangles} triangles <= ${BUDGETS[niveau]}`);
  assert.ok(stipe > 0, 'Le stipe est présent.');
  assert.ok(noix > 0, 'Les noix sont présentes.');
  assert.deepEqual([...palmes].sort((a, b) => a - b), Array.from({ length: 16 }, (_, i) => i), 'Seize palmes distinctes.');
  assert.equal(palmesVertes.size, 16, 'Chaque palme possède du feuillage.');
  assert.ok(Math.abs(min[1]) <= 1e-8, `Le pied repose sur y=0, minimum ${min[1]}.`);
  const hauteur = max[1] - min[1];
  assert.ok(hauteur >= 10.9 && hauteur <= 11.1, `Hauteur attendue : 11 m, obtenue ${hauteur}.`);
  for (const axe of [0, 2]) {
    const largeur = max[axe] - min[axe];
    assert.ok(largeur > 2 && largeur < 12, `Envergure plausible sur l'axe ${axe} : ${largeur} m.`);
  }
  return { triangles, min, max };
}

const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vectoriel = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clePosition = p => p.join(',');
const normaleTriangle = tri => vectoriel(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));

function positionsUniques(triangles) {
  return [...new Map(triangles.flatMap(tri => tri.slice(0, 3).map(p => [clePosition(p), p]))).values()];
}

function centrePoints(points) {
  return [0, 1, 2].map(axe => points.reduce((somme, p) => somme + p[axe], 0) / points.length);
}

function enveloppe(points) {
  const min = [0, 1, 2].map(axe => Math.min(...points.map(p => p[axe])));
  const max = [0, 1, 2].map(axe => Math.max(...points.map(p => p[axe])));
  return { min, max, taille: max.map((v, i) => v - min[i]) };
}

// Une surface fermée, connexe, aux arêtes orientées en sens opposés, avec un
// volume positif distingue un stipe extérieur d'un maillage entièrement inversé.
function verifierSolide(triangles, nom) {
  const points = positionsUniques(triangles);
  const indices = new Map(points.map((p, i) => [clePosition(p), i]));
  const voisins = points.map(() => new Set());
  const aretes = new Map();
  const origine = centrePoints(points);
  let volumeSix = 0;
  for (const tri of triangles) {
    const ids = tri.slice(0, 3).map(p => indices.get(clePosition(p)));
    for (let i = 0; i < 3; i++) {
      const a = ids[i], b = ids[(i + 1) % 3];
      const cle = `${Math.min(a, b)}:${Math.max(a, b)}`;
      const arete = aretes.get(cle) || { nombre: 0, sens: 0 };
      arete.nombre++;
      arete.sens += a < b ? 1 : -1;
      aretes.set(cle, arete);
      voisins[a].add(b);
      voisins[b].add(a);
    }
    volumeSix += produit(soustraire(tri[0], origine), vectoriel(soustraire(tri[1], origine), soustraire(tri[2], origine)));
  }
  for (const arete of aretes.values()) {
    assert.equal(arete.nombre, 2, `${nom} : volume fermé, sans arête libre ni face superposée`);
    assert.equal(arete.sens, 0, `${nom} : orientation cohérente des faces voisines`);
  }
  const vus = new Set([0]), pile = [0];
  while (pile.length > 0) {
    for (const voisin of voisins[pile.pop()]) if (!vus.has(voisin)) { vus.add(voisin); pile.push(voisin); }
  }
  assert.equal(vus.size, points.length, `${nom} : une seule surface connexe`);
  assert.ok(volumeSix > 1e-8, `${nom} : volume signé positif, faces tournées vers l'extérieur`);
}

function geometre(pieces) {
  const trianglesStipe = pieces.filter(p => p.nom.startsWith('poste-cocotier-stipe-')).flatMap(p => p.tri);
  const stipe = positionsUniques(trianglesStipe);
  const yHaut = Math.max(...stipe.map(p => p[1]));
  const couronne = centrePoints(stipe.filter(p => p[1] >= yHaut - 0.25));
  const pied = stipe.filter(p => Math.abs(p[1]) < 1e-8);
  const rayonPied = Math.max(...pied.map(p => Math.hypot(p[0], p[2])));
  const noix = new Map(pieces.filter(p => p.nom.startsWith('poste-cocotier-noix-'))
    .map(p => [p.nom, centrePoints(positionsUniques(p.tri))]));
  return { couronne, rayonPied, noix, boite: enveloppe(positionsUniques(pieces.flatMap(p => p.tri))) };
}

for (const niveau of [0, 1, 2]) {
  test(`niveau ${niveau} : format, nombres finis, normales, seize palmes, cotes et budget`, () => {
    for (const graine of [0, 1, 37, 20261214, -123456, 'corail']) examiner(module.creer({ graine, niveau }), niveau);
  });

  test(`niveau ${niveau} : déterminisme, indépendance de l'ordre des appels et variation de graine`, () => {
    const options = Object.freeze({ graine: 37, niveau });
    const attendu = serialiser(options);
    assert.equal(serialiser(options), attendu);
    module.creer({ graine: 98765, niveau: (niveau + 1) % 3 });
    assert.equal(serialiser(options), attendu, 'Un appel intermédiaire ne déplace pas la séquence aléatoire.');
    assert.equal(JSON.stringify(charger().creer(options)), attendu, 'Une autre instance produit le même arbre.');
    assert.notEqual(serialiser({ graine: 1, niveau }), attendu, 'La graine influence la forme.');
    assert.notEqual(serialiser({ graine: 0, niveau }), attendu, 'La graine zéro est valide.');
    assert.equal(serialiser({ graine: 'corail', niveau }), serialiser({ graine: 'corail', niveau }));
  });
}

test('les niveaux de détail réduisent réellement le nombre de triangles', () => {
  const comptes = [0, 1, 2].map(niveau => module.creer({ graine: 37, niveau }).reduce((n, piece) => n + piece.tri.length, 0));
  assert.ok(comptes[0] > comptes[1] && comptes[1] > comptes[2], `Comptes décroissants : ${comptes.join(', ')}.`);
});

test('les options absentes ou invalides ont des valeurs par défaut stables', () => {
  const defaut = serialiser({ graine: 37, niveau: 0 });
  assert.equal(serialiser(), defaut);
  assert.equal(serialiser({}), defaut);
  assert.equal(serialiser(null), defaut);
  for (const graine of [undefined, null, NaN, Infinity, -Infinity, {}, []]) {
    assert.equal(serialiser({ graine, niveau: 0 }), defaut, `Graine invalide : ${String(graine)}.`);
  }
  for (const niveau of [undefined, null, NaN, Infinity, -Infinity, 'invalide', {}, []]) {
    assert.equal(serialiser({ graine: 37, niveau }), defaut, `Niveau invalide : ${String(niveau)}.`);
  }
});

test('le niveau est arrondi vers le bas puis borné entre zéro et deux', () => {
  for (const [entree, niveau] of [[-8, 0], [0.9, 0], [1.9, 1], [2.4, 2], [99, 2]]) {
    assert.equal(serialiser({ graine: 37, niveau: entree }), serialiser({ graine: 37, niveau }));
  }
});

test('chaque appel renvoie des données indépendantes et conserve les options', () => {
  const options = Object.freeze({ graine: 37, niveau: 0 });
  const attendu = serialiser(options);
  const modifie = module.creer(options);
  modifie[0].tri[0][0][0] += 100;
  modifie[0].couleur[0] = 0.999;
  modifie[0].tri.pop();
  assert.equal(serialiser(options), attendu, 'Aucun maillage ni tableau de couleur partagé entre appels.');
  assert.deepEqual(options, { graine: 37, niveau: 0 });
});

test('le fichier reste un générateur autonome sans source de hasard globale', () => {
  assert.doesNotMatch(source, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])\s*\(/);
  // Le contexte ci-dessus fait aussi échouer tout accès au DOM, au réseau ou à require,
  // au chargement comme à la génération ; aucune dépendance n'est injectée.
  assert.ok(charger().creer({ graine: 'autonome', niveau: 2 }).length > 0);
});

test('stipe et noix : volumes fermés réellement orientés vers l’extérieur', () => {
  for (const graine of [0, 37, 'corail']) for (const niveau of [0, 1, 2]) {
    const pieces = module.creer({ graine, niveau });
    verifierSolide(pieces.filter(p => p.nom.startsWith('poste-cocotier-stipe-')).flatMap(p => p.tri), `Stipe niveau ${niveau}`);
    for (const piece of pieces.filter(p => p.nom.startsWith('poste-cocotier-noix-'))) {
      verifierSolide(piece.tri, piece.nom);
      const centre = centrePoints(positionsUniques(piece.tri));
      for (const tri of piece.tri) {
        const radialFace = soustraire(centrePoints(tri.slice(0, 3)), centre);
        assert.ok(produit(normaleTriangle(tri), radialFace) > 0, `${piece.nom} : chaque face est extérieure`);
        for (let i = 0; i < 3; i++) {
          assert.ok(produit(tri[i + 3], soustraire(tri[i], centre)) > 0, `${piece.nom} : normale lissée vers l'extérieur`);
        }
      }
    }
  }
});

test('les folioles ont un envers opposé et restent visibles sous la couronne', () => {
  for (const niveau of [0, 1, 2]) {
    const pieces = module.creer({ graine: 37, niveau });
    const limbes = pieces.filter(p => /^poste-cocotier-palme-\d{2}-(folioles|nuances|pointes)$/.test(p.nom));
    assert.ok(limbes.length >= 16);
    for (const piece of limbes) {
      const faces = new Map();
      for (const tri of piece.tri) {
        const cle = tri.slice(0, 3).map(clePosition).sort().join(';');
        const paire = faces.get(cle) || [];
        paire.push(tri);
        faces.set(cle, paire);
      }
      for (const paire of faces.values()) {
        assert.equal(paire.length, 2, `${piece.nom} : un dessus et un dessous`);
        const [dessus, dessous] = paire;
        assert.ok(produit(normaleTriangle(dessus), normaleTriangle(dessous)) < 0, `${piece.nom} : winding inversé au dos`);
        for (let i = 0; i < 3; i++) {
          const j = dessous.slice(0, 3).findIndex(p => clePosition(p) === clePosition(dessus[i]));
          assert.ok(j >= 0);
          const somme = dessus[i + 3].map((n, axe) => n + dessous[j + 3][axe]);
          assert.ok(Math.hypot(...somme) < 1e-6, `${piece.nom} : normales opposées au même sommet`);
        }
      }
    }
  }
});

test('les seize palmes retombent après leur sommet, aux trois niveaux', () => {
  for (const graine of [0, 37, 'corail']) for (const niveau of [0, 1, 2]) {
    const pieces = module.creer({ graine, niveau });
    const { couronne } = geometre(pieces);
    for (let i = 0; i < 16; i++) {
      const prefixe = `poste-cocotier-palme-${String(i).padStart(2, '0')}-`;
      const points = positionsUniques(pieces.filter(p => p.nom.startsWith(prefixe)).flatMap(p => p.tri));
      const distance = p => Math.hypot(p[0] - couronne[0], p[2] - couronne[2]);
      const portee = Math.max(...points.map(distance));
      const haut = Math.max(...points.map(p => p[1]));
      const distal = points.filter(p => distance(p) >= 0.9 * portee);
      const hauteurDistale = centrePoints(distal)[1];
      assert.ok(haut - hauteurDistale > 0.25, `${prefixe} niveau ${niveau} : extrémité retombante`);
      assert.ok(points.some(p => p[1] >= haut - 0.03 && distance(p) < 0.85 * portee), `${prefixe} : sommet avant la pointe`);
    }
  }
});

test('les LOD gardent le pied, les noix conservées et les dimensions principales', () => {
  for (const graine of [0, 37, 'corail']) {
    const details = [0, 1, 2].map(niveau => geometre(module.creer({ graine, niveau })));
    for (const simple of details.slice(1)) {
      assert.ok(Math.abs(simple.rayonPied - details[0].rayonPied) < 0.02, 'Le rayon du pied varie de moins de 2 cm.');
      for (const [nom, centre] of simple.noix) {
        assert.ok(details[0].noix.has(nom), `La noix ${nom} existe au niveau détaillé.`);
        assert.ok(Math.hypot(...soustraire(centre, details[0].noix.get(nom))) < 0.03, `${nom} : position stable à 3 cm près`);
      }
      for (const axe of [0, 2]) {
        assert.ok(Math.abs(simple.boite.taille[axe] - details[0].boite.taille[axe]) < Math.max(0.6, details[0].boite.taille[axe] * 0.15), 'Envergure conservée malgré la simplification.');
        const milieuSimple = (simple.boite.min[axe] + simple.boite.max[axe]) / 2;
        const milieuDetail = (details[0].boite.min[axe] + details[0].boite.max[axe]) / 2;
        assert.ok(Math.abs(milieuSimple - milieuDetail) < 0.6, 'La couronne garde sa position horizontale.');
      }
    }
  }
});
