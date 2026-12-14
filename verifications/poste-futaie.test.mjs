import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/futaie.js', import.meta.url), 'utf8');
const graines = [0, 1, 42, 0x6d2b79f5, 0xffffffff];
const materiaux = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375,
  18.125, 23, 27, 28, 29.125]);

function charger() {
  const interdit = () => { throw new Error('Dépendance externe ou hasard non déterministe'); };
  const maths = Object.create(Math);
  maths.random = interdit;
  const temoin = {};
  const contexte = vm.createContext({
    Math: maths, BITUME: { poste: { temoin } },
    fetch: interdit, XMLHttpRequest: interdit, WebSocket: interdit,
    Image: interdit, require: interdit
  });
  vm.runInContext(source, contexte, { filename: 'futaie.js', timeout: 5000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin, 'les autres modules sont conservés');
  assert.equal(typeof contexte.BITUME.poste.futaie?.creer, 'function');
  return contexte.BITUME.poste.futaie.creer;
}

const creer = charger();
const serie = (pieces) => JSON.stringify(pieces);
const difference = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function verifier(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length, 'des pièces sont produites');
  const noms = new Set();
  const minimum = [Infinity, Infinity, Infinity];
  const maximum = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let lisses = 0;
  let feuillage = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-futaie-[a-zA-Z0-9_-]+$/);
    assert.ok(!noms.has(piece.nom), `nom unique : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'futaie');
    assert.ok(materiaux.has(piece.mat), `matière reconnue : ${piece.mat}`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    for (const c of piece.couleur) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1,
      'couleur linéaire finie comprise entre 0 et 1');
    assert.ok(Array.isArray(piece.tri) && piece.tri.length, `pièce non vide : ${piece.nom}`);
    if (piece.mat === 27) feuillage += piece.tri.length;
    for (const tri of piece.tri) {
      triangles++;
      assert.ok(Array.isArray(tri) && tri.length === 6, 'trois positions et trois normales');
      for (let k = 0; k < 6; k++) {
        assert.ok(Array.isArray(tri[k]) && tri[k].length === 3, 'vecteur à trois composantes');
        for (const v of tri[k]) assert.ok(Number.isFinite(v), 'aucun NaN ni infini');
        if (k < 3) {
          for (let axe = 0; axe < 3; axe++) {
            minimum[axe] = Math.min(minimum[axe], tri[k][axe]);
            maximum[axe] = Math.max(maximum[axe], tri[k][axe]);
          }
        } else {
          assert.ok(Math.abs(Math.hypot(...tri[k]) - 1) < 1e-6, 'normale unitaire');
        }
      }
      const face = produit(difference(tri[1], tri[0]), difference(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-10, `triangle non dégénéré dans ${piece.nom}`);
      const moyenne = [0, 1, 2].map((axe) => tri[3][axe] + tri[4][axe] + tri[5][axe]);
      assert.ok(scalaire(face, moyenne) > 1e-9 * aireDouble,
        `orientation des faces cohérente avec les normales dans ${piece.nom}`);
      for (const n of tri.slice(3)) assert.ok(scalaire(face, n) >= -1e-7 * aireDouble,
        `normale de sommet tournée vers l'extérieur dans ${piece.nom}`);
      if (Math.hypot(...difference(tri[3], tri[4])) > 1e-5 ||
          Math.hypot(...difference(tri[4], tri[5])) > 1e-5) lisses++;
    }
  }
  assert.ok(triangles <= (niveau === 0 ? 5000 : 1400), `budget du niveau ${niveau} : ${triangles}`);
  assert.ok(feuillage > 0, 'matière feuillage présente');
  assert.ok(lisses > 0, 'normales lissées présentes');
  assert.ok(minimum[0] >= -20 - 1e-8 && maximum[0] <= 20 + 1e-8, 'longueur bornée à 40 m');
  assert.ok(maximum[0] - minimum[0] >= 39.99, 'le module occupe ses 40 m');
  assert.ok(minimum[2] >= -3 - 1e-8 && maximum[2] <= 3 + 1e-8, 'profondeur bornée à 6 m');
  assert.ok(minimum[1] >= -1e-8 && minimum[1] < 0.1, 'sous-bois ancré au sol');
  assert.ok(maximum[1] >= 24 && maximum[1] <= 30 + 1e-8, 'futaie haute de 24 à 30 m');
  return triangles;
}

test('futaie : chargement autonome, options facultatives et conservation des modules voisins', () => {
  assert.equal(serie(creer()), serie(creer({})));
  verifier(creer(), 0);
  assert.doesNotMatch(source, /Math\s*\.\s*random\s*\(/);
  assert.doesNotMatch(source, /\b(?:import\s*(?:\(|\{|\*|['"])|require\s*\(|fetch\s*\()/);
});

for (const niveau of [0, 1]) {
  for (const graine of graines) {
    test(`futaie : géométrie, normales, cotes et budget, niveau ${niveau}, graine ${graine}`, () => {
      verifier(creer(Object.freeze({ graine, niveau })), niveau);
    });
  }
  test(`futaie : déterminisme et variation des graines au niveau ${niveau}`, () => {
    const premier = serie(creer({ graine: 42, niveau }));
    creer({ graine: 1, niveau: 1 - niveau });
    assert.equal(serie(creer({ graine: 42, niveau })), premier,
      'un autre appel ne consomme aucun état partagé');
    assert.equal(serie(charger()({ graine: 42, niveau })), premier,
      'le résultat est identique dans un contexte neuf');
    assert.notEqual(serie(creer({ graine: 43, niveau })), premier,
      'la graine modifie réellement le peuplement');
  });
}

test('futaie : tableaux rendus indépendants et options inchangées', () => {
  const options = Object.freeze({ graine: 42, niveau: 0 });
  const a = creer(options);
  const b = creer(options);
  const attendu = serie(b);
  a[0].tri[0][0][0] += 100;
  a[0].tri[0][3][1] = -100;
  a[0].couleur[0] = 100;
  a[0].tri.pop();
  assert.equal(serie(b), attendu, 'deux générations ne partagent aucune donnée mutable');
  assert.equal(serie(creer(options)), attendu, 'la mutation du résultat ne touche pas le générateur');
  assert.deepEqual(options, { graine: 42, niveau: 0 });
});

test('futaie : le niveau 1 réduit réellement le coût géométrique', () => {
  const nombre = (pieces) => pieces.reduce((n, p) => n + p.tri.length, 0);
  assert.ok(nombre(creer({ graine: 42, niveau: 1 })) < nombre(creer({ graine: 42, niveau: 0 })));
});

function section(pieces, x) {
  const sommets = new Set();
  const arrondir = (v) => Math.round(v * 1e6) / 1e6;
  for (const piece of pieces) {
    for (const tri of piece.tri) {
      assert.ok(!tri.slice(0, 3).every((p) => Math.abs(p[0] - x) < 1e-8),
        'aucun bouchon vertical opaque entre deux modules');
      for (let k = 0; k < 3; k++) {
        if (Math.abs(tri[k][0] - x) < 1e-8) {
          sommets.add(JSON.stringify([piece.mat, ...piece.couleur,
            tri[k][1], tri[k][2], ...tri[k + 3]].map(arrondir)));
        }
      }
    }
  }
  assert.ok(sommets.size > 0, 'la section de raccord existe');
  return [...sommets].sort();
}

for (const niveau of [0, 1]) {
  test(`futaie : raccord des positions, normales et couleurs, niveau ${niveau}`, () => {
    const reference = section(creer({ graine: 0, niveau }), -20);
    for (const graine of graines) {
      const pieces = creer({ graine, niveau });
      assert.deepEqual(section(pieces, -20), reference,
        `bord gauche stable avec la graine ${graine}`);
      assert.deepEqual(section(pieces, 20), reference,
        `bord droit identique après translation de 40 m, graine ${graine}`);
    }
  });
}
