// Mission 29 : contrat du module isolé, géométrie réellement livrée et trois poses.
// Aucun moteur de rendu, DOM, ressource ou module du jeu n'est nécessaire.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/mecanicien.js', import.meta.url), 'utf8');
const interdits = ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
  'Worker', 'localStorage', 'sessionStorage', 'require', 'process'];
function charger() {
  const sentinelle = Object.freeze({ intact: true });
  const hasardInterdit = Object.create(Math);
  hasardInterdit.random = () => { throw new Error('Un tirage aléatoire est interdit'); };
  const contexte = { BITUME: { sentinelle, poste: { temoin: sentinelle } }, Math: hasardInterdit };
  for (const nom of interdits) Object.defineProperty(contexte, nom, {
    get() { throw new Error('Dépendance interdite : ' + nom); }
  });
  vm.runInNewContext(source, contexte, {
    filename: 'src/poste/mecanicien.js', timeout: 5000,
    contextCodeGeneration: { strings: false, wasm: false }
  });
  assert.equal(contexte.BITUME.sentinelle, sentinelle, 'conserver BITUME existant');
  assert.equal(contexte.BITUME.poste.temoin, sentinelle, 'conserver les autres pièces');
  assert.equal(typeof contexte.BITUME.poste.mecanicien?.creer, 'function');
  return contexte.BITUME.poste.mecanicien;
}

const module = charger();
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const distance = (a, b) => Math.hypot(...soustraire(a, b));
const triangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], t[i][k]);
      max[k] = Math.max(max[k], t[i][k]);
    }
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}
function verifierCoque(piece) {
  const sommets = new Map(), aretes = new Map(), origine = piece.tri[0][0];
  let volumeSix = 0;
  const souder = p => {
    // Les normales séparées des caps gardent les mêmes positions. La grille de
    // 0,1 nm absorbe les arrondis des rotations sans confondre les détails utiles.
    const cle = p.map(v => Math.round(v * 1e10)).join(',');
    if (!sommets.has(cle)) sommets.set(cle, sommets.size);
    return sommets.get(cle);
  };
  for (const t of piece.tri) {
    const ids = t.slice(0, 3).map(souder);
    for (const [a, b] of [[ids[0], ids[1]], [ids[1], ids[2]], [ids[2], ids[0]]]) {
      assert.notEqual(a, b, piece.nom + ' : arête non effondrée après soudure');
      const cle = a < b ? a + ',' + b : b + ',' + a;
      const etat = aretes.get(cle) || { nombre: 0, orientation: 0 };
      etat.nombre++;
      etat.orientation += a < b ? 1 : -1;
      aretes.set(cle, etat);
    }
    // Origine locale : évite une soustraction de grands volumes pour les petits
    // détails du visage et des gants, quelle que soit la pose dans le monde.
    volumeSix += scalaire(soustraire(t[0], origine),
      croix(soustraire(t[1], origine), soustraire(t[2], origine)));
  }
  for (const [cle, etat] of aretes) {
    assert.equal(etat.nombre, 2, piece.nom + ' : coque fermée, arête ' + cle);
    assert.equal(etat.orientation, 0, piece.nom + ' : arête parcourue en sens opposés ' + cle);
  }
  assert.ok(Number.isFinite(volumeSix) && volumeSix > 0,
    piece.nom + ' : volume signé positif, faces tournées vers l’extérieur');
}
const modeles = [0, 1].map(niveau => [0, 1, 2].map(pose =>
  module.creer(Object.freeze({ niveau, pose }))));
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);

test('chargement autonome et valeurs par défaut : debout, détail complet', () => {
  assert.equal(empreinte(module.creer()), empreinte(modeles[0][0]));
  assert.equal(empreinte(module.creer({})), empreinte(modeles[0][0]));
  assert.equal(empreinte(module.creer({ pose: 0 })), empreinte(modeles[0][0]));
  assert.equal(empreinte(module.creer({ niveau: 0 })), empreinte(modeles[0][0]));
  // Les commentaires documentaires ne constituent pas des dépendances exécutées.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])\s*\(/);
  assert.doesNotMatch(code, /\b(?:import|require)\s*(?:\(|['"]|\{)/);
});

for (const niveau of [0, 1]) for (const pose of [0, 1, 2]) {
  const identifiant = `niveau ${niveau}, pose ${pose}`;
  test(`${identifiant} : pièces, matériaux, nombres finis, normales et faces`, () => {
    const pieces = modeles[niveau][pose];
    assert.ok(Array.isArray(pieces) && pieces.length > 0, 'tableau non vide');
    const noms = new Set();
    for (const p of pieces) {
      assert.match(p.nom, /^poste-mecanicien-.+/);
      assert.ok(!noms.has(p.nom), 'nom de pièce unique : ' + p.nom);
      noms.add(p.nom);
      assert.equal(p.groupe, 'mecanicien');
      assert.ok(matieres.has(p.mat), `${p.nom} : matière ${p.mat}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, 'couleur RGB unique');
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'couleur linéaire bornée');
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, p.nom + ' : géométrie non vide');
      for (let i = 0; i < p.tri.length; i++) {
        const t = p.tri[i], libelle = `${p.nom}, face ${i}`;
        assert.ok(Array.isArray(t) && t.length === 6, libelle + ' : trois positions et trois normales');
        for (const v of t) {
          assert.ok(Array.isArray(v) && v.length === 3, libelle + ' : vecteur 3D');
          assert.ok(v.every(Number.isFinite), libelle + ' : aucun NaN ni infini');
        }
        const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
        const aireDouble = Math.hypot(...face);
        assert.ok(aireDouble > 1e-14, libelle + ' : face non dégénérée');
        for (let j = 3; j < 6; j++) {
          assert.ok(Math.abs(Math.hypot(...t[j]) - 1) < 1e-6, libelle + ' : normale unitaire');
          assert.ok(scalaire(face, t[j]) / aireDouble >= -1e-6,
            libelle + ' : normale du même côté que la face');
        }
        const moyenne = [0, 1, 2].map(k => t[3][k] + t[4][k] + t[5][k]);
        assert.ok(scalaire(face, moyenne) > 0, libelle + ' : winding cohérent avec les normales');
      }
    }
  });

  test(`${identifiant} : budget et appui au sol`, () => {
    const pieces = modeles[niveau][pose], nombre = triangles(pieces), b = bornes(pieces);
    assert.ok(nombre > 0 && nombre <= (niveau === 0 ? 14000 : 1800), `${nombre} triangles`);
    assert.ok(b.min[1] >= -1e-8, 'aucune chaussure ni aucun autre sommet sous le sol');
    assert.ok(b.min[1] <= .005, 'au moins un appui sur le sol y = 0');
    assert.ok(b.taille.every(v => v > 0 && v < 3), 'cotes en mètres, pas en centimètres');
    if (niveau === 1) assert.ok(nombre < triangles(modeles[0][pose]), 'le niveau 1 allège réellement le modèle');
  });

  test(`${identifiant} : coques fermées, arêtes opposées et volumes orientés vers l’extérieur`, () => {
    for (const piece of modeles[niveau][pose]) verifierCoque(piece);
  });
}

test('le contrôle de volume rejette une coque dont faces et normales sont toutes inversées', () => {
  const piece = structuredClone(modeles[1][0][0]);
  for (const t of piece.tri) {
    [t[1], t[2]] = [t[2], t[1]];
    [t[4], t[5]] = [t[5], t[4]];
    for (let i = 3; i < 6; i++) t[i] = t[i].map(v => -v);
  }
  assert.throws(() => verifierCoque(piece), /volume signé positif/);
});

test('cotes humaines : 1,78 m debout, posture accroupie et bras réellement levé', () => {
  for (const niveau of [0, 1]) {
    const [debout, accroupi, leve] = modeles[niveau].map(bornes);
    assert.ok(Math.abs(debout.max[1] - 1.78) <= .005, 'sommet debout à 1,78 m');
    assert.ok(debout.taille[2] >= .35 && debout.taille[2] <= .85, 'largeur de silhouette humaine');
    assert.ok(debout.taille[0] >= .15 && debout.taille[0] <= .60, 'épaisseur et longueur des chaussures plausibles');
    assert.ok(accroupi.max[1] < debout.max[1] - .15, 'bassin abaissé : la pose 1 est accroupie');
    assert.ok(accroupi.max[1] > .85, 'le modèle accroupi conserve un buste et une tête');
    assert.ok(leve.max[1] > debout.max[1] + .05, 'la main levée dépasse effectivement la tête');
    for (const pose of [0, 1, 2]) {
      const haut = bornes(modeles[0][pose]), bas = bornes(modeles[1][pose]);
      for (let k = 0; k < 3; k++) {
        assert.ok(Math.abs(haut.min[k] - bas.min[k]) <= .03, 'niveau 1 : silhouette minimale préservée');
        assert.ok(Math.abs(haut.max[k] - bas.max[k]) <= .03, 'niveau 1 : silhouette maximale préservée');
      }
    }
  }
});

function verifierRigidite(reference, candidat) {
  const parNom = new Map(candidat.map(p => [p.nom, p]));
  assert.equal(parNom.size, reference.length, 'les trois poses conservent les mêmes pièces');
  for (const piece of reference) {
    const autre = parNom.get(piece.nom);
    assert.ok(autre, 'pièce préservée : ' + piece.nom);
    assert.equal(autre.tri.length, piece.tri.length, piece.nom + ' : topologie constante');
    // Longueurs mesurées sur les vrais sommets ; aucune formule de pose du module n'est recopiée.
    for (let i = 0; i < piece.tri.length; i++) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const avant = distance(piece.tri[i][a], piece.tri[i][b]);
      const apres = distance(autre.tri[i][a], autre.tri[i][b]);
      assert.ok(Math.abs(avant - apres) <= 1e-9, `${piece.nom}, face ${i} : longueur rigide conservée`);
    }
    // Des diagonales entre faces distantes détectent une déformation qui préserverait les arêtes.
    const ancre = piece.tri[0][0], ancreAutre = autre.tri[0][0];
    for (const fraction of [.125, .25, .5, .75, .875, 1]) {
      const index = Math.floor((piece.tri.length - 1) * fraction);
      for (let coin = 0; coin < 3; coin++) {
        assert.ok(Math.abs(distance(ancre, piece.tri[index][coin])
          - distance(ancreAutre, autre.tri[index][coin])) <= 1e-9,
        piece.nom + ' : diagonale conservée, aucun membre élastique');
      }
    }
  }
}

test('les trois poses déplacent les pièces rigides sans allonger ni rétrécir les membres', () => {
  for (const niveau of [0, 1]) {
    verifierRigidite(modeles[niveau][0], modeles[niveau][1]);
    verifierRigidite(modeles[niveau][0], modeles[niveau][2]);
  }
});

test('le contrôle de rigidité rejette une contraction artificielle', () => {
  const reference = modeles[1][0], faux = structuredClone(reference);
  const piece = faux.find(p => p.tri.length >= 4);
  assert.ok(piece, 'une surface est disponible pour le témoin négatif');
  const pivot = piece.tri[0][0].slice();
  for (const t of piece.tri) for (let i = 0; i < 3; i++) {
    t[i] = t[i].map((v, k) => pivot[k] + .8 * (v - pivot[k]));
  }
  assert.throws(() => verifierRigidite(reference, faux), { name: 'AssertionError' });
});

test('déterminisme indépendant de l’ordre des appels et du contexte de chargement', () => {
  const neuf = charger();
  for (const niveau of [1, 0]) for (const pose of [2, 0, 1]) {
    const attendu = empreinte(modeles[niveau][pose]);
    assert.equal(empreinte(module.creer({ niveau, pose })), attendu, 'appel répété');
    assert.equal(empreinte(neuf.creer({ niveau, pose })), attendu, 'contexte neuf');
  }
  for (const niveau of [0, 1]) {
    assert.equal(new Set(modeles[niveau].map(empreinte)).size, 3, 'trois poses distinctes');
  }
});

test('les sorties sont indépendantes : modifier un appel ne corrompt pas les suivants', () => {
  const attendu = empreinte(modeles[1][0]), premier = module.creer({ niveau: 1, pose: 0 });
  premier[0].tri[0][0][0] += 10;
  premier[0].couleur[0] = .999;
  assert.equal(empreinte(module.creer({ niveau: 1, pose: 0 })), attendu);
});
