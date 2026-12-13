import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/suspension.js', import.meta.url), 'utf8');
const interdit = nom => () => { throw new Error(`Accès interdit : ${nom}`); };

function charger() {
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = {};
  const monde = { Math: Object.freeze(math), BITUME: { poste: { temoin } } };
  for (const nom of ['window', 'document', 'navigator', 'Image', 'Audio', 'OffscreenCanvas',
    'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'require', 'process']) {
    Object.defineProperty(monde, nom, { get: interdit(nom) });
  }
  vm.createContext(monde, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, monde, { filename: 'src/poste/suspension.js', timeout: 5000 });
  assert.equal(monde.BITUME.poste.temoin, temoin, 'Les autres pièces du poste sont conservées');
  assert.equal(typeof monde.BITUME.poste.suspension.creer, 'function');
  return monde.BITUME.poste.suspension;
}

const api = charger();
const pieces = api.creer();
const nombre = () => pieces.reduce((n, piece) => n + piece.tri.length, 0);
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sommets = piece => piece.tri.flatMap(triangle => triangle.slice(0, 3));
const trouver = (cote, nom) => {
  const piece = pieces.find(p => p.nom === `suspension-${cote}-${nom}`);
  assert.ok(piece, `Pièce manquante : suspension-${cote}-${nom}`);
  return piece;
};

function projeter([x, y, z]) {
  const p = 0.02245, X = x + 0.61, Y = y - 0.779;
  const d = X * Math.cos(p) + Y * Math.sin(p);
  const u = -X * Math.sin(p) + Y * Math.cos(p);
  assert.ok(d > 0, 'Sommet devant la caméra');
  return [840 + 1314 * z / d, 470.5 - 1314 * u / d];
}

function distanceSegment(p, a, b) {
  const ab = soustraire(b, a), ap = soustraire(p, a);
  const longueur = produit(ab, ab);
  const t = longueur ? Math.max(0, Math.min(1, produit(ap, ab) / longueur)) : 0;
  return Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1]);
}

function distanceTriangle(p, [a, b, c]) {
  const signe = (u, v) => (v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]);
  const signes = [signe(a, b), signe(b, c), signe(c, a)];
  const aire = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(aire) > 1e-10 && (signes.every(v => v >= -1e-9) || signes.every(v => v <= 1e-9))) return 0;
  return Math.min(distanceSegment(p, a, b), distanceSegment(p, b, c), distanceSegment(p, c, a));
}

test('Suspension : maillages finis, normales unitaires, faces extérieures et budget de 16 000 triangles', t => {
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  const noms = new Set();
  const matieres = new Set([16, 1.125, 1.25, 7.25, 7.375, 28.125, 29.125, 7]);
  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string');
    assert.ok(piece.nom.length > 0 && !noms.has(piece.nom), `Nom unique : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'caisse', piece.nom);
    assert.ok(matieres.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, piece.nom);
    assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${piece.nom} : couleur linéaire`);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, piece.nom);
    const origine = piece.tri[0][0];
    let volume = 0;
    for (const [i, triangle] of piece.tri.entries()) {
      const lieu = `${piece.nom}, triangle ${i}`;
      assert.equal(triangle.length, 6, lieu);
      for (const vecteur of triangle) {
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3, lieu);
        assert.ok(vecteur.every(Number.isFinite), `${lieu} : pas de NaN ni d'infini`);
      }
      for (const normale of triangle.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6, `${lieu} : normale unitaire`);
      }
      if (triangle[3].every((v, j) => v === triangle[4][j] && v === triangle[5][j])) {
        for (const sommet of triangle.slice(1, 3)) {
          const arete = soustraire(sommet, triangle[0]);
          assert.ok(Math.abs(produit(triangle[3], arete)) < 1e-7 * Math.hypot(...arete),
            `${lieu} : normale perpendiculaire à la facette plane`);
        }
      }
      const face = croix(soustraire(triangle[1], triangle[0]), soustraire(triangle[2], triangle[0]));
      assert.ok(Math.hypot(...face) > 1e-14, `${lieu} : triangle non dégénéré`);
      const moyenne = triangle[3].map((v, j) => v + triangle[4][j] + triangle[5][j]);
      assert.ok(produit(face, moyenne) > 0, `${lieu} : enroulement extérieur conforme aux normales`);
      volume += produit(soustraire(triangle[0], origine),
        croix(soustraire(triangle[1], origine), soustraire(triangle[2], origine))) / 6;
      for (const position of triangle.slice(0, 3)) {
        assert.ok(position[1] >= 0, `${lieu} : au-dessus du sol`);
        assert.ok(Math.abs(position[2]) <= 0.99 + 1e-8, `${lieu} : voie inchangée`);
      }
    }
    assert.ok(volume > 0, `${piece.nom} : volume signé positif, faces tournées vers l'extérieur`);
  }
  assert.ok(nombre() <= 16000, `${nombre()} triangles pour 16 000 autorisés`);
  t.diagnostic(`${pieces.length} pièces ; ${nombre()} triangles`);
});

test('Suspension : composants mécaniques présents de chaque côté', () => {
  for (const cote of ['gauche', 'droite']) {
    for (const nom of ['bras-haut', 'bras-bas', 'troisieme-bras', 'porte-moyeu', 'ressort',
      'amortisseur-corps', 'direction', 'disque', 'etrier']) trouver(cote, nom);
  }
});

test('Suspension : les quatorze repères sont à moins de 3 px dans la caméra demandée', t => {
  const reperes = [
    ['bras-haut', [[400, 755], [600, 733]]],
    ['bras-bas', [[383, 762], [533, 787]]],
    ['troisieme-bras', [[423, 793], [507, 810]]],
    ['porte-moyeu', [[383, 757]]],
  ];
  const erreurs = [];
  for (const cote of ['gauche', 'droite']) {
    for (const [nom, pixels] of reperes) {
      const piece = trouver(cote, nom);
      const cibles = pixels.map(([x, y]) => [cote === 'gauche' ? x : 1680 - x, y]);
      const points = sommets(piece).map(projeter);
      const triangles = piece.tri.map(triangle => triangle.slice(0, 3).map(projeter));
      for (const cible of cibles) {
        const ecart = Math.min(...points.map(p => Math.hypot(p[0] - cible[0], p[1] - cible[1])));
        assert.ok(ecart <= 3, `${piece.nom} vers (${cible}) : ${ecart.toFixed(5)} px`);
        erreurs.push(ecart);
      }
      if (cibles.length === 2) {
        for (const fraction of [0.25, 0.5, 0.75]) {
          const point = cibles[0].map((v, i) => v + (cibles[1][i] - v) * fraction);
          const ecart = Math.min(...triangles.map(triangle => distanceTriangle(point, triangle)));
          assert.ok(ecart <= 3, `${piece.nom} : continuité visible du bras à ${fraction}, écart ${ecart} px`);
        }
      }
    }
  }
  t.diagnostic(`Écart maximal des 14 repères : ${Math.max(...erreurs).toFixed(6)} px`);
});

test('Suspension : symétrie des positions, normales, matières et enroulements', () => {
  const coderVecteur = vecteur => vecteur.map(v => Math.abs(v) < 5e-12 ? '0' : v.toFixed(11)).join(',');
  function coderTriangle(triangle, miroir) {
    const ordre = miroir ? [0, 2, 1] : [0, 1, 2];
    const coder = v => coderVecteur(miroir ? [v[0], v[1], -v[2]] : v);
    const coins = ordre.map(i => `${coder(triangle[i])}/${coder(triangle[i + 3])}`);
    return [0, 1, 2].map(i => [coins[i], coins[(i + 1) % 3], coins[(i + 2) % 3]].join(';')).sort()[0];
  }
  const droites = pieces.filter(p => p.nom.startsWith('suspension-droite-'));
  const gauches = pieces.filter(p => p.nom.startsWith('suspension-gauche-'));
  assert.ok(droites.length > 0);
  assert.equal(gauches.length, droites.length);
  for (const droite of droites) {
    const gauche = pieces.find(p => p.nom === droite.nom.replace('suspension-droite-', 'suspension-gauche-'));
    assert.ok(gauche, droite.nom);
    assert.equal(gauche.mat, droite.mat, droite.nom);
    assert.equal(JSON.stringify(gauche.couleur), JSON.stringify(droite.couleur), droite.nom);
    assert.deepEqual(
      Array.from(gauche.tri, tr => coderTriangle(tr, false)).sort(),
      Array.from(droite.tri, tr => coderTriangle(tr, true)).sort(),
      `${droite.nom} : miroir exact en z et winding inversé`,
    );
  }
});

test('Suspension : disques centrés sur les roues imposées et freins dans les jantes', () => {
  for (const cote of ['gauche', 'droite']) {
    const disque = sommets(trouver(cote, 'disque'));
    for (const [axe, centre] of [[0, 1.35], [1, 0.29]]) {
      const valeurs = disque.map(p => p[axe]);
      assert.ok(Math.abs((Math.min(...valeurs) + Math.max(...valeurs)) / 2 - centre) < 1e-6,
        `Disque ${cote} centré sur l'axe ${axe}`);
    }
    for (const nom of ['disque', 'etrier']) {
      for (const [x, y, z] of sommets(trouver(cote, nom))) {
        assert.ok(Math.hypot(x - 1.35, y - 0.29) < 0.275, `${nom} ${cote} dans le rayon de roue 0,29 m`);
        assert.ok(Math.abs(z) >= 0.71 - 1e-8 && Math.abs(z) <= 0.99 + 1e-8,
          `${nom} ${cote} dans la largeur de roue 0,28 m, centre ±0,85 m`);
      }
    }
  }
});

test('Suspension : les vis de fixation touchent réellement le bol du disque', () => {
  for (const cote of ['gauche', 'droite']) {
    const bol = trouver(cote, 'bol-disque');
    const profondeurs = sommets(bol).map(p => Math.abs(p[2]));
    const debut = Math.min(...profondeurs), fin = Math.max(...profondeurs);
    const faceAvant = bol.tri.filter(triangle =>
      triangle.slice(0, 3).every(p => Math.abs(Math.abs(p[2]) - debut) < 1e-8))
      .map(triangle => triangle.slice(0, 3).map(p => [p[0], p[1]]));
    assert.ok(faceAvant.length > 0, `Face du bol ${cote}`);
    const vis = pieces.filter(p => p.nom.startsWith(`suspension-${cote}-vis-bol-`));
    assert.ok(vis.length > 0, `Fixations du bol ${cote}`);
    for (const fixation of vis) {
      assert.ok(sommets(fixation).some(p =>
        Math.abs(p[2]) >= debut - 1e-8 && Math.abs(p[2]) <= fin + 1e-8 &&
        faceAvant.some(triangle => distanceTriangle([p[0], p[1]], triangle) < 1e-8)),
      `${fixation.nom} : au moins un sommet dans le volume du bol, sans jeu flottant`);
    }
  }
});

test('Suspension : génération autonome déterministe, sans aléatoire ni mutation des options', () => {
  const attendu = JSON.stringify(pieces);
  const options = Object.freeze({ qualite: 'fixe', temoin: Object.freeze({ valeur: 17 }) });
  assert.equal(JSON.stringify(api.creer(options)), attendu);
  assert.equal(JSON.stringify(api.creer()), attendu);
  assert.equal(JSON.stringify(charger().creer()), attendu);
  const copie = api.creer();
  copie[0].tri[0][0][0] += 10;
  assert.equal(JSON.stringify(api.creer()), attendu, 'Un appel doit produire des données indépendantes');
});
