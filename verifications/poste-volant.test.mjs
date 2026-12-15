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
for (const fichier of ['../src/poste/volant.js']) {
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
  const matieres = new Set([1.125, 1.25, 7.375, 28, 18.25]);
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

test('cuir gris brun, dessus lustré et couture intérieure discrète', () => {
  const jantes = pieces.filter(p => /^poste-volant-jante(?:-|$)/.test(p.nom));
  const points = jantes.flatMap(sommets).map(local);
  assert.ok(jantes.every(p => p.mat === 28));
  assert.deepEqual(Array.from(trouver('jante').couleur), [.055, .048, .042]);
  const lustree = trouver('jante-lustree');
  assert.ok(lustree.couleur.every((v, k) => v > trouver('jante').couleur[k] &&
    v < trouver('jante').couleur[k] * 1.2), 'patine légèrement plus claire');
  assert.ok(sommets(lustree).every(p => local(p)[1] > .07), 'patine sur le dessus');
  const rayons = points.map(p => Math.hypot(p[0], p[1]));
  proche(Math.min(...rayons), .126 - .0149, .0012, 'rayon intérieur');
  assert.ok(Math.max(...rayons) > .144 && Math.max(...rayons) < .148,
    'épaule modelée, diamètre du volant en mètres');
  const couture = trouver('couture');
  assert.ok(sommets(couture).map(local).every(p => Math.hypot(p[0], p[1]) < .119),
    'couture sur la face intérieure');
  assert.ok(couture.couleur.every(v => v < .07), 'fil peu contrasté');
  for (const jante of jantes) for (const t of jante.tri) for (let i = 0; i < 3; i++) {
    const p = local(t[i]), rayon = Math.hypot(p[0], p[1]), n = t[i + 3];
    if (rayon < .112) assert.ok(scalaire(n, directionLocale(p[0], p[1])) < 0,
      'la normale intérieure pointe vers le trou du volant');
    if (rayon > .142) assert.ok(scalaire(n, directionLocale(p[0], p[1])) > 0,
      'la normale extérieure pointe hors du volant');
  }
});

function directionLocale(x, y) {
  return D.map((v, k) => v * x + U[k] * y);
}

// Relevés sur 05-pause.png (1672 × 941), agrandie ×4, avant réglage du maillage.
// Incertitude de lecture ±1 px ; ±1,5 px sur le cuir intérieur et à x=700.
// Ce sont des bords visibles : aucun point caché derrière un gant n'est extrapolé.
const reperes = [
  ['jante', 'haut', 700, 728.5], ['jante', 'haut', 720, 712.5],
  ['jante', 'haut', 760, 692.5], ['jante', 'haut', 800, 681.5],
  ['jante', 'haut', 840, 678.5], ['jante', 'haut', 880, 682.5],
  ['jante', 'haut', 920, 694.5], ['jante', 'haut', 960, 717.5],
  ['jante', 'interieur', 800, 725.5], ['jante', 'interieur', 840, 721.5],
  ['jante', 'interieur', 880, 726.5],
  ['branche-gauche', 'haut', 740, 847], ['branche-gauche', 'bas', 740, 884],
  ['branche-droite', 'haut', 940, 849], ['branche-droite', 'bas', 940, 885],
  ['flasque', 'haut', 840, 837.5], ['flasque', 'gauche', 793.5, 883],
  ['flasque', 'bas', 840, 929], ['bouchon', 'haut', 840, 852],
  ['bouchon', 'bas', 840, 917]
];

// Coupe des triangles projetés à l'abscisse (ou l'ordonnée) du relevé.
// Union des intervalles pleins : on mesure la silhouette, pas le sommet le plus
// proche ni une constante du générateur. L'ouverture de la jante reste vide.
function couper(triangles, axe, fixe) {
  const intervalles = [];
  for (const t of triangles) {
    const valeurs = [];
    for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3], d = b[axe] - a[axe];
      if (Math.abs(d) < 1e-10) {
        if (Math.abs(a[axe] - fixe) < 1e-9) valeurs.push(a[1 - axe], b[1 - axe]);
      } else {
        const f = (fixe - a[axe]) / d;
        if (f >= -1e-9 && f <= 1 + 1e-9) valeurs.push(a[1 - axe] + f * (b[1 - axe] - a[1 - axe]));
      }
    }
    if (valeurs.length >= 2) intervalles.push([Math.min(...valeurs), Math.max(...valeurs)]);
  }
  intervalles.sort((a, b) => a[0] - b[0]);
  const unions = [];
  for (const intervalle of intervalles) {
    const precedent = unions.at(-1);
    if (precedent && intervalle[0] <= precedent[1] + 1e-6) precedent[1] = Math.max(precedent[1], intervalle[1]);
    else unions.push(intervalle.slice());
  }
  return unions;
}

test('vingt contours mesurés dans la référence, tolérance de 3 px', () => {
  const projections = new Map();
  for (const p of pieces) {
    const nom = p.nom.replace('poste-volant-', '').replace(/^jante-.*/, 'jante');
    projections.set(nom, [...(projections.get(nom) || []), ...p.tri.map(t => t.slice(0, 3).map(projeter))]);
  }
  const ecarts = [];
  for (const [piece, cote, x, y] of reperes) {
    const axe = cote === 'gauche' ? 1 : 0;
    const intervalles = couper(projections.get(piece), axe, axe ? y : x);
    assert.ok(intervalles.length > 0, `${piece} : contour réellement construit`);
    if (cote === 'interieur') assert.equal(intervalles.length, 2, 'jante ouverte entre deux boudins');
    const reel = cote === 'interieur' ? intervalles[0][1] :
      cote === 'bas' ? intervalles.at(-1)[1] : intervalles[0][0];
    const cible = axe ? x : y;
    proche(reel, cible, 3, `${piece} ${cote} (${x}, ${y})`);
    ecarts.push(Math.abs(reel - cible));
  }
  console.log(`poste-volant : ${ecarts.length} repères, écart maximal ${Math.max(...ecarts).toFixed(3)} px, ` +
    `moyen ${(ecarts.reduce((a, b) => a + b, 0) / ecarts.length).toFixed(3)} px`);
  const ecran = bornes(projections.get('jante').flat());
  assert.ok(ecran.hi[1] > 941, 'le bas du volant sort du cadre');
});

test('braquage nul, pivot et axe du moyeu conservés', () => {
  const moyeu = bornes(sommets(trouver('moyeu')).map(local));
  proche(moyeu.lo[0] + moyeu.hi[0], 0, 1e-10, 'moyeu centré en largeur');
  proche(moyeu.lo[1] + moyeu.hi[1], 0, 1e-10, 'moyeu centré en hauteur');
  const bas = bornes(sommets(trouver('branche-bas')).map(local));
  proche(bas.lo[0] + bas.hi[0], 0, 1e-10, 'branche verticale sans braquage');
  const pivot = projeter(monde([0, 0, 0]));
  proche(pivot[0], 840, .001, 'pivot horizontal');
  proche(pivot[1], 883.436, .001, 'pivot vertical');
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
    assert.deepEqual(Array.from(piece.couleur), [.30, .295, .28]);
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

test('biseaux de branches nets, normales distinctes des faces et des chants', () => {
  let biseaux = 0;
  for (const nom of ['gauche', 'droite', 'bas']) for (const t of trouver(`branche-${nom}`).tri) {
    const ws = t.slice(0, 3).map(p => local(p)[2]);
    const lo = Math.min(...ws), hi = Math.max(...ws);
    if (Math.abs(hi) < 1e-9 && lo < -.00049 && lo > -.00056) {
      for (const n of t.slice(3)) proche(scalaire(n, N), Math.SQRT1_2, 1e-7,
        'normale inclinée conservée aux deux bords du chanfrein');
      biseaux++;
    }
  }
  assert.ok(biseaux > 100, 'chanfreins extérieurs et trous présents');
});

test('moyeu joint à la flasque, six empreintes de vis ouvertes au-dessus de celle-ci', () => {
  const flasque = bornes(sommets(trouver('flasque')).map(local));
  const moyeu = bornes(sommets(trouver('moyeu')).map(local));
  proche(moyeu.hi[2], flasque.lo[2], 1e-8, 'raccord sans jour du moyeu');
  assert.equal(pieces.filter(p => /^poste-volant-vis-/.test(p.nom)).length, 6);
  for (let i = 0; i < 6; i++) {
    const vis = trouver(`vis-${i + 1}`), b = bornes(sommets(vis).map(local));
    const fond = traverser(vis, (b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2);
    assert.ok(fond.length > 0);
    assert.ok(fond.every(p => p.w > flasque.hi[2]), 'fond non masqué par la flasque');
    proche(fond[0].w, .00205, 1e-8, 'fond de l’empreinte');
    assert.ok(bornes(sommets(vis).map(local)).hi[2] - fond[0].w >= .00059,
      'empreinte réellement creuse, sans couvercle');
  }
});

test('bouchon bombé, brossage circulaire fin réellement facetté', () => {
  const bouchon = trouver('bouchon'), points = sommets(bouchon).map(local);
  const b = bornes(points), centreY = (b.lo[1] + b.hi[1]) / 2;
  const rayons = [...new Set(points.filter(p => p[2] >= .00339)
    .map(p => Math.round(Math.hypot(p[0], p[1] - centreY) * 1e8) / 1e8))].sort((a, b) => a - b);
  assert.ok(rayons.length >= 30, 'au moins trente rayons de brossage');
  for (let i = 1; i < rayons.length; i++) assert.ok(rayons[i] - rayons[i - 1] < .0008,
    'pas du brossage inférieur à 0,8 mm');
  assert.ok(b.hi[2] > .0046 && b.hi[2] < .0048, 'bombé fin du bouchon');
  const pentes = new Set();
  for (const t of bouchon.tri) if (t.slice(0, 3).every(p => local(p)[2] >= .00339)) {
    const p = t.slice(3).map(n => scalaire(n, N));
    proche(Math.max(...p), Math.min(...p), 1e-9, 'pente constante sur la largeur de la facette');
    pentes.add(Math.round(p[0] * 1e6));
  }
  assert.ok(pentes.size > 25, 'facettes annulaires distinctes, sans lissage radial');
});

test('les chanfreins polis laissent ouverts les trois perçages et les six empreintes', () => {
  const poli = trouver('chanfreins');
  for (const [x, y] of [[-.044, .006], [.044, .006], [0, -.038]]) {
    assert.equal(traverser(poli, x, y).length, 0);
    for (const cote of [-1, 1]) {
      const bord = traverser(poli, x, y + cote * .00664);
      assert.ok(bord.length && bord.every(t => t.w < 0 && t.w > -.001), 'lèvre du perçage');
    }
  }
  for (let i = 1; i <= 6; i++) {
    const vis = trouver('vis-' + i), b = bornes(sommets(vis).map(local));
    const x = (b.lo[0] + b.hi[0]) / 2, y = (b.lo[1] + b.hi[1]) / 2;
    assert.ok(vis.couleur.every((v, k) => v < poli.couleur[k] / 2), 'empreinte brunie');
    assert.equal(traverser(poli, x, y).length, 0, 'le brillant ne bouche pas le fond');
    assert.ok(traverser(poli, x + .00152, y).some(t => t.w > .003), 'tête en saillie');
  }
});

test('la pente des stries successives ne produit plus de marches concentriques', () => {
  const pentes = new Map();
  for (const t of trouver('bouchon').tri) {
    const r = Math.round(Math.max(...t.slice(0, 3).map(p => {
      const [x, y] = local(p);
      return Math.hypot(x, y + .0005);
    })) * 1e7);
    pentes.set(r, Math.acos(scalaire(t[3], N)));
  }
  const valeurs = [...pentes].sort((a, b) => a[0] - b[0]).map(p => p[1]);
  for (let i = 1; i < valeurs.length; i++) {
    assert.ok(Math.abs(valeurs[i] - valeurs[i - 1]) < .006, 'variation sous 0,35°');
  }
});

test('usure bornée, options valides finies sous le même budget', () => {
  for (const usure of [NaN, Infinity, -Infinity, -1, 1.01, '1']) {
    assert.throws(() => construire({ usure }), /usure entre 0 et 1/);
  }
  for (const usure of [0, .5, 1]) {
    const resultat = construire(Object.freeze({ usure }));
    assert.ok(resultat.reduce((n, p) => n + p.tri.length, 0) <= 14000);
    assert.ok(resultat.every(p => p.tri.every(t => t.every(v => v.every(Number.isFinite)))));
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
