// Casque extérieur : contrat autonome, cotes en mètres, orientation et trois budgets.
// Les références 05 (vue subjective) et 03 ne montrent pas de contour de casque
// exploitable : aucune calibration à 20 repères ni précision de 2 px n'est revendiquée.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/casque.js', import.meta.url), 'utf8');
const BUDGETS = [12000, 2200, 360];
const PALETTE = new Map([
  [16, [[0.72, 0.69, 0.63], [0.50, 0.028, 0.015], [0.020, 0.017, 0.015]]],
  [1.125, [[0.46, 0.48, 0.50]]],
  [7.25, [[0.05, 0.05, 0.05]]],
  [29.125, [[0.48, 0.035, 0.022]]],
  [29.375, [[0.05, 0.05, 0.055]]]
]);

let compte = 0;
function verifier(nom, action) {
  try { action(); compte++; console.log(`ok  ${nom}`); }
  catch (erreur) { console.error(`FAIL ${nom}: ${erreur.message}`); process.exit(1); }
}
function charger() {
  const contexte = vm.createContext({});
  vm.runInContext(`
    Math.random = function () { throw new Error('hasard non autorisé'); };
    globalThis.BITUME = { temoin: { conserve: true }, poste: { temoin: 73 } };
  `, contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/casque.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin.conserve, true);
  assert.equal(contexte.BITUME.poste.temoin, 73);
  assert.equal(typeof contexte.BITUME.poste.casque?.creer, 'function');
  return contexte.BITUME.poste.casque;
}
const modele = charger();
const niveaux = BUDGETS.map((_, niveau) => modele.creer(Object.freeze({ niveau })));
const nombre = pieces => pieces.reduce((n, piece) => n + piece.tri.length, 0);
const sous = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const matiere = piece => `${piece.groupe}/${piece.mat}/${piece.couleur.join(',')}`;
const cle = (p, n) => p.map(v => Math.round(v * 1e6)).concat(n.map(v => Math.round(v * 1e5))).join(',');
function boite(pieces) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], tri[i][k]); hi[k] = Math.max(hi[k], tri[i][k]); }
  }
  return { lo, hi };
}
function proche(valeur, attendu, tolerance, message) {
  assert.ok(Math.abs(valeur - attendu) <= tolerance, `${message} : ${valeur}, attendu ${attendu} ± ${tolerance}`);
}
const clePosition = p => p.map(v => Math.round(v * 1e8)).join(',');
const sommetsUniques = triangles => [...new Map(triangles.flatMap(t => t.slice(0, 3)).map(p => [clePosition(p), p])).values()];
function composantes(triangles) {
  const parents = triangles.map((_, i) => i), dernier = new Map();
  function racine(i) { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; }
  triangles.forEach((tri, i) => {
    for (const p of tri.slice(0, 3)) {
      const k = clePosition(p);
      if (dernier.has(k)) parents[racine(i)] = racine(dernier.get(k));
      dernier.set(k, i);
    }
  });
  const groupes = new Map();
  triangles.forEach((tri, i) => {
    const r = racine(i);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(tri);
  });
  return [...groupes.values()].sort((a, b) => b.length - a.length);
}
function volumeFermeOriente(triangles, nom) {
  const aretes = new Map();
  for (const tri of triangles) for (let i = 0; i < 3; i++) {
    const a = clePosition(tri[i]), b = clePosition(tri[(i + 1) % 3]);
    const cle = [a, b].sort().join('|');
    if (!aretes.has(cle)) aretes.set(cle, { nombre: 0, sens: 0 });
    const arete = aretes.get(cle);
    arete.nombre++;
    arete.sens += a < b ? 1 : -1;
  }
  for (const [cle, { nombre, sens }] of aretes) {
    assert.equal(nombre, 2, `${nom} : rive ouverte ou raccord non manifold, ${cle}, ${nombre} faces`);
    assert.equal(sens, 0, `${nom} : deux faces parcourent une arête dans le même sens, ${cle}`);
  }
  assert.equal(composantes(triangles).length, 1, `${nom} : morceau détaché du volume principal`);
}
function distancePointSegment(p, a, b) {
  const ab = sous(b, a), ap = sous(p, a), t = Math.max(0, Math.min(1, scal(ap, ab) / scal(ab, ab)));
  return Math.hypot(...ap.map((v, k) => v - t * ab[k]));
}
function distancePointTriangle(p, tri) {
  const [a, b, c] = tri, ab = sous(b, a), ac = sous(c, a), ap = sous(p, a);
  const aa = scal(ab, ab), cc = scal(ac, ac), abac = scal(ab, ac), d = aa * cc - abac * abac;
  const v = (cc * scal(ap, ab) - abac * scal(ap, ac)) / d;
  const w = (aa * scal(ap, ac) - abac * scal(ap, ab)) / d;
  if (v >= -1e-10 && w >= -1e-10 && v + w <= 1 + 1e-10) {
    const n = croix(ab, ac);
    return Math.abs(scal(ap, n)) / Math.hypot(...n);
  }
  return Math.min(distancePointSegment(p, a, b), distancePointSegment(p, b, c), distancePointSegment(p, c, a));
}
function distanceSurfaces(a, b) {
  let minimum = Infinity;
  for (const p of sommetsUniques(a)) for (const tri of b) minimum = Math.min(minimum, distancePointTriangle(p, tri));
  for (const p of sommetsUniques(b)) for (const tri of a) minimum = Math.min(minimum, distancePointTriangle(p, tri));
  return minimum;
}
function devantPoint(tri, y, z) {
  const [a, b, c] = tri, by = b[1] - a[1], bz = b[2] - a[2], cy = c[1] - a[1], cz = c[2] - a[2];
  const d = by * cz - bz * cy;
  if (Math.abs(d) < 1e-14) return false;
  const u = ((y - a[1]) * cz - (z - a[2]) * cy) / d;
  const v = (by * (z - a[2]) - bz * (y - a[1])) / d;
  return u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9 && a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]) > 0.1;
}
function intersectionsX(triangles, y, z) {
  const intersections = [];
  for (const tri of triangles) {
    const [a, b, c] = tri, by = b[1] - a[1], bz = b[2] - a[2], cy = c[1] - a[1], cz = c[2] - a[2];
    const d = by * cz - bz * cy;
    if (Math.abs(d) < 1e-14) continue;
    const u = ((y - a[1]) * cz - (z - a[2]) * cy) / d;
    const v = (by * (z - a[2]) - bz * (y - a[1])) / d;
    if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
    intersections.push({
      x: a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]),
      nx: (1 - u - v) * tri[3][0] + u * tri[4][0] + v * tri[5][0]
    });
  }
  intersections.sort((a, b) => a.x - b.x);
  // Un rayon peut croiser l'arête commune de deux triangles d'une même face.
  return intersections.filter((p, i) => !i || p.x - intersections[i - 1].x > 1e-8);
}

verifier('JavaScript autonome : ni import, DOM, réseau, image, ni hasard ambiant', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  assert.doesNotMatch(code, /\b(?:import|require|document|window|navigator|fetch|XMLHttpRequest|WebSocket|Image|Worker)\b/);
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.deepEqual(Object.keys(modele), ['creer']);
});

for (let niveau = 0; niveau < 3; niveau++) {
  const pieces = niveaux[niveau];
  verifier(`niveau ${niveau} : pièces, palette linéaire et budget ${BUDGETS[niveau]}`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set(), palettes = new Set(), groupes = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-casque-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `nom répété : ${piece.nom}`);
      noms.add(piece.nom);
      assert.ok(['casque', 'buste'].includes(piece.groupe), `groupe de ${piece.nom}`);
      groupes.add(piece.groupe);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `triangles de ${piece.nom}`);
      assert.ok(PALETTE.has(piece.mat), `matière ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert.ok(PALETTE.get(piece.mat).some(c => c.every((v, k) => v === piece.couleur[k])), `couleur de ${piece.nom}`);
      palettes.add(`${piece.mat}/${piece.couleur.join(',')}`);
    }
    assert.equal(groupes.size, 2);
    for (const [mat, couleurs] of PALETTE) for (const couleur of couleurs) {
      if (niveau === 2 && mat === 1.125) continue;
      assert.ok(palettes.has(`${mat}/${couleur.join(',')}`), `palette absente : ${mat}/${couleur}`);
    }
    assert.ok(nombre(pieces) <= BUDGETS[niveau], `${nombre(pieces)} triangles`);
    assert.ok(nombre(pieces) > 0);
    if (niveau) assert.ok(nombre(pieces) < nombre(niveaux[niveau - 1]), 'le niveau lointain doit alléger le maillage');
  });

  verifier(`niveau ${niveau} : aucun NaN, triangles non dégénérés, normales unitaires et sens direct`, () => {
    for (const piece of pieces) for (let t = 0; t < piece.tri.length; t++) {
      const tri = piece.tri[t], contexte = `${piece.nom}, triangle ${t}`;
      assert.ok(Array.isArray(tri) && tri.length === 6, contexte);
      for (const v of tri) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), contexte);
      const nf = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0])), aireDouble = Math.hypot(...nf);
      assert.ok(aireDouble > 1e-16, `triangle dégénéré : ${contexte}`);
      for (let i = 3; i < 6; i++) {
        proche(Math.hypot(...tri[i]), 1, 1e-8, `normale non unitaire : ${contexte}`);
        assert.ok(scal(nf, tri[i]) / aireDouble > -1e-8, `normale opposée au sens direct : ${contexte}`);
      }
      assert.ok(scal(nf, tri[3]) + scal(nf, tri[4]) + scal(nf, tri[5]) > 0, `face retournée : ${contexte}`);
    }
  });

  verifier(`niveau ${niveau} : casque centré de 0,335 × 0,300 × 0,262 m`, () => {
    // L'enveloppe rigide exclut la jugulaire et le vêtement, qui descendent sous le casque.
    const { lo, hi } = boite(pieces.filter(p => p.groupe === 'casque' && p.nom !== 'poste-casque-jugulaire'));
    const tailles = [0.335, 0.300, 0.262];
    for (let k = 0; k < 3; k++) {
      proche(hi[k] - lo[k], tailles[k], 0.001, `dimension de l'axe ${k}`);
      proche((hi[k] + lo[k]) / 2, 0, 0.0005, `centrage de l'axe ${k}`);
    }
  });

  verifier(`niveau ${niveau} : col à −0,24 m et épaules de 0,46 m jusqu'à −0,40 m`, () => {
    const buste = pieces.filter(p => p.groupe === 'buste'), { lo, hi } = boite(buste);
    proche(lo[1], -0.40, 0.001, 'bas des épaules');
    proche(hi[2] - lo[2], 0.46, 0.001, 'largeur des épaules');
    proche((hi[2] + lo[2]) / 2, 0, 0.0005, 'symétrie du buste');
    const textile = pieces.filter(p => p.mat === 29.125);
    assert.ok(textile.some(p => p.tri.some(t => t.slice(0, 3).some(v => Math.abs(v[1] + 0.24) <= 0.003))), 'le col ne rejoint pas y = −0,24');
    assert.ok(boite(textile).hi[1] >= -0.19, 'le textile doit rejoindre le dessous du casque');
    assert.ok(buste.some(p => p.mat === 29.375), 'harnais absent du buste');
  });

  verifier(`niveau ${niveau} : visière bombée devant le visage, peinture rouge séparée`, () => {
    const visiere = pieces.filter(p => p.nom === 'poste-casque-visiere'), { lo, hi } = boite(visiere);
    assert.equal(visiere.length, 1, 'visière absente ou répétée');
    assert.ok(hi[0] > 0.10 && lo[0] >= -0.07, 'visière du côté +x');
    assert.ok(hi[2] - lo[2] > 0.16 && hi[1] - lo[1] > 0.035, 'ouverture de visière trop petite');
    assert.ok(hi[0] - lo[0] > 0.025, 'visière plate');
    assert.ok(pieces.some(p => p.nom === 'poste-casque-bande-rouge' && p.mat === 16 && p.couleur[0] === 0.50));
    assert.ok(pieces.some(p => p.nom === 'poste-casque-coque' && p.mat === 16 && p.couleur[0] === 0.72));
  });

  verifier(`niveau ${niveau} : coque et décor laqués, vis métalliques aux niveaux proches`, () => {
    for (const nom of ['coque', 'bande-rouge', 'mentonniere', 'levre-arriere']) {
      const piece = pieces.find(p => p.nom === `poste-casque-${nom}`);
      assert.ok(piece, `${nom} absent`);
      assert.equal(piece.mat, 16, `${nom} doit employer la laque 16`);
    }
    const axes = pieces.find(p => p.nom === 'poste-casque-axes-pivots');
    if (niveau === 2) assert.equal(axes, undefined, 'vis simplifiées au niveau lointain');
    else {
      assert.ok(axes, 'vis de pivots absentes');
      assert.equal(axes.mat, 1.125, 'les vis doivent employer l’aluminium brossé');
    }
  });

  if (niveau < 2) verifier(`niveau ${niveau} : visière épaisse avec faces extérieure et intérieure opposées`, () => {
    const visiere = pieces.find(p => p.nom === 'poste-casque-visiere');
    for (const z of [-0.04, 0, 0.04]) {
      const surfaces = intersectionsX(visiere.tri, 0.01, z);
      assert.equal(surfaces.length, 2, `visière sans volume au centre z=${z} : ${surfaces.length} intersections`);
      const [interieur, exterieur] = surfaces, epaisseur = exterieur.x - interieur.x;
      assert.ok(epaisseur >= 0.0018 && epaisseur <= 0.004,
        `épaisseur de visière hors 1,8–4 mm à z=${z} : ${epaisseur} m`);
      assert.ok(exterieur.nx > 0.7, `face extérieure retournée à z=${z}`);
      assert.ok(interieur.nx < -0.7, `face intérieure retournée à z=${z}`);
    }
  });

  if (niveau < 2) verifier(`niveau ${niveau} : volume de visière fermé, orienté et soudé aux deux pattes`, () => {
    const visiere = pieces.find(p => p.nom === 'poste-casque-visiere');
    volumeFermeOriente(visiere.tri, `visière niveau ${niveau}`);
  });

  verifier(`niveau ${niveau} : joint raccordé à la coque et largeur nominale de 6 mm`, () => {
    const joint = pieces.find(p => p.nom === 'poste-casque-joint-visiere');
    assert.ok(joint, 'joint absent');
    const coque = pieces.filter(p => ['poste-casque-coque', 'poste-casque-mentonniere'].includes(p.nom)).flatMap(p => p.tri);
    for (const haut of [false, true]) {
      const centre = sommetsUniques(joint.tri).filter(p => Math.abs(p[2]) < 1e-8 && (haut ? p[1] > 0.02 : p[1] < 0));
      assert.ok(centre.length >= 2, 'section médiane du joint absente');
      centre.sort((a, b) => a[1] - b[1]);
      const a = centre[0], b = centre.at(-1), exterieur = haut ? b : a;
      proche(Math.hypot(...sous(a, b)), 0.006, 0.0002, `largeur du joint ${haut ? 'supérieur' : 'inférieur'}`);
      assert.ok(coque.some(tri => distancePointTriangle(exterieur, tri) < 1e-7), 'jour entre le joint extérieur et la coque');
    }
    // Au moins un raccord existe également sur chacun des deux côtés.
    for (const s of [-1, 1]) {
      const bordLateral = sommetsUniques(joint.tri).filter(p => p[2] * s > 0.11 && Math.abs(p[1] - 0.014) < 0.030);
      assert.ok(bordLateral.some(p => coque.some(tri => distancePointTriangle(p, tri) < 1e-7)), 'joint latéral décollé de la coque');
    }
    // Un joint en ruban possède deux contours ; aucun coin ne laisse une fente.
    const aretes = new Map(), voisins = new Map();
    for (const tri of joint.tri) for (let i = 0; i < 3; i++) {
      const a = clePosition(tri[i]), b = clePosition(tri[(i + 1) % 3]);
      const k = [a, b].sort().join('|');
      if (!aretes.has(k)) aretes.set(k, { a, b, nombre: 0 });
      aretes.get(k).nombre++;
    }
    for (const { a, b, nombre } of aretes.values()) if (nombre === 1) {
      if (!voisins.has(a)) voisins.set(a, []);
      if (!voisins.has(b)) voisins.set(b, []);
      voisins.get(a).push(b); voisins.get(b).push(a);
    }
    for (const adjacents of voisins.values()) assert.equal(adjacents.length, 2, 'fente à un raccord du joint');
    let contours = 0;
    const visites = new Set();
    for (const debut of voisins.keys()) if (!visites.has(debut)) {
      contours++;
      const pile = [debut];
      while (pile.length) {
        const k = pile.pop();
        if (visites.has(k)) continue;
        visites.add(k); pile.push(...voisins.get(k));
      }
    }
    assert.ok(contours === 0 || contours === 2, `${contours} contours du joint : découpe parasite`);
  });

  verifier(`niveau ${niveau} : trois évents distincts et mentonnière réellement ouverte aux niveaux proches`, () => {
    const fentes = pieces.find(p => p.nom === 'poste-casque-fentes'), menton = pieces.find(p => p.nom === 'poste-casque-mentonniere');
    assert.ok(fentes && menton);
    const ouvertures = composantes(fentes.tri);
    assert.equal(ouvertures.length, 3, 'trois évents séparés');
    for (const tri of ouvertures) {
      const { lo, hi } = boite([{ tri }]), y = (lo[1] + hi[1]) / 2;
      assert.ok(hi[2] - lo[2] > 0.05 && hi[1] - lo[1] >= 0.003 && hi[1] - lo[1] < 0.012, 'proportions de fente');
      assert.ok(lo[0] > 0.1, 'fente à l’arrière du casque');
      if (niveau < 2) assert.ok(!menton.tri.some(t => devantPoint(t, y, 0)), 'coque pleine derrière un évent');
    }
  });

  verifier(`niveau ${niveau} : visière reliée aux deux pivots par ses pattes latérales`, () => {
    const vitre = pieces.find(p => p.nom === 'poste-casque-visiere');
    const parties = composantes(vitre.tri), principale = parties[0];
    for (const partie of parties.slice(1)) {
      // Tolérance de discrétisation du bord courbe : 1 mm près, 2 mm au loin.
      assert.ok(distanceSurfaces(partie, principale) < (niveau === 2 ? 0.002 : 0.001), 'patte isolée de la visière');
    }
    for (const cote of ['g', 'd']) {
      const pivot = pieces.find(p => p.nom === `poste-casque-pivot-${cote}`);
      assert.ok(pivot, `pivot ${cote} absent`);
      assert.ok(distanceSurfaces(vitre.tri, pivot.tri) < 0.003, `visière détachée du pivot ${cote}`);
    }
  });

  verifier(`niveau ${niveau} : symétrie gauche-droite des positions, normales et matières`, () => {
    const ensembles = new Map();
    for (const piece of pieces) {
      const m = matiere(piece);
      if (!ensembles.has(m)) ensembles.set(m, new Set());
      const sommets = ensembles.get(m);
      for (const tri of piece.tri) for (let i = 0; i < 3; i++) sommets.add(cle(tri[i], tri[i + 3]));
    }
    for (const piece of pieces) {
      const sommets = ensembles.get(matiere(piece));
      for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
        const p = tri[i], n = tri[i + 3];
        assert.ok(sommets.has(cle([p[0], p[1], -p[2]], [n[0], n[1], -n[2]])), `miroir manquant : ${piece.nom}, ${p}`);
      }
    }
  });

  verifier(`niveau ${niveau} : déterminisme dans deux contextes et absence de cache mutable partagé`, () => {
    const attendu = empreinte(pieces), options = Object.freeze({ niveau });
    const deuxieme = modele.creer(options), neuf = charger().creer(options);
    assert.equal(empreinte(deuxieme), attendu, 'deux appels donnent des géométries différentes');
    assert.equal(empreinte(neuf), attendu, 'le résultat dépend du contexte de chargement');
    assert.notEqual(deuxieme, pieces);
    deuxieme[0].tri[0][0][0] += 1;
    deuxieme[0].tri[0][3][1] += 1;
    deuxieme[0].couleur[0] = 0.123456;
    deuxieme[0].tri.pop();
    assert.equal(empreinte(pieces), attendu, 'les appels partagent des tableaux mutables');
    assert.equal(empreinte(modele.creer(options)), attendu, 'une mutation contamine les appels futurs');
  });
}

verifier('jugulaire visible des deux côtés : volume près et faces opposées au loin', () => {
  for (let niveau = 0; niveau < 3; niveau++) {
    const jugulaire = niveaux[niveau].find(p => p.nom === 'poste-casque-jugulaire');
    assert.ok(jugulaire, `jugulaire absente au niveau ${niveau}`);
    if (niveau === 0) {
      volumeFermeOriente(jugulaire.tri, 'jugulaire niveau 0');
      continue;
    }
    const signatures = new Set(jugulaire.tri.map(tri =>
      tri.slice(0, 3).map((p, i) => cle(p, tri[i + 3])).sort().join('|')));
    for (const tri of jugulaire.tri) {
      const opposee = tri.slice(0, 3).map((p, i) => cle(p, tri[i + 3].map(v => -v))).sort().join('|');
      assert.ok(signatures.has(opposee), `jugulaire sans face opposée au niveau ${niveau}`);
    }
  }
});

verifier('niveau 2 : le harnais épouse les vraies facettes du buste', () => {
  const corps = niveaux[2].find(p => p.nom === 'poste-casque-epaules').tri;
  for (const piece of niveaux[2].filter(p => p.nom.startsWith('poste-casque-harnais-'))) for (const tri of piece.tri) {
    const points = tri.slice(0, 3).concat([tri[0].map((v, k) => (v + tri[1][k] + tri[2][k]) / 3)]);
    for (const p of points) {
      let distance = Infinity, face;
      for (const t of corps) {
        const d = distancePointTriangle(p, t);
        if (d < distance) { distance = d; face = t; }
      }
      assert.ok(distance < 0.002, `sangle flottante : ${distance} m`);
      const n = croix(sous(face[1], face[0]), sous(face[2], face[0]));
      assert.ok(scal(n, sous(p, face[0])) / Math.hypot(...n) >= -1e-7, 'sangle traversant le tissu');
    }
  }
});

verifier('coque et visière : normales interpolées sur les courbes', () => {
  let lisses = 0, total = 0;
  for (const piece of niveaux[0].filter(p => ['poste-casque-coque', 'poste-casque-visiere'].includes(p.nom))) for (const tri of piece.tri) {
    const nf = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0])), longueur = Math.hypot(...nf);
    if (tri.slice(3).some(n => scal(nf, n) / longueur < 0.99999)) lisses++;
    total++;
  }
  assert.ok(lisses > total * 0.25, `${lisses}/${total} triangles lissés : surface facettée`);
});

console.log(`Casque : ${compte}/${compte} contrôles réussis ; triangles ${niveaux.map(nombre).join(' / ')}.`);
