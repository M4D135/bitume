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

test('Suspension : maillages finis, normales unitaires, faces extérieures et budget de 12 000 triangles', t => {
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  const noms = new Set();
  const matieres = new Set([17.125, 16, 1.125, 1.25, 7.25, 7.375, 28.125, 29.125, 7]);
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
  assert.ok(nombre() <= 12000, `${nombre()} triangles pour 12 000 autorisés`);
  t.diagnostic(`${pieces.length} pièces ; ${nombre()} triangles`);
});

test('Suspension : composants mécaniques présents de chaque côté', () => {
  for (const cote of ['gauche', 'droite']) {
    for (const nom of ['bras-haut', 'bras-bas', 'troisieme-bras', 'porte-moyeu', 'ressort',
      'amortisseur-corps', 'direction', 'disque', 'etrier', 'conduite-frein',
      'raccord-frein-coque', 'raccord-frein-etrier']) trouver(cote, nom);
  }
});

// Pixels relevés indépendamment dans 05-pause.png, agrandi ×4 (incertitude ≈ 1 px).
// Ce sont les bords sombres extérieurs, pas les axes ni les reflets intérieurs.
// L'image de référence n'est pas nécessaire à l'exécution de ce test autonome.
const contours = [
  ['gauche', 'bras-haut', 450, 746.5, 763.7],
  ['gauche', 'bras-haut', 550, 734.5, 751.8],
  ['gauche', 'bras-bas', 450, 765.7, 785.5],
  ['gauche', 'bras-bas', 500, 773.7, 794.7],
  ['gauche', 'troisieme-bras', 470, 797.7, 808.7],
  ['droite', 'bras-haut', 1130, 738.8, 756.5],
  ['droite', 'bras-haut', 1190, 745.5, 762.7],
  ['droite', 'bras-bas', 1160, 778.3, 798.6],
  ['droite', 'bras-bas', 1210, 770.4, 789.7],
  ['droite', 'troisieme-bras', 1220, 795.5, 806.3],
];

function bords(piece, x) {
  const y = [];
  for (const triangle of piece.tri) {
    const p = triangle.slice(0, 3).map(projeter);
    for (let i = 0; i < 3; i++) {
      const a = p[i], b = p[(i + 1) % 3];
      if (x < Math.min(a[0], b[0]) || x > Math.max(a[0], b[0]) || Math.abs(b[0] - a[0]) < 1e-10) continue;
      const t = (x - a[0]) / (b[0] - a[0]);
      y.push(a[1] + t * (b[1] - a[1]));
    }
  }
  assert.ok(y.length > 0, 'Le profil traverse la colonne relevée');
  return [Math.min(...y), Math.max(...y)];
}

test('Suspension : vingt bords de silhouette à moins de 2 px, caméra imposée', t => {
  const erreurs = [];
  for (const [cote, nom, x, haut, bas] of contours) {
    const limites = bords(trouver(cote, nom), x);
    for (const [i, attendu] of [haut, bas].entries()) {
      const ecart = Math.abs(limites[i] - attendu);
      assert.ok(ecart <= 2, cote + '/' + nom + ' x=' + x + ', bord ' + i + ' : ' + ecart.toFixed(5) + ' px');
      erreurs.push(ecart);
    }
    assert.ok(limites[1] - limites[0] >= (nom === 'troisieme-bras' ? 9 : 15), 'Épaisseur réelle du bras');
  }
  assert.equal(erreurs.length, 20);
  t.diagnostic('Écart maximal des 20 contours : ' + Math.max(...erreurs).toFixed(6) + ' px');
});

test('Suspension : fixations en miroir, peau supérieure suivant les deux contours', () => {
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
    // Seuls les deux tronçons de peau supérieure ont un décalage de section de 6,6 mm.
    if (/suspension-droite-bras-haut(?:-prolongement)?$/.test(droite.nom)) continue;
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


function centre(piece) {
  const points = sommets(piece);
  return [0, 1, 2].map(k => (Math.min(...points.map(p => p[k])) + Math.max(...points.map(p => p[k]))) / 2);
}

function proche(a, b, message, tolerance = 1e-9) {
  assert.ok(Math.hypot(...soustraire(a, b)) <= tolerance, message);
}

test('Suspension : centres des huit ancrages, rotules et moyeux inchangés', () => {
  // Coordonnées du commit parent 7ea4962 ; aucune reconstruction depuis les nouvelles cotes.
  const ancrages = [
    ['bras-haut-ancrage', [1.736492222536615, .39511365388922204, .15], [1, 0, 0]],
    ['bras-bas-ancrage', [.8417807173538733, .43256212579093906, .15], [1, 0, 0]],
    ['troisieme-bras-ancrage', [.6787423001500221, .4415764710483072, .15], [1, 0, 0]],
    ['triangle-inferieur-avant-ancrage', [1.63, .245, .15], [1, 0, 0]],
    ['triangle-inferieur-arriere-ancrage', [.91, .235, .15], [1, 0, 0]],
    ['amortisseur-oeil-bas', [1.34, .265, .630], [1, 0, 0]],
    ['amortisseur-oeil-haut', [1.58, .480, .175], [1, 0, 0]],
    ['direction-raccord', [1.02, .315, .15], [0, 1, 0]],
  ];
  const articulations = [
    ['bras-haut-rotule', [1.35, .400481246969, .653305927761]],
    ['bras-bas-rotule', [1.29, .402040632204, .657697146262]],
    ['troisieme-bras-rotule', [1.29, .357659935658, .599814490798]],
    ['rotule-inferieure', [1.35, .205, .685]],
    ['direction-rotule', [1.205, .315, .663]],
    ['disque', [1.35, .29, .755]],
    ['bol-disque', [1.35, .29, .738]],
    ['roulement', [1.35, .29, .784]],
  ];
  for (const cote of ['gauche', 'droite']) {
    const miroir = p => [p[0], p[1], cote === 'droite' ? p[2] : -p[2]];
    for (const [nom, p, axe] of ancrages) {
      const pin = trouver(cote, nom + '-axe'), points = sommets(pin);
      proche(centre(pin), miroir(p), nom + ' : centre');
      for (const sens of [-1, 1]) {
        const bout = miroir(p.map((v, k) => v + sens * .016 * axe[k]));
        assert.ok(points.some(v => Math.hypot(...soustraire(v, bout)) < 1e-9), nom + ' : bout du pivot');
      }
    }
    for (const [nom, p] of articulations) proche(centre(trouver(cote, nom)), miroir(p), nom);
    const fusee = sommets(trouver(cote, 'fusee'));
    for (const z of [.685, .85]) {
      const p = miroir([1.35, .29, z]);
      assert.ok(fusee.some(v => Math.hypot(...soustraire(v, p)) < 1e-9), 'Centre de fusée inchangé');
    }
  }
  for (const piece of pieces) for (const [x, y, z] of sommets(piece)) {
    assert.ok(x >= .62 && x <= 1.78 && y >= .10 && y <= .51 && Math.abs(z) <= .85 + 1e-9,
      piece.nom + ' : enveloppe métrique');
  }
});

test('Suspension : goutte fermée, bord de fuite aminci, laque noire et acier sombre', () => {
  const sections = [
    ['bras-haut', [1.35, .400481246969, .653305927761], [1.55, .397703652613, .392857774648]],
    ['bras-bas', [1.29, .402040632204, .657697146262], [1.05, .418383433026, .385849593467]],
    ['troisieme-bras', [1.29, .357659935658, .599814490798], [1.04, .391981194683, .415843601389]],
  ];
  const unit = a => a.map(v => v / Math.hypot(...a));
  for (const cote of ['gauche', 'droite']) for (const [nom, a, b] of sections) {
    const piece = trouver(cote, nom), axe = unit(soustraire(b, a));
    const u = unit(croix(axe, [0, 1, 0])), v = croix(axe, u);
    const anneau = sommets(piece).map(p => [p[0], p[1], Math.abs(p[2])])
      .map(p => soustraire(p, b)).filter(p => Math.abs(produit(p, axe)) < 1e-9);
    const q = anneau.map(p => [produit(p, u), produit(p, v)]);
    const largeur = Math.max(...q.map(p => p[0]));
    const epaisseur = liste => Math.max(...liste.map(p => p[1])) - Math.min(...liste.map(p => p[1]));
    const nez = epaisseur(q.filter(p => p[0] > .2 * largeur));
    const queue = epaisseur(q.filter(p => p[0] < -.4 * largeur));
    assert.ok(nez > queue * 1.2, nom + ' : goutte, sans ellipse ni tube circulaire');
    for (const suffixe of ['', '-prolongement']) {
      const peau = trouver(cote, nom + suffixe);
      assert.equal(peau.mat, 17.125, 'Vernis diélectrique FERRO');
      assert.ok(peau.couleur.every(c => c >= .005 && c < .02), 'Peinture noire linéaire');
    }
    for (const suffixe of ['-rotule', '-contre-ecrou']) {
      assert.ok(trouver(cote, nom + suffixe).couleur.every(c => c < .10), 'Acier sombre');
    }
  }

  for (const piece of pieces.filter(p => /-(bras-haut|bras-bas|troisieme-bras)(-prolongement)?$/.test(p.nom))) {
    const aretes = new Map(), cle = p => p.map(v => v.toFixed(10)).join(',');
    for (const tr of piece.tri) for (let i = 0; i < 3; i++) {
      const k = [cle(tr[i]), cle(tr[(i + 1) % 3])].sort().join('/');
      aretes.set(k, (aretes.get(k) || 0) + 1);
    }
    assert.ok([...aretes.values()].every(n => n === 2), piece.nom + ' : peau fermée');
  }
});

test('Suspension : durite noire souple, fermée et raccordée à la coque et à l’étrier', () => {
  for (const cote of ['gauche', 'droite']) {
    const piece = trouver(cote, 'conduite-frein'), p = sommets(piece);
    const miroir = a => [a[0], a[1], cote === 'droite' ? a[2] : -a[2]];
    const debut = miroir([1.58, .480, .15]), fin = miroir([1.207, .331, .714]);
    for (const cible of [debut, fin]) assert.ok(p.some(a => Math.hypot(...soustraire(a, cible)) < 1e-9),
      'La conduite atteint le centre du raccord');
    const d = soustraire(fin, debut);
    const distance = a => {
      const q = soustraire(a, debut), fraction = produit(q, d) / produit(d, d);
      return Math.hypot(...q.map((v, i) => v - fraction * d[i]));
    };
    assert.ok(Math.max(...p.map(distance)) > .025, 'Conduite courbe, pas une tige rigide');
    assert.equal(piece.mat, 7.25);
    assert.ok(piece.couleur.every(c => c < .012));
    const aretes = new Map(), cle = a => a.map(v => v.toFixed(10)).join(',');
    for (const tr of piece.tri) for (let i = 0; i < 3; i++) {
      const k = [cle(tr[i]), cle(tr[(i + 1) % 3])].sort().join('/');
      aretes.set(k, (aretes.get(k) || 0) + 1);
    }
    assert.ok([...aretes.values()].every(n => n === 2), 'Durite fermée, sans fente entre segments');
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
