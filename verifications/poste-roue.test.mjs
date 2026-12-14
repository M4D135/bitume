import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/roue.js', import.meta.url), 'utf8');
const palettes = new Map([
  [7.25, [0.19, 0.176, 0.16]],
  [7, [0.045, 0.043, 0.04]],
  [1.125, [0.20, 0.19, 0.18]],
  [1.25, [0.42, 0.40, 0.37]]
]);
const budgets = [9000, 3000, 500];
const proche = (a, b, epsilon = 1e-7) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
const rayon = p => Math.hypot(p[0], p[2]);
const positions = piece => piece.tri.flatMap(t => t.slice(0, 3));
const serialiser = value => JSON.stringify(value);

function charger() {
  const precedent = {};
  const voisin = {};
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value() { throw new Error('Math.random interdit'); } });
  const contexte = { BITUME: { precedent, poste: { voisin } }, Math: maths };
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error(`${nom} interdit`); } });
  }
  vm.runInNewContext(source, contexte, { filename: 'src/poste/roue.js', timeout: 1000 });
  assert.equal(contexte.BITUME.precedent, precedent);
  assert.equal(contexte.BITUME.poste.voisin, voisin);
  assert.equal(typeof contexte.BITUME.poste.roue.creer, 'function');
  return contexte.BITUME.poste.roue.creer;
}

// Intersection d'une droite parallèle à y : permet de vérifier de vrais jours,
// indépendamment de la couleur, des noms de pièces ou d'un moteur de rendu.
function profondeur(triangle, x, z) {
  const [a, b, c] = triangle;
  const ux = b[0] - a[0], uz = b[2] - a[2];
  const vx = c[0] - a[0], vz = c[2] - a[2];
  const determinant = ux * vz - uz * vx;
  if (Math.abs(determinant) < 1e-14) return null;
  const px = x - a[0], pz = z - a[2];
  const u = (px * vz - pz * vx) / determinant;
  const v = (ux * pz - uz * px) / determinant;
  if (u < -1e-8 || v < -1e-8 || u + v > 1 + 1e-8) return null;
  return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
}

function verifier(pieces, essieu, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  const noms = new Set(), materiaux = new Set();
  const minimum = [Infinity, Infinity, Infinity], maximum = [-Infinity, -Infinity, -Infinity];
  let compte = 0, rayonMax = 0, rayonLevre = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-roue-.+/);
    assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'roue');
    assert.ok(palettes.has(piece.mat), `${piece.nom} : matière inattendue`);
    assert.deepEqual(Array.from(piece.couleur), palettes.get(piece.mat));
    materiaux.add(piece.mat);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0);
    compte += piece.tri.length;
    let volumeSigne = 0;
    for (const [index, t] of piece.tri.entries()) {
      const etiquette = `${essieu}/${niveau}/${piece.nom}/${index}`;
      assert.equal(t.length, 6, etiquette);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, etiquette);
        assert.ok(v.every(Number.isFinite), `${etiquette} : coordonnée non finie`);
      }
      for (const p of t.slice(0, 3)) {
        for (let axe = 0; axe < 3; axe++) {
          minimum[axe] = Math.min(minimum[axe], p[axe]);
          maximum[axe] = Math.max(maximum[axe], p[axe]);
        }
        const r = rayon(p);
        rayonMax = Math.max(rayonMax, r);
        if (piece.mat !== 7.25) assert.ok(r <= 0.205 + 1e-7, `${etiquette} : métal hors jante`);
        if (piece.mat === 1.125) rayonLevre = Math.max(rayonLevre, r);
      }
      const [a, b, c] = t;
      const u = b.map((valeur, i) => valeur - a[i]);
      const v = c.map((valeur, i) => valeur - a[i]);
      const normaleFace = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const aireDouble = Math.hypot(...normaleFace);
      volumeSigne += a.reduce((somme, coordonnee, i) => somme + coordonnee * normaleFace[i], 0) / 6;
      assert.ok(aireDouble > 1e-14, `${etiquette} : triangle dégénéré`);
      let orientation = 0;
      for (const n of t.slice(3)) {
        proche(Math.hypot(...n), 1, 1e-7);
        const produit = normaleFace.reduce((somme, composante, i) => somme + composante * n[i], 0) / aireDouble;
        assert.ok(produit > -1e-7, `${etiquette} : normale opposée à la face`);
        orientation += produit;
      }
      assert.ok(orientation > 1e-6, `${etiquette} : sens direct absent`);
    }
    // Le pneu est fermé : son volume signé contrôle l'extérieur sans faire
    // confiance aux normales fournies (inverser faces ET normales échouerait).
    if (piece.mat === 7.25) assert.ok(volumeSigne > 0, 'enveloppe du pneu orientée vers l’extérieur');
  }
  assert.equal(materiaux.size, palettes.size);
  assert.ok(compte <= budgets[niveau], `${essieu}/${niveau} : ${compte} > ${budgets[niveau]}`);
  const r = essieu === 'ar' ? 0.41 : 0.345;
  const largeur = essieu === 'ar' ? 0.52 : 0.34;
  proche(rayonMax, r);
  proche(rayonLevre, 0.205);
  proche(minimum[1], -largeur / 2);
  proche(maximum[1], largeur / 2);
  proche(minimum[0] + maximum[0], 0);
  proche(minimum[2] + maximum[2], 0);

  const branches = pieces.filter(p => /branche/.test(p.nom));
  const ecrous = pieces.filter(p => /ecrou/.test(p.nom));
  assert.equal(branches.length, 12, 'six branches distinctes par face');
  assert.equal(ecrous.length, 2, 'un seul écrou central par face');
  for (const signe of [-1, 1]) {
    const duCote = piece => positions(piece).reduce((s, p) => s + p[1], 0) * signe > 0;
    const six = branches.filter(duCote);
    assert.equal(six.length, 6, 'six branches sur chaque face');
    assert.equal(ecrous.filter(duCote).length, 1);
    for (const mat of palettes.keys()) {
      assert.ok(pieces.filter(p => p.mat === mat).some(p => positions(p).some(v => signe * v[1] > 0)), `matière ${mat} manquante sur une face`);
    }
    const angles = six.map(piece => {
      const points = positions(piece);
      const moyenne = points.reduce((s, p) => [s[0] + p[0], s[1] + p[2]], [0, 0]);
      return (Math.atan2(moyenne[1], moyenne[0]) + 2 * Math.PI) % (2 * Math.PI);
    }).sort((a, b) => a - b);
    for (let i = 0; i < angles.length; i++) {
      const ecart = (angles[(i + 1) % angles.length] - angles[i] + 2 * Math.PI) % (2 * Math.PI);
      proche(ecart, Math.PI / 3, 1e-6);
    }
    const triangles = pieces.flatMap(p => p.tri).filter(t => t.slice(0, 3).some(p => signe * p[1] > 0));
    let ouverts = 0, pleins = 0;
    for (let i = 0; i < 96; i++) {
      const angle = (i + 0.31) * 2 * Math.PI / 96;
      const x = 0.13 * Math.cos(angle), z = 0.13 * Math.sin(angle);
      const touche = triangles.some(t => {
        const y = profondeur(t, x, z);
        return y !== null && signe * y > 0;
      });
      if (touche) pleins++; else ouverts++;
    }
    assert.ok(ouverts >= 24, `${essieu}/${niveau} : la jante doit rester creuse entre les branches`);
    assert.ok(pleins >= 6, `${essieu}/${niveau} : branches absentes au milieu du voile`);
    const levres = pieces.filter(p => p.mat === 1.125).flatMap(positions);
    const bord = Math.max(...levres.map(p => signe * p[1]));
    for (const branche of six) {
      const fond = positions(branche).filter(p => rayon(p) < 0.09);
      assert.ok(fond.length > 0, 'branche raccordée au moyeu');
      const avant = Math.max(...fond.map(p => signe * p[1]));
      const retrait = bord - avant;
      assert.ok(retrait >= 0.065 && retrait <= 0.115, `voile insuffisamment creusé : ${retrait} m`);
    }
  }
  return compte;
}

for (const essieu of ['av', 'ar']) {
  for (const niveau of [0, 1, 2]) {
    test(`roue ${essieu}, niveau ${niveau} : géométrie, cotes, matières et creux`, t => {
      const creer = charger();
      const options = Object.freeze({ essieu, niveau });
      const pieces = creer(options);
      const triangles = verifier(pieces, essieu, niveau);
      const attendu = serialiser(pieces);
      assert.equal(serialiser(creer(options)), attendu, 'même instance : résultat déterministe');
      assert.equal(serialiser(charger()(options)), attendu, 'nouveau contexte : résultat déterministe');
      t.diagnostic(`${triangles} triangles / ${budgets[niveau]}`);
    });
  }
}

test('chargement autonome et conservation du registre existant', () => {
  const contexte = {};
  vm.runInNewContext(source, contexte, { timeout: 1000 });
  assert.equal(typeof contexte.BITUME.poste.roue.creer, 'function');
  charger();
});

test('options absentes ou invalides : avant, niveau zéro', () => {
  const creer = charger();
  const attendu = serialiser(creer({ essieu: 'av', niveau: 0 }));
  for (const options of [undefined, null, {}, { essieu: 'inconnu', niveau: NaN }, { essieu: 'arriere', niveau: -1 }, { niveau: 3 }, { niveau: 0.5 }]) {
    assert.equal(serialiser(creer(options)), attendu);
  }
});

test('les résultats successifs ne partagent pas de données mutables', () => {
  const creer = charger();
  const options = { essieu: 'ar', niveau: 1 };
  const premier = creer(options);
  const attendu = serialiser(premier);
  premier[0].tri[0][0][0] += 12;
  premier[0].tri[0][3][0] = 15;
  premier[0].couleur[0] = -1;
  premier[0].nom = 'modification du consommateur';
  assert.equal(serialiser(creer(options)), attendu);
  assert.deepEqual(options, { essieu: 'ar', niveau: 1 });
});

test('les deux lèvres de la jante arrière se logent dans le pneu de course de 44 cm', () => {
  const creer = charger();
  for (const niveau of [0, 1, 2]) {
    const pieces = creer({ essieu: 'ar', niveau, largeur: .44 });
    const levres = pieces.filter(p => p.nom.endsWith('-levres')).flatMap(positions);
    for (const signe of [-1, 1]) {
      const bord = Math.max(...levres.map(p => p[1] * signe));
      assert.ok(bord >= .201 && bord <= .204, 'épaulement hors flanc ' + bord);
    }
  }
});
