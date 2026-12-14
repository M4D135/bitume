// Contrat des rochers procéduraux : exécution isolée, cotes, géométrie et trois budgets.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/rochers.js', import.meta.url), 'utf8');
const LIMITES = [6000, 800, 120];
const COTES = { bloc: [1.5, 1.5], affleurement: [6, 2], falaise: [12, 6] };
const GRAINES = [0, 1, 42, 0xffffffff];
const MATIERES = new Map([
  [23, [0.20, 0.175, 0.145]],
  [27.25, [0.060, 0.075, 0.020]]
]);

function charger() {
  const interdit = nom => () => { throw new Error(`Dépendance interdite : ${nom}`); };
  const mathematiques = Object.create(Math);
  mathematiques.random = interdit('Math.random');
  const contexte = vm.createContext({
    Math: mathematiques,
    fetch: interdit('fetch'),
    require: interdit('require'),
    Image: interdit('Image'),
    XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket')
  });
  vm.runInContext(source, contexte, { filename: 'src/poste/rochers.js', timeout: 1000 });
  assert.equal(typeof contexte.BITUME?.poste?.rochers?.creer, 'function');
  return contexte.BITUME.poste.rochers.creer;
}

const creer = charger();
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const geometrie = pieces => empreinte(pieces.map(piece => piece.tri));

function mesurer(pieces, contexte) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, `${contexte} : pièces absentes`);
  const noms = new Set();
  const matieres = new Set();
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let triangles = 0, volumeRoche = 0, surfaceAvant = 0, normalesLissees = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-rochers-[a-zA-Z0-9_-]+$/, contexte);
    assert.ok(!noms.has(piece.nom), `${contexte} : nom répété ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'rochers', contexte);
    assert.ok(MATIERES.has(piece.mat), `${contexte} : matière ${piece.mat}`);
    assert.ok(Array.isArray(piece.couleur), `${contexte} : couleur absente`);
    assert.deepEqual(Array.from(piece.couleur), MATIERES.get(piece.mat), contexte);
    matieres.add(piece.mat);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${contexte} : pièce vide`);
    triangles += piece.tri.length;
    for (const tri of piece.tri) {
      assert.ok(Array.isArray(tri) && tri.length === 6, `${contexte} : format de triangle`);
      for (const vecteur of tri) {
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3, `${contexte} : format de vecteur`);
        assert.ok(vecteur.every(Number.isFinite), `${contexte} : NaN ou infini`);
      }
      for (let i = 0; i < 3; i++) for (let axe = 0; axe < 3; axe++) {
        lo[axe] = Math.min(lo[axe], tri[i][axe]);
        hi[axe] = Math.max(hi[axe], tri[i][axe]);
      }
      const face = croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${contexte} : triangle dégénéré`);
      for (let i = 3; i < 6; i++) {
        assert.ok(Math.abs(Math.hypot(...tri[i]) - 1) < 1e-7, `${contexte} : normale non unitaire`);
        const alignement = produit(face, tri[i]) / aireDouble;
        assert.ok(alignement > 1e-8, `${contexte} : normale opposée à la face`);
        if (alignement < 1 - 1e-4) normalesLissees++;
      }
      if (piece.mat === 23) {
        volumeRoche += produit(tri[0], croix(tri[1], tri[2])) / 6;
        if ((tri[0][2] + tri[1][2] + tri[2][2]) / 3 > 0) {
          surfaceAvant += Math.max(0, face[2]) / 2;
        }
      }
    }
  }
  assert.ok(matieres.has(23), `${contexte} : roche absente`);
  assert.ok(matieres.has(27.25), `${contexte} : mousse absente`);
  assert.ok(volumeRoche > 1e-6, `${contexte} : volume rocheux nul ou orientation inversée`);
  return { lo, hi, triangles, surfaceAvant, normalesLissees };
}

for (const [type, [largeur, hauteur]] of Object.entries(COTES)) {
  for (let niveau = 0; niveau <= 2; niveau++) {
    test(`${type}, niveau ${niveau} : géométrie saine, cotes et budget sur quatre graines`, () => {
      for (const graine of GRAINES) {
        const contexte = `${type}/${niveau}/${graine}`;
        const options = Object.freeze({ type, graine, niveau });
        const mesure = mesurer(creer(options), contexte);
        assert.ok(mesure.triangles <= LIMITES[niveau], `${contexte} : ${mesure.triangles} > ${LIMITES[niveau]}`);
        assert.ok(Math.abs(mesure.lo[1]) < 1e-7, `${contexte} : pied y=${mesure.lo[1]}`);
        assert.ok(Math.abs(mesure.hi[0] - mesure.lo[0] - largeur) < 1e-6, `${contexte} : largeur`);
        assert.ok(Math.abs(mesure.hi[1] - hauteur) < 1e-6, `${contexte} : hauteur`);
        for (const axe of [0, 2]) {
          assert.ok(Math.abs(mesure.hi[axe] + mesure.lo[axe]) < 1e-6, `${contexte} : centrage axe ${axe}`);
        }
        const profondeur = mesure.hi[2] - mesure.lo[2];
        assert.ok(profondeur > 0.1 && profondeur <= largeur + hauteur, `${contexte} : profondeur ${profondeur}`);
        if (niveau === 0) assert.ok(mesure.normalesLissees > 0, `${contexte} : aucune normale lissée`);
        if (type === 'falaise') {
          assert.ok(mesure.surfaceAvant > largeur * hauteur * 0.20, `${contexte} : face +z insuffisante`);
        }
      }
    });
  }
  test(`${type} : déterminisme, graine effective et indépendance des appels`, () => {
    for (let niveau = 0; niveau <= 2; niveau++) {
      const options = Object.freeze({ type, graine: 4257, niveau });
      const premier = creer(options);
      const attendu = empreinte(premier);
      assert.equal(empreinte(creer(options)), attendu, 'deux appels identiques');
      assert.equal(empreinte(charger()(options)), attendu, 'chargement dans un contexte neuf');
      assert.notEqual(geometrie(creer({ type, graine: 4258, niveau })), geometrie(premier), 'la graine change la géométrie');
      creer({ type, graine: 127, niveau: (niveau + 1) % 3 });
      assert.equal(empreinte(creer(options)), attendu, 'un autre appel ne change pas la suite');
      premier[0].tri[0][0][0] += 17;
      premier[0].couleur[0] += 0.1;
      assert.equal(empreinte(creer(options)), attendu, 'aucune référence mutable partagée entre appels');
    }
  });
}

test('dos, joints et éboulis fermés : chaque arête est partagée en sens opposés', () => {
  for (const type of Object.keys(COTES)) for (let niveau = 0; niveau <= 2; niveau++) {
    const contexte = `${type}/${niveau}/42`, aretes = new Map();
    // Les limites roche/mousse partagent la même peau : réunir toutes les matières.
    for (const piece of creer({ type, niveau, graine: 42 })) for (const tri of piece.tri) {
      for (let i = 0; i < 3; i++) {
        const a = tri[i].join(','), b = tri[(i + 1) % 3].join(',');
        const cle = a < b ? a + '|' + b : b + '|' + a;
        const compte = aretes.get(cle) || { faces: 0, sens: 0 };
        compte.faces++;
        compte.sens += a < b ? 1 : -1;
        aretes.set(cle, compte);
      }
    }
    for (const [cle, compte] of aretes) {
      assert.equal(compte.faces, 2, `${contexte} : arête ouverte ou non manifold ${cle}`);
      assert.equal(compte.sens, 0, `${contexte} : faces de même sens sur ${cle}`);
    }
  }
});

test('chargement et génération ne dépendent ni du DOM, ni du réseau, ni de Math.random', () => {
  const seul = charger();
  for (const type of Object.keys(COTES)) {
    const pieces = seul({ type, graine: 73, niveau: 2 });
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
  }
  // Les entrées voisines de BITUME.poste doivent survivre au chargement du module.
  const contexte = vm.createContext({ BITUME: { poste: { temoin: { conserve: true } } } });
  vm.runInContext(source, contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.poste.temoin.conserve, true);
});
