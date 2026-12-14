import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Ce contrôle reste autonome : ni moteur, ni navigateur, ni paquets installés.
const fichier = new URL('../src/poste/facade-provencale.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const graines = [0, 1, 35, 0xffffffff];
const budgets = [8000, 700];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375,
  18.125, 23, 27, 28, 29.125]);

function charger() {
  const garde = { nom: 'poste-preexistant' };
  const contexte = vm.createContext({ BITUME: { poste: { garde } } });
  vm.runInContext(`
    Math.random = function () { throw new Error('Hasard non déterministe interdit'); };
    Object.freeze(Math);
  `, contexte);
  new vm.Script(source, { filename: fichier.pathname }).runInContext(contexte, { timeout: 5000 });
  assert.equal(contexte.BITUME.poste.garde, garde, 'les autres modules sont conservés');
  assert.equal(typeof contexte.BITUME.poste['facade-provencale']?.creer, 'function');
  return {
    contexte,
    creer(options) {
      contexte.optionsDeTest = options;
      return vm.runInContext("BITUME.poste['facade-provencale'].creer(optionsDeTest)",
        contexte, { timeout: 5000 });
    }
  };
}

const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');

function analyser(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'liste de pièces non vide');
  const noms = new Set();
  const mini = [Infinity, Infinity, Infinity];
  const maxi = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let trianglesLisses = 0;
  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string');
    assert.ok(piece.nom.startsWith('poste-facade-provencale-'), piece.nom);
    assert.ok(piece.nom.length > 'poste-facade-provencale-'.length, 'suffixe de pièce');
    assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'facade-provencale', piece.nom);
    assert.ok(matieres.has(piece.mat), `${piece.nom} : matière autorisée`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3,
      `${piece.nom} : une couleur RGB par pièce`);
    for (const composante of piece.couleur) {
      assert.ok(Number.isFinite(composante) && composante >= 0 && composante <= 1,
        `${piece.nom} : couleur linéaire finie dans [0, 1]`);
    }
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : triangles`);
    for (let i = 0; i < piece.tri.length; i++) {
      const tri = piece.tri[i];
      const contexte = `${piece.nom}, triangle ${i}`;
      assert.ok(Array.isArray(tri) && tri.length === 6, `${contexte} : format A,B,C,nA,nB,nC`);
      for (const v of tri) {
        assert.ok(Array.isArray(v) && v.length === 3, `${contexte} : vecteur 3D`);
        assert.ok(v.every(Number.isFinite), `${contexte} : coordonnées sans NaN ni infini`);
      }
      const face = croiser(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      const longueur = Math.hypot(...face);
      assert.ok(longueur > 1e-10, `${contexte} : triangle non dégénéré`);
      for (let j = 0; j < 3; j++) {
        const normale = tri[j + 3];
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 2e-6,
          `${contexte}, sommet ${j} : normale unitaire`);
        assert.ok(produit(face, normale) / longueur > 1e-6,
          `${contexte}, sommet ${j} : normale du même côté que la face`);
        for (let axe = 0; axe < 3; axe++) {
          mini[axe] = Math.min(mini[axe], tri[j][axe]);
          maxi[axe] = Math.max(maxi[axe], tri[j][axe]);
        }
      }
      if (Math.hypot(...soustraire(tri[3], tri[4])) > 1e-5 ||
          Math.hypot(...soustraire(tri[3], tri[5])) > 1e-5) trianglesLisses++;
      triangles++;
    }
  }
  // Une cohérence normale/winding seule ne détecterait pas un solide retourné.
  // Sur les faces planes de l'enveloppe, le côté extérieur est connu sans
  // dépendre de l'organisation interne du générateur ou des noms des pièces.
  let facesExterieures = 0;
  for (const piece of pieces) {
    for (const tri of piece.tri) {
      for (let axe = 0; axe < 3; axe++) {
        for (const [limite, sens] of [[mini[axe], -1], [maxi[axe], 1]]) {
          if (tri.slice(0, 3).every(p => Math.abs(p[axe] - limite) < 1e-9)) {
            const face = croiser(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
            assert.ok(sens * face[axe] > 0,
              `${piece.nom} : face extérieure orientée vers ${sens > 0 ? '+' : '-'}${'xyz'[axe]}`);
            facesExterieures++;
          }
        }
      }
    }
  }
  assert.ok(facesExterieures > 0, 'au moins une face extérieure plane contrôlée');
  assert.ok(triangles <= budgets[niveau],
    `niveau ${niveau} : ${triangles} triangles, plafond ${budgets[niveau]}`);
  assert.ok(Math.abs(maxi[2] - mini[2] - 7) <= 0.02, 'largeur de façade : 7 m sur z');
  assert.ok(Math.abs(maxi[1] - mini[1] - 11) <= 0.02, 'hauteur de façade : 11 m sur y');
  assert.ok(Math.abs(mini[1]) <= 1e-8, 'assise au sol y = 0');
  assert.ok(mini[0] >= -0.65 - 1e-8 && maxi[0] <= 1.35 + 1e-8,
    'épaisseur du mur et saillies contenues en x');
  return { triangles, trianglesLisses, mini, maxi };
}

test('chargement isolé, sans DOM, réseau ni générateur aléatoire global', () => {
  const { contexte, creer } = charger();
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require']) {
    assert.equal(vm.runInContext(`typeof ${nom}`, contexte), 'undefined');
  }
  assert.equal(empreinte(creer()), empreinte(creer({})), 'options omises reproductibles');
});

for (const niveau of [0, 1]) {
  for (const graine of graines) {
    test(`niveau ${niveau}, graine ${graine} : géométrie, normales, budget et cotes`, () => {
      analyser(charger().creer({ graine, niveau }), niveau);
    });
  }
}

test('déterminisme par graine, entre appels et entre contextes JavaScript', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    const variations = new Set();
    for (const graine of graines) {
      const options = Object.freeze({ graine, niveau });
      const premier = creer(options);
      const avant = empreinte(premier);
      creer({ graine: (graine + 1337) >>> 0, niveau: 1 - niveau });
      assert.equal(empreinte(premier), avant, 'un nouvel appel ne modifie pas les pièces précédentes');
      assert.equal(empreinte(creer(options)), avant, `graine ${graine}, niveau ${niveau}`);
      assert.equal(empreinte(charger().creer(options)), avant, 'aucun état caché entre chargements');
      variations.add(avant);
    }
    assert.equal(variations.size, graines.length, `niveau ${niveau} : la graine produit des variantes`);
  }
});

test('simplification réelle et conservation des dimensions entre les deux niveaux', () => {
  const { creer } = charger();
  for (const graine of graines) {
    const proche = analyser(creer({ graine, niveau: 0 }), 0);
    const loin = analyser(creer({ graine, niveau: 1 }), 1);
    assert.ok(loin.triangles < proche.triangles, 'le niveau 1 réduit le nombre de triangles');
    for (const axe of [1, 2]) {
      assert.ok(Math.abs(proche.mini[axe] - loin.mini[axe]) <= 0.02, 'assise et largeur conservées');
      assert.ok(Math.abs(proche.maxi[axe] - loin.maxi[axe]) <= 0.02, 'hauteur et largeur conservées');
    }
    assert.ok(proche.trianglesLisses > 0, 'normales interpolées sur les surfaces courbes');
  }
});
