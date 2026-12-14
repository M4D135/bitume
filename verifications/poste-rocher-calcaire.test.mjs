import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/rocher-calcaire.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const GRAINES = [0, 1, 34, 20261214, 0xffffffff];
const BUDGETS = [3000, 300];
const EPS = 1e-8;

function charger(initial = {}) {
  const contexte = vm.createContext(initial);
  vm.runInContext(`
    Math.random = function () { throw new Error('Hasard non déterministe interdit'); };
    Date.now = function () { throw new Error('Horloge interdite'); };
  `, contexte);
  vm.runInContext(source, contexte, { filename: fichier.pathname, timeout: 5000 });
  const creer = contexte.BITUME?.poste?.['rocher-calcaire']?.creer;
  assert.equal(typeof creer, 'function', 'Le module expose creer(options)');
  return { contexte, creer };
}

const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const moins = (a, b) => a.map((v, i) => v - b[i]);
const croix = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const cleSommet = p => p.map(v => Math.round(v / EPS)).join(',');

function vecteur(v, contexte) {
  assert.ok(Array.isArray(v), `${contexte} : tableau de coordonnées`);
  assert.equal(v.length, 3, `${contexte} : trois coordonnées`);
  for (const n of v) assert.ok(Number.isFinite(n), `${contexte} : ni NaN ni infini`);
}

// La fermeture s'évalue sur toutes les pièces réunies : une frontière de
// couleur peut partager des sommets, et une cavité n'a pas une normale radiale.
function controler(pieces, options) {
  const contexte = `type ${options.type}, niveau ${options.niveau}, graine ${options.graine}`;
  assert.ok(Array.isArray(pieces) && pieces.length > 0, `${contexte} : pièces présentes`);
  const noms = new Set();
  const aretes = new Map();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let volume = 0;
  let normalesLissees = 0;

  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string', `${contexte} : nom de pièce`);
    assert.ok(piece.nom.startsWith('poste-rocher-calcaire-'), `${contexte} : préfixe du nom`);
    assert.ok(!noms.has(piece.nom), `${contexte} : noms uniques`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'rocher-calcaire', `${contexte} : groupe`);
    assert.equal(piece.mat, 23, `${contexte} : matière pierre`);
    vecteur(piece.couleur, `${contexte}, ${piece.nom}, couleur`);
    for (const c of piece.couleur) {
      assert.ok(c >= 0 && c <= 1, `${contexte} : couleur linéaire dans [0, 1]`);
    }
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${contexte} : pièce non vide`);

    for (const tri of piece.tri) {
      assert.ok(Array.isArray(tri), `${contexte} : triangle sous forme de tableau`);
      assert.equal(tri.length, 6, `${contexte} : A, B, C, nA, nB, nC`);
      tri.forEach((v, i) => vecteur(v, `${contexte}, triangle ${triangles}, vecteur ${i}`));
      const face = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-10, `${contexte} : triangle ${triangles} non dégénéré`);
      const normaleFace = face.map(v => v / aireDouble);
      let accord = 0;
      for (let i = 0; i < 3; i++) {
        const p = tri[i];
        const n = tri[i + 3];
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6,
          `${contexte} : normale ${triangles}/${i} unitaire`);
        const cos = produit(normaleFace, n);
        assert.ok(cos >= -1e-7, `${contexte} : normale ${triangles}/${i} non retournée`);
        accord += cos;
        for (let axe = 0; axe < 3; axe++) {
          min[axe] = Math.min(min[axe], p[axe]);
          max[axe] = Math.max(max[axe], p[axe]);
        }
      }
      assert.ok(accord > 0.1, `${contexte} : normales accordées à la face ${triangles}`);
      if (Math.hypot(...moins(tri[3], tri[4])) > 1e-5 ||
          Math.hypot(...moins(tri[4], tri[5])) > 1e-5) normalesLissees++;
      volume += produit(tri[0], croix(tri[1], tri[2])) / 6;
      const ids = tri.slice(0, 3).map(cleSommet);
      for (let i = 0; i < 3; i++) {
        const a = ids[i];
        const b = ids[(i + 1) % 3];
        assert.notEqual(a, b, `${contexte} : arête de longueur non nulle`);
        const cle = a < b ? `${a}|${b}` : `${b}|${a}`;
        const entree = aretes.get(cle) || { nombre: 0, sens: 0 };
        entree.nombre++;
        entree.sens += a < b ? 1 : -1;
        aretes.set(cle, entree);
      }
      triangles++;
    }
  }

  assert.ok(triangles <= BUDGETS[options.niveau],
    `${contexte} : ${triangles} triangles dépassent ${BUDGETS[options.niveau]}`);
  const cotes = max.map((v, i) => v - min[i]);
  assert.ok(min[1] >= -EPS, `${contexte} : aucun sommet sous le sol`);
  assert.ok(Math.abs(min[1]) <= EPS, `${contexte} : le rocher touche y = 0`);
  assert.ok(cotes.every(v => v > 0 && v <= 6 + EPS), `${contexte} : cotes ${cotes}`);
  assert.ok(Math.max(...cotes) >= 2 - EPS, `${contexte} : dimension dominante d'au moins 2 m`);
  assert.ok(volume > 1e-6, `${contexte} : volume signé positif, faces vers l'extérieur`);
  assert.ok(normalesLissees > 0, `${contexte} : normales interpolées sur les surfaces lissées`);
  for (const [cle, arete] of aretes) {
    assert.equal(arete.nombre, 2, `${contexte} : maillage fermé sur l'arête ${cle}`);
    assert.equal(arete.sens, 0, `${contexte} : orientations opposées sur l'arête ${cle}`);
  }
  return { triangles, cotes, volume };
}

function empreinteGeometrie(pieces) {
  const hash = createHash('sha256');
  for (const piece of pieces) {
    for (const tri of piece.tri) {
      for (let i = 0; i < 3; i++) hash.update(`${tri[i].join(',')};`);
    }
  }
  return hash.digest('hex');
}

test('module autonome : aucune dépendance, ressource ou source de hasard externe', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code,
    /\b(?:window|document|navigator|Image|fetch|XMLHttpRequest|WebSocket|require|import)\b/);
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\bDate\s*(?:\.\s*now|\()/);
  const { creer } = charger();
  assert.ok(creer().length > 0, 'Création sans DOM ni moteur chargé');
});

test('l’enregistrement préserve le namespace et les autres modules', () => {
  const voisin = Object.freeze({ intact: true });
  const marqueur = Object.freeze({ intact: true });
  const initial = { BITUME: { marqueur, poste: { voisin } } };
  const { contexte } = charger(initial);
  assert.equal(contexte.BITUME.marqueur, marqueur);
  assert.equal(contexte.BITUME.poste.voisin, voisin);
});

for (let type = 0; type < 4; type++) {
  for (let niveau = 0; niveau < 2; niveau++) {
    test(`type ${type}, niveau ${niveau} : nombres, normales, volume, cotes et budget`, t => {
      const { creer } = charger();
      for (const graine of GRAINES) {
        const options = Object.freeze({ type, niveau, graine });
        const bilan = controler(creer(options), options);
        if (graine === 34) {
          t.diagnostic(`${bilan.triangles} triangles ; cotes x/y/z : ` +
            bilan.cotes.map(v => v.toFixed(3)).join(' / ') + ' m');
        }
      }
    });
  }
}

test('déterminisme exact, indépendant du contexte et de l’ordre des appels', () => {
  const a = charger().creer;
  const b = charger().creer;
  for (let type = 0; type < 4; type++) {
    for (let niveau = 0; niveau < 2; niveau++) {
      const options = { graine: 34, type, niveau };
      const attendu = JSON.stringify(a(options));
      a({ graine: 1234567, type: (type + 1) % 4, niveau: 1 - niveau });
      assert.equal(JSON.stringify(a(options)), attendu, 'Un appel intercalaire ne change rien');
      assert.equal(JSON.stringify(b(options)), attendu, 'Un contexte vierge reproduit les mêmes nombres');
    }
  }
});

test('les quatre types et les graines produisent des géométries distinctes', () => {
  const { creer } = charger();
  for (let niveau = 0; niveau < 2; niveau++) {
    const types = new Set();
    for (let type = 0; type < 4; type++) {
      const zero = empreinteGeometrie(creer({ graine: 0, type, niveau }));
      const un = empreinteGeometrie(creer({ graine: 1, type, niveau }));
      assert.notEqual(zero, un, `Les graines 0 et 1 diffèrent pour type ${type}, niveau ${niveau}`);
      types.add(zero);
    }
    assert.equal(types.size, 4, `Quatre silhouettes distinctes au niveau ${niveau}`);
  }
});

test('les résultats sont indépendants : aucun cache mutable partagé entre créations', () => {
  const { creer } = charger();
  const options = Object.freeze({ graine: 34, type: 2, niveau: 0 });
  const premier = creer(options);
  const attendu = JSON.stringify(premier);
  const deuxieme = creer(options);
  premier[0].tri[0][0][0] += 100;
  premier[0].tri[0][3][1] = -100;
  premier[0].couleur[0] = 0;
  premier[0].nom = 'modifié par le consommateur';
  premier.pop();
  assert.equal(JSON.stringify(deuxieme), attendu, 'Le second résultat reste intact');
  assert.equal(JSON.stringify(creer(options)), attendu, 'Une nouvelle création reste intacte');
});

test('les options omises utilisent des valeurs par défaut déterministes', () => {
  const { creer } = charger();
  const sansOptions = creer();
  assert.equal(JSON.stringify(sansOptions), JSON.stringify(creer({})));
  controler(sansOptions, { graine: 'défaut', type: 'défaut', niveau: 0 });
});

test('les noms permettent la coexistence des graines, types et niveaux dans un registre de formes', () => {
  const { creer } = charger();
  const registre = new Set();
  for (const options of [
    { graine: 0, type: 0, niveau: 1 }, { graine: 1, type: 0, niveau: 1 },
    { graine: 0, type: 1, niveau: 1 }, { graine: 0, type: 0, niveau: 0 },
  ]) {
    for (const piece of creer(options)) {
      assert.ok(!registre.has(piece.nom), `Collision de forme : ${piece.nom}`);
      registre.add(piece.nom);
    }
  }
});
