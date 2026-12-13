// Contrat de la pièce autonome : mètres, y haut, droite (-tz, tx), couleurs linéaires.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../src/poste/vibreur.js', import.meta.url), 'utf8');
const ROUGE = [0.36, 0.035, 0.020];
const BLANC = [0.56, 0.52, 0.45];
const BETON = [0.27, 0.25, 0.22];
const PALETTE = new Set([ROUGE, BLANC, BETON].map(c => c.join(',')));
const BUDGETS = [500, 40, 8];
const EPS = 1e-8;

function charger() {
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value() { throw new Error('Math.random interdit'); } });
  Object.freeze(maths);
  const contexte = vm.createContext({ Math: maths });
  vm.runInContext(source, contexte, { filename: 'vibreur.js', timeout: 1000 });
  return contexte.BITUME.poste.vibreur.creer;
}
const creer = charger();
const copie = valeur => JSON.parse(JSON.stringify(valeur));
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const sommets = pieces => pieces.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const moins = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const couleur = (p, c) => p.couleur.join(',') === c.join(',');
const proche = (a, b, message, epsilon = EPS) => assert.ok(Math.abs(a - b) <= epsilon, `${message} : ${a} / ${b}`);

function ligne(longueur, pente = 0) {
  const points = [];
  for (let x = 0; x < longueur; x++) points.push([x, pente * x, 0]);
  points.push([longueur, pente * longueur, 0]);
  return points;
}
function longueurXZ(points) {
  let longueur = 0;
  for (let i = 1; i < points.length; i++) longueur += Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]);
  return longueur;
}
function courbe(longueur = 24, rayon = 18, pente = 0.07) {
  return ligne(longueur).map(([s]) => [rayon * Math.sin(s / rayon), pente * s, rayon * (1 - Math.cos(s / rayon))]);
}
function verifier(pieces, points, niveau, etiquette) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, `${etiquette} : pièces présentes`);
  const noms = new Set();
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-vibreur-/);
    assert.ok(!noms.has(piece.nom), `${etiquette} : nom dupliqué ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'vibreur');
    assert.equal(piece.mat, 22.25);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    assert.ok(PALETTE.has(piece.couleur.join(',')), `${etiquette} : palette linéaire imposée`);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0);
    for (const t of piece.tri) {
      assert.equal(t.length, 6, 'un triangle contient trois sommets et trois normales');
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3);
        assert.ok(v.every(Number.isFinite), `${etiquette} : NaN ou infini`);
      }
      const face = croix(moins(t[1], t[0]), moins(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-13, `${etiquette} : triangle dégénéré`);
      assert.ok(face[1] > 0, `${etiquette} : peau tournée vers le sol`);
      for (let k = 3; k < 6; k++) {
        proche(Math.hypot(...t[k]), 1, `${etiquette} : normale unitaire`);
        assert.ok(scalaire(face, t[k]) > 0, `${etiquette} : winding contraire à la normale`);
      }
    }
  }
  const plafond = Math.floor(longueurXZ(points) * BUDGETS[niveau] + 1e-7);
  assert.ok(nombre(pieces) <= plafond, `${etiquette} : ${nombre(pieces)} triangles > ${plafond}`);
}

test('chargement autonome sans DOM, réseau, image, dépendance ou hasard global', () => {
  assert.equal(typeof creer, 'function');
  const morceaux = creer({ points: ligne(7), cote: 1, graine: 123, niveau: 0 });
  assert.ok(nombre(morceaux) > 0);
  assert.doesNotMatch(source, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require)\b/);
  assert.doesNotMatch(source, /\b(?:import|export)\s|Math\s*\.\s*random\s*\(/);
});

test('format, cotes et faces corrects des deux côtés et aux trois niveaux', () => {
  for (const niveau of [0, 1, 2]) for (const cote of [-1, 1]) {
    const points = ligne(22);
    const pieces = creer({ points, cote, niveau, graine: 54321 });
    verifier(pieces, points, niveau, `niveau ${niveau}, côté ${cote}`);
    const v = sommets(pieces);
    proche(Math.min(...v.map(p => cote * p[2])), 0, 'bord de piste');
    proche(Math.max(...v.map(p => cote * p[2])), 1.30, 'largeur totale de 0,35 + 0,95 m');
    proche(Math.max(...v.map(p => p[1])), 0.055, 'crête de 55 mm', 1e-6);
    assert.ok(Math.min(...v.map(p => p[1])) >= -EPS, 'aucune face sous le plan de pose');
    assert.ok(Math.min(...v.map(p => p[0])) >= -EPS && Math.max(...v.map(p => p[0])) <= 22 + EPS, 'longueur respectée');
    const peinture = pieces.filter(p => !couleur(p, BETON));
    assert.ok(peinture.some(p => couleur(p, ROUGE)) && peinture.some(p => couleur(p, BLANC)));
    const peints = sommets(peinture).map(p => cote * p[2]);
    proche(Math.min(...peints), 0.35, 'début de peinture après le liseré');
    proche(Math.max(...peints), 1.30, 'largeur de peinture de 95 cm');
    const liseres = v.filter(p => cote * p[2] < 0.35 - EPS);
    assert.ok(liseres.length > 0);
    for (const p of liseres) {
      assert.ok(p[1] >= -EPS && p[1] <= (niveau === 0 ? 0.0045 : 0) + EPS, 'relief du liseré limité à 4,5 mm au niveau fin');
      if (Math.abs(p[2]) < EPS) proche(p[1], 0, 'raccord du liseré à la piste');
    }
    for (const p of v.filter(p => Math.abs(cote * p[2] - 1.30) < EPS)) proche(p[1], 0, 'retombée dans l’herbe');
  }
});

test('budgets stricts y compris extrémités, joints et dents tronquées', () => {
  for (const longueur of [1, 2, 2.2, 2.3, 3, 4.4, 7, 22, 44]) {
    for (const niveau of [0, 1, 2]) for (const cote of [-1, 1]) {
      const points = ligne(longueur);
      const pieces = creer({ points, cote, niveau, graine: 1776 });
      const compte = nombre(pieces);
      assert.ok(compte > 0, `${longueur} m, niveau ${niveau} : géométrie vide`);
      assert.ok(compte <= Math.floor(longueur * BUDGETS[niveau] + 1e-7), `${longueur} m, niveau ${niveau} : ${compte} triangles`);
    }
  }
});

test('budgets tenus dans chaque tranche entière de 1 m, sans concentrer les éclats', () => {
  for (const longueur of [22, 44]) for (const graine of [0, 42, 1327]) for (const niveau of [0, 1, 2]) {
    const compteurs = Array(longueur).fill(0);
    const pieces = creer({ points: ligne(longueur), cote: 1, graine, niveau });
    for (const piece of pieces) for (const t of piece.tri) {
      const abscisse = (t[0][0] + t[1][0] + t[2][0]) / 3;
      const metre = Math.floor(abscisse);
      assert.ok(metre >= 0 && metre < longueur, 'barycentre dans la bande');
      compteurs[metre]++;
    }
    for (let metre = 0; metre < compteurs.length; metre++) {
      assert.ok(compteurs[metre] <= BUDGETS[niveau], `${longueur} m, graine ${graine}, niveau ${niveau}, tranche ${metre}–${metre + 1} m : ${compteurs[metre]} > ${BUDGETS[niveau]} triangles`);
    }
  }
});

test('pas de 2,2 m, alternance rouge/blanc et joints de 12 mm sans peinture superposée', () => {
  for (const niveau of [0, 1, 2]) {
    const pieces = creer({ points: ligne(22), cote: 1, niveau, graine: 18 });
    const bornes = Array.from({ length: 10 }, () => [Infinity, -Infinity]);
    for (const p of pieces.filter(p => !couleur(p, BETON))) for (const t of p.tri) {
      const x = t.slice(0, 3).map(v => v[0]);
      const milieu = (x[0] + x[1] + x[2]) / 3;
      const bloc = Math.min(9, Math.floor(milieu / 2.2));
      assert.ok(couleur(p, bloc % 2 ? BLANC : ROUGE), `niveau ${niveau}, bloc ${bloc} : alternance`);
      bornes[bloc][0] = Math.min(bornes[bloc][0], ...x);
      bornes[bloc][1] = Math.max(bornes[bloc][1], ...x);
      assert.ok(Math.min(...x) >= bloc * 2.2 - EPS && Math.max(...x) <= (bloc + 1) * 2.2 + EPS, 'un triangle peint traverse un bloc');
    }
    for (let i = 1; i < bornes.length; i++) proche(bornes[i][0] - bornes[i - 1][1], 0.012, `niveau ${niveau}, joint ${i}`, 1e-6);
  }
});

test('courbe et pente conservent les budgets et des normales orientées unitaires', () => {
  for (const points of [courbe(), ligne(17, 0.12), courbe(22, 8, -0.045)]) {
    for (const niveau of [0, 1, 2]) for (const cote of [-1, 1]) {
      const pieces = creer({ points, cote, niveau, graine: 781 });
      verifier(pieces, points, niveau, `courbe/pente niveau ${niveau}, côté ${cote}`);
      if (points[points.length - 1][2] === 0) {
        for (const p of sommets(pieces)) assert.ok(p[1] - 0.12 * p[0] >= -EPS && p[1] - 0.12 * p[0] <= 0.055 + EPS, 'hauteur relative à la pente');
      }
    }
  }
});

test('la convention droite (-tz, tx) suit les changements de direction', () => {
  for (const cote of [-1, 1]) for (const niveau of [0, 1, 2]) {
    const points = ligne(7).map(([x]) => [10, 2, x + 20]);
    const pieces = creer({ points, cote, niveau, graine: 1 });
    verifier(pieces, points, niveau, `direction +z niveau ${niveau}, côté ${cote}`);
    const v = sommets(pieces);
    const distance = v.map(p => cote * (10 - p[0]));
    proche(Math.min(...distance), 0, 'côté piste de la direction +z');
    proche(Math.max(...distance), 1.30, 'côté extérieur de la direction +z');
    proche(Math.max(...v.map(p => p[1])), 2.055, 'hauteur depuis y=2');
  }
});

test('déterminisme, appels indépendants, graine effective et entrées inchangées', () => {
  const points = ligne(7).map(p => Object.freeze(p));
  Object.freeze(points);
  const options = Object.freeze({ points, cote: -1, graine: 47698, niveau: 0 });
  const avant = JSON.stringify(options);
  const premier = creer(options);
  const attendu = copie(premier);
  assert.deepEqual(copie(creer(options)), attendu);
  assert.deepEqual(copie(charger()(options)), attendu, 'une instance fraîche donne les mêmes triangles');
  assert.notDeepEqual(copie(creer({ ...options, graine: 47699 })), attendu, 'la graine modifie l’usure');
  creer({ points: courbe(7), cote: 1, graine: 0, niveau: 2 });
  assert.deepEqual(copie(creer(options)), attendu, 'aucun état hérité d’un autre appel');
  premier[0].tri[0][0][0] += 100;
  premier[0].couleur[0] = 100;
  assert.deepEqual(copie(creer(options)), attendu, 'les retours ne partagent pas leurs tableaux');
  assert.equal(JSON.stringify(options), avant, 'paramètres conservés');
});

test('doublons et entrées invalides ne produisent ni NaN ni géométrie incohérente', () => {
  for (const niveau of [0, 1, 2]) {
    const points = ligne(7);
    const doubles = points.flatMap(p => [p.slice(), p.slice()]);
    assert.deepEqual(copie(creer({ points: doubles, niveau, graine: 88 })), copie(creer({ points, niveau, graine: 88 })), 'doublons ignorés');
    for (const incorrects of [[], [[0, 0, 0]], [[0, 0, 0], [0, 1, 0]], [[0, 0, 0], [NaN, 0, 1]], [[0, 0, 0], [1, Infinity, 0]], [[0, 0, 0], [1, 0, 0], [0, 0, 0]]]) {
      assert.deepEqual(copie(creer({ points: incorrects, niveau })), [], 'chemin invalide rejeté');
    }
  }
});

test('les coudes pathologiques rejettent le côté intérieur avant que la peau se replie', () => {
  const coudes = [
    [[-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 0, 2]],
    [[0, 0, 0], [1, 0, 0], [0.2, 0, 0.2], [-0.8, 0, 0.2]]
  ];
  for (const points of coudes) for (const niveau of [0, 1, 2]) {
    assert.deepEqual(copie(creer({ points, cote: 1, niveau, graine: 13 })), [], 'coude intérieur trop serré');
    const miroir = points.map(([x, y, z]) => [x, y, -z]);
    assert.deepEqual(copie(creer({ points: miroir, cote: -1, niveau, graine: 13 })), [], 'coude intérieur réfléchi');
  }
});

test('les trois niveaux réduisent réellement la géométrie', () => {
  const comptes = [0, 1, 2].map(niveau => nombre(creer({ points: ligne(22), cote: 1, graine: 42, niveau })));
  assert.ok(comptes[0] > comptes[1] && comptes[1] > comptes[2], `réduction des niveaux : ${comptes.join(' > ')}`);
});

test('éclats : aucune couche superposée à moins de 3 mm à l’intérieur des faces', () => {
  // Sondes géométriques indépendantes du découpage de la peinture : les bords partagés
  // sont permis, une seconde peau presque coplanaire au-dessus du béton ne l’est pas.
  for (const niveau of [0, 1, 2]) {
    const triangles = creer({ points: ligne(7), cote: 1, graine: 4096, niveau }).flatMap(p => p.tri);
    const cellules = new Map(), pas = 0.15;
    for (let i = 0; i < triangles.length; i++) {
      const t = triangles[i];
      const xs = t.slice(0, 3).map(p => Math.floor(p[0] / pas));
      const zs = t.slice(0, 3).map(p => Math.floor(p[2] / pas));
      for (let x = Math.min(...xs); x <= Math.max(...xs); x++) for (let z = Math.min(...zs); z <= Math.max(...zs); z++) {
        const cle = `${x},${z}`;
        if (!cellules.has(cle)) cellules.set(cle, []);
        cellules.get(cle).push(i);
      }
    }
    for (let i = 0; i < triangles.length; i++) {
      const t = triangles[i];
      const centre = [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3);
      const candidats = cellules.get(`${Math.floor(centre[0] / pas)},${Math.floor(centre[2] / pas)}`);
      for (const j of candidats) {
        if (j === i) continue;
        const [a, b, c] = triangles[j];
        const dx1 = b[0] - a[0], dz1 = b[2] - a[2], dx2 = c[0] - a[0], dz2 = c[2] - a[2];
        const determinant = dx1 * dz2 - dz1 * dx2;
        if (Math.abs(determinant) < 1e-14) continue;
        const dx = centre[0] - a[0], dz = centre[2] - a[2];
        const u = (dx * dz2 - dz * dx2) / determinant;
        const v = (dx1 * dz - dz1 * dx) / determinant;
        if (u <= EPS || v <= EPS || u + v >= 1 - EPS) continue;
        const y = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
        assert.ok(Math.abs(y - centre[1]) >= 0.003 - EPS, `niveau ${niveau} : faces ${i}/${j} superposées à ${Math.abs(y - centre[1])} m`);
      }
    }
  }
});
