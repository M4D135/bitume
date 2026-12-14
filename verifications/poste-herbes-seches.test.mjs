import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const fichier = new URL('../src/poste/herbes-seches.js', import.meta.url);
const code = readFileSync(fichier, 'utf8');
const graines = [0, 1, 20261214, 0xffffffff];
const epsilon = 1e-9;

function charger(bitume) {
  const math = Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math));
  math.random = () => { throw new Error('Math.random interdit'); };
  const contexte = { Math: Object.freeze(math) };
  if (bitume) contexte.BITUME = bitume;
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest',
    'WebSocket', 'require', 'process', 'performance', 'Date']) {
    Object.defineProperty(contexte, nom, {
      get() { throw new Error('Dépendance interdite : ' + nom); }
    });
  }
  vm.runInNewContext(code, contexte, { filename: fichier.pathname, timeout: 1000,
    contextCodeGeneration: { strings: false, wasm: false } });
  return contexte.BITUME;
}

const moduleHerbes = charger().poste['herbes-seches'];
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const distance = (a, b) => Math.hypot(...soustraire(a, b));
const nombreTriangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);

function verifier(pieces, niveau, graine) {
  const contexte = 'niveau ' + niveau + ', graine ' + graine;
  assert.ok(Array.isArray(pieces) && pieces.length, contexte + ' : aucune pièce');
  const noms = new Set(), couleurs = new Set();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const sommets = [], indices = new Map(), parents = [], triangles = [], aretes = new Map();
  const voisins = [];

  function indice(p) {
    const cle = p.join(',');
    if (!indices.has(cle)) {
      const i = sommets.length;
      indices.set(cle, i); sommets.push(p); parents.push(i); voisins.push(new Set());
    }
    return indices.get(cle);
  }
  function racine(i) {
    while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; }
    return i;
  }
  function relier(a, b) {
    parents[racine(b)] = racine(a);
    voisins[a].add(b); voisins[b].add(a);
    const cle = a < b ? a + ':' + b : b + ':' + a;
    const arete = aretes.get(cle) || { a, b, compte: 0, sens: 0 };
    arete.compte++; arete.sens += a < b ? 1 : -1;
    aretes.set(cle, arete);
  }

  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-herbes-seches-[a-z0-9-]+$/, contexte);
    assert.ok(!noms.has(piece.nom), 'nom de pièce dupliqué : ' + piece.nom);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'herbes-seches');
    assert.equal(piece.mat, 27, 'la matière doit être le feuillage');
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1),
      'couleur linéaire hors domaine');
    couleurs.add(piece.couleur.join(','));
    assert.ok(Array.isArray(piece.tri) && piece.tri.length, 'pièce vide');
    for (const tri of piece.tri) {
      assert.ok(Array.isArray(tri) && tri.length === 6, 'format du triangle');
      for (const v of tri) {
        assert.ok(Array.isArray(v) && v.length === 3, 'format du vecteur');
        assert.ok(v.every(Number.isFinite), contexte + ' : NaN ou infini');
      }
      const normaleFace = croix(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      const aireDouble = Math.hypot(...normaleFace);
      assert.ok(aireDouble > 1e-12, contexte + ' : triangle dégénéré');
      for (let k = 0; k < 3; k++) {
        for (let axe = 0; axe < 3; axe++) {
          min[axe] = Math.min(min[axe], tri[k][axe]);
          max[axe] = Math.max(max[axe], tri[k][axe]);
        }
        assert.ok(Math.abs(Math.hypot(...tri[k + 3]) - 1) < 1e-8,
          contexte + ' : normale non unitaire');
        assert.ok(produit(normaleFace, tri[k + 3]) / aireDouble > -1e-8,
          contexte + ' : normale tournée dans la face');
      }
      const ids = tri.slice(0, 3).map(indice);
      triangles.push(ids);
      for (let k = 0; k < 3; k++) relier(ids[k], ids[(k + 1) % 3]);
    }
  }
  assert.ok(couleurs.size >= 3, 'palette paille, vert éteint et brun absente');
  assert.ok(triangles.length <= (niveau === 0 ? 4200 : 600), contexte + ' : budget');
  assert.ok(min[0] >= -2 - epsilon && max[0] <= 2 + epsilon, contexte + ' : longueur hors 4 m');
  assert.ok(min[2] >= -.45 - epsilon && max[2] <= .45 + epsilon, contexte + ' : largeur hors 0,9 m');
  assert.ok(min[1] >= -epsilon && max[1] <= .6 + epsilon, contexte + ' : sol/hauteur');
  assert.ok(max[0] - min[0] >= 3.75, contexte + ' : bande trop courte');
  assert.ok(max[2] - min[2] >= .75, contexte + ' : bande trop étroite');
  assert.ok(max[1] >= .12, contexte + ' : tous les brins sont aplatis au sol');

  // Reconstruction par positions : ni connaissance de la courbe ni indices privés du générateur.
  const brins = new Map();
  for (let i = 0; i < sommets.length; i++) {
    const r = racine(i);
    if (!brins.has(r)) brins.set(r, { sommets: [], faces: 0, aretes: 0, volume: 0 });
    brins.get(r).sommets.push(i);
  }
  for (const arete of aretes.values()) {
    assert.equal(arete.compte, 2, contexte + ' : bord ouvert ou non-manifold');
    assert.equal(arete.sens, 0, contexte + ' : faces voisines de même orientation');
    brins.get(racine(arete.a)).aretes++;
  }
  const facesVues = new Set();
  for (const ids of triangles) {
    const cle = [...ids].sort((a, b) => a - b).join(':');
    assert.ok(!facesVues.has(cle), contexte + ' : face dupliquée');
    facesVues.add(cle);
    const r = racine(ids[0]), brin = brins.get(r), origine = sommets[r];
    const [a, b, c] = ids.map(i => soustraire(sommets[i], origine));
    brin.faces++;
    brin.volume += produit(a, croix(b, c)) / 6;
  }
  for (const brin of brins.values()) {
    assert.equal(brin.sommets.length - brin.aretes + brin.faces, 2,
      contexte + ' : brin non fermé');
    assert.ok(brin.volume > 1e-15, contexte + ' : faces vers l’intérieur ou volume nul');
    const pied = brin.sommets.reduce((a, b) => sommets[a][1] <= sommets[b][1] ? a : b);
    assert.ok(sommets[pied][1] <= .01, contexte + ' : brin flottant');

    // Distance sur le maillage depuis le pied ; tolérance pour cordes et largeur du brin.
    const distances = new Map(brin.sommets.map(i => [i, Infinity]));
    const restants = new Set(brin.sommets);
    distances.set(pied, 0);
    while (restants.size) {
      let courant;
      for (const i of restants) if (courant === undefined || distances.get(i) < distances.get(courant)) courant = i;
      restants.delete(courant);
      for (const voisin of voisins[courant]) {
        distances.set(voisin, Math.min(distances.get(voisin),
          distances.get(courant) + distance(sommets[courant], sommets[voisin])));
      }
    }
    const longueur = Math.max(...distances.values());
    assert.ok(longueur >= .18 && longueur <= .63,
      contexte + ' : longueur du brin incompatible avec 20–60 cm : ' + longueur);
  }
  return { triangles: triangles.length, min, max, brins: brins.size };
}

test('herbes sèches : module autonome et registre existant préservé', () => {
  const temoin = Object.freeze({ intact: true });
  const bitume = { autreModule: temoin, poste: { autrePiece: temoin } };
  assert.equal(charger(bitume), bitume);
  assert.equal(bitume.autreModule, temoin);
  assert.equal(bitume.poste.autrePiece, temoin);
  assert.deepEqual(Object.keys(bitume.poste).sort(), ['autrePiece', 'herbes-seches']);
  assert.equal(typeof moduleHerbes.creer, 'function');
  assert.ok(nombreTriangles(moduleHerbes.creer()) > 0);
});

for (const niveau of [0, 1]) {
  test('herbes sèches niveau ' + niveau + ' : format, normales, volumes, cotes et budget', () => {
    for (const graine of graines) verifier(moduleHerbes.creer({ graine, niveau }), niveau, graine);
  });
}

test('herbes sèches : déterminisme, graine zéro et changement de graine', () => {
  for (const niveau of [0, 1]) {
    const signatures = new Set();
    for (const graine of graines) {
      const attendu = JSON.stringify(moduleHerbes.creer({ graine, niveau }));
      moduleHerbes.creer({ graine: 98765, niveau: 1 - niveau });
      assert.equal(JSON.stringify(moduleHerbes.creer({ graine, niveau })), attendu,
        'l’historique des appels a changé la géométrie');
      assert.equal(JSON.stringify(charger().poste['herbes-seches'].creer({ graine, niveau })), attendu,
        'résultat différent dans un nouveau contexte');
      signatures.add(attendu);
    }
    assert.equal(signatures.size, graines.length, 'les graines ne changent pas la bande');
  }
  assert.equal(JSON.stringify(moduleHerbes.creer()), JSON.stringify(moduleHerbes.creer({})));
});

test('herbes sèches : niveau 1 allégé, stable et couvrant la même emprise', () => {
  for (const graine of graines) {
    const fin = moduleHerbes.creer({ graine, niveau: 0 });
    const loin = moduleHerbes.creer({ graine, niveau: 1 });
    assert.ok(nombreTriangles(loin) < nombreTriangles(fin), 'niveau 1 non simplifié');
    for (const axe of [0, 2]) {
      const borne = pieces => {
        let min = Infinity, max = -Infinity;
        for (const p of pieces) for (const tri of p.tri) for (const v of tri.slice(0, 3)) {
          min = Math.min(min, v[axe]); max = Math.max(max, v[axe]);
        }
        return [min, max];
      };
      const a = borne(fin), b = borne(loin);
      assert.ok(Math.abs(a[0] - b[0]) < .16 && Math.abs(a[1] - b[1]) < .16,
        'une extrémité de la bande disparaît au niveau 1');
    }
  }
});

test('herbes sèches : options et résultats de deux appels indépendants', () => {
  const options = Object.freeze({ graine: 0, niveau: 0 });
  const premier = moduleHerbes.creer(options);
  const second = moduleHerbes.creer(options);
  const attendu = JSON.stringify(second);
  assert.notEqual(premier, second);
  premier[0].couleur[0] = .987654321;
  premier[0].tri[0][0][0] = 12345;
  premier[0].tri[0][3][0] = -999;
  premier[0].tri.pop();
  assert.equal(JSON.stringify(second), attendu, 'deux résultats partagent des données modifiables');
  assert.equal(JSON.stringify(moduleHerbes.creer(options)), attendu, 'un résultat a corrompu le générateur');
  assert.deepEqual(options, { graine: 0, niveau: 0 });
});
