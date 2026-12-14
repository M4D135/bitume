import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, Script } from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../src/poste/arriere.js', import.meta.url), 'utf8');
const epsilon = 1e-8;

function charger() {
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', {
    get() { throw new Error('Le module arrière ne doit pas utiliser Math.random.'); }
  });
  const temoin = { conserve: true };
  const espace = { Math: Object.freeze(math), BITUME: { poste: { temoin } } };
  for (const nom of ['document', 'window', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'require', 'process', 'Date', 'performance', 'crypto']) {
    Object.defineProperty(espace, nom, {
      get() { throw new Error(`Dépendance interdite dans le module arrière : ${nom}`); }
    });
  }
  const contexte = createContext(espace);
  new Script(source, { filename: 'src/poste/arriere.js' }).runInContext(contexte, { timeout: 2000 });
  assert.equal(espace.BITUME.poste.temoin, temoin, 'le registre existant est conservé');
  assert.equal(typeof espace.BITUME.poste.arriere?.creer, 'function');
  return espace.BITUME.poste.arriere;
}

const module = charger();
const maillages = [module.creer({ niveau: 0 }), module.creer({ niveau: 1 })];
const serialiser = objet => JSON.stringify(objet);
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a.reduce((somme, v, i) => somme + v * b[i], 0);

function objets(racine) {
  const resultat = new Set();
  const pile = [racine];
  while (pile.length) {
    const objet = pile.pop();
    if (!objet || typeof objet !== 'object' || resultat.has(objet)) continue;
    resultat.add(objet);
    pile.push(...Object.values(objet));
  }
  return resultat;
}

const cleSommet = v => v.map(x => Math.round(x * 1e9)).join(',');

function composantes(triangles) {
  const parents = triangles.map((_, i) => i);
  const racine = i => {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  };
  const premierTriangle = new Map();
  triangles.forEach((tri, i) => {
    for (const sommet of tri.slice(0, 3)) {
      const cle = cleSommet(sommet);
      if (premierTriangle.has(cle)) parents[racine(i)] = racine(premierTriangle.get(cle));
      else premierTriangle.set(cle, i);
    }
  });
  const resultat = new Map();
  triangles.forEach((tri, i) => {
    const r = racine(i);
    if (!resultat.has(r)) resultat.set(r, []);
    resultat.get(r).push(tri);
  });
  return [...resultat.values()];
}

// Test géométrique de couverture dans le plan transversal, indépendant de la
// tessellation et du nombre de segments choisi par le générateur.
function contientYZ(tri, y, z) {
  const [a, b, c] = tri;
  const orientation = (p, q, yy, zz) => (q[1] - p[1]) * (zz - p[2]) -
    (q[2] - p[2]) * (yy - p[1]);
  const signes = [orientation(a, b, y, z), orientation(b, c, y, z), orientation(c, a, y, z)];
  return signes.every(s => s >= -1e-12) || signes.every(s => s <= 1e-12);
}

test('arrière : export autonome et niveau détaillé par défaut', () => {
  assert.equal(serialiser(module.creer()), serialiser(maillages[0]));
  assert.equal(serialiser(module.creer({})), serialiser(maillages[0]));
  assert.equal(serialiser(charger().creer({ niveau: 1 })), serialiser(maillages[1]));
});

for (const niveau of [0, 1]) {
  test(`arrière niveau ${niveau} : contrat des pièces, matières et budget`, () => {
    const pieces = maillages[niveau];
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    let triangles = 0;
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-arriere-.+/);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'arriere', piece.nom);
      assert.ok(Number.isFinite(piece.mat), `${piece.nom} : matière finie`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1),
        `${piece.nom} : couleur linéaire entre 0 et 1`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : triangles`);
      triangles += piece.tri.length;
    }
    assert.ok(triangles <= (niveau === 0 ? 12000 : 2000), `${triangles} triangles au niveau ${niveau}`);
  });

  test(`arrière niveau ${niveau} : sommets finis, cotes et normales directes unitaires`, () => {
    for (const piece of maillages[niveau]) {
      for (let indice = 0; indice < piece.tri.length; indice++) {
        const tri = piece.tri[indice];
        const lieu = `${piece.nom} triangle ${indice}`;
        assert.ok(Array.isArray(tri) && tri.length === 6, lieu);
        for (const v of tri) {
          assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite),
            `${lieu} : aucun NaN ni vecteur incomplet`);
        }
        for (const [x, y, z] of tri.slice(0, 3)) {
          assert.ok(x >= -2.15 - epsilon && x <= -1.05 + epsilon, `${lieu} : x=${x}`);
          assert.ok(y >= 0.10 - epsilon && y <= 0.78 + epsilon, `${lieu} : y=${y}`);
          assert.ok(Math.abs(z) <= 0.42 + epsilon, `${lieu} : z=${z}`);
        }
        const croix = produit(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
        const aireDouble = Math.hypot(...croix);
        assert.ok(aireDouble > 1e-14, `${lieu} : triangle dégénéré`);
        const face = croix.map(v => v / aireDouble);
        for (const normale of tri.slice(3)) {
          assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6,
            `${lieu} : normale non unitaire`);
          assert.ok(scalaire(face, normale) > 0, `${lieu} : normale opposée à la face`);
        }
      }
    }
  });

  test(`arrière niveau ${niveau} : quatre matières imposées présentes`, () => {
    const attendues = [
      [1.125, [0.20, 0.19, 0.18]],
      [1.125, [0.30, 0.24, 0.18]],
      [7.125, [0.035, 0.034, 0.033]],
      [16, [0.45, 0.02, 0.015]]
    ];
    for (const [mat, couleur] of attendues) {
      assert.ok(maillages[niveau].some(piece => piece.mat === mat &&
        piece.couleur.every((v, i) => Math.abs(v - couleur[i]) < 1e-12)),
      `matière ${mat}, couleur ${couleur} absente au niveau ${niveau}`);
    }
  });

  test(`arrière niveau ${niveau} : organes essentiels conservés`, () => {
    const pieces = maillages[niveau];
    for (const nom of ['boite', 'boite-nervures', 'echappement-g', 'echappement-d',
      'radiateur-cadre', 'radiateur-ailettes', 'diffuseur-plancher', 'diffuseur-cloisons',
      'feu-boitier', 'feu-lentille', 'durites', 'colliers']) {
      assert.ok(pieces.some(piece => piece.nom === `poste-arriere-${nom}` && piece.tri.length > 0),
        `${nom} manque au niveau ${niveau}`);
    }
    for (const [cote, signe] of [['g', -1], ['d', 1]]) {
      const piece = pieces.find(p => p.nom === `poste-arriere-echappement-${cote}`);
      assert.ok(piece.tri.every(tri => tri.slice(0, 3).every(v => v[2] * signe > 0)),
        `échappement ${cote} placé du bon côté`);
      assert.ok(piece.tri.some(tri => scalaire(tri[3], tri[4]) < 0.99999),
        `échappement ${cote} : normales réellement lissées sur la section`);
    }
  });

  test(`arrière niveau ${niveau} : deux échappements ouverts, lèvres de 3 mm et normales opposées`, () => {
    for (const [cote, signe] of [['g', -1], ['d', 1]]) {
      const piece = maillages[niveau].find(p => p.nom === `poste-arriere-echappement-${cote}`);
      const centre = [-2.085, .461, signe * .338];
      const dansBouche = p => Math.abs(p[0] - centre[0]) < epsilon;
      const rayon = p => Math.hypot(p[1] - centre[1], p[2] - centre[2]);
      const bouche = piece.tri.filter(tri => tri.slice(0, 3).every(dansBouche));
      assert.ok(bouche.length >= 12, `échappement ${cote} : véritable lèvre annulaire plane`);
      const sommets = new Map(bouche.flatMap(tri => tri.slice(0, 3).map(p => [cleSommet(p), p])));
      const exterieur = [], interieur = [];
      for (const p of sommets.values()) {
        const r = rayon(p);
        assert.ok(Math.abs(r - .052) < epsilon || Math.abs(r - .049) < epsilon,
          `échappement ${cote} : rayon mesuré ${r}, attendu 52 ou 49 mm`);
        (Math.abs(r - .052) < epsilon ? exterieur : interieur).push(p);
      }
      assert.ok(exterieur.length >= 6 && exterieur.length === interieur.length);
      for (const dehors of exterieur) {
        const dedans = interieur.find(p => Math.hypot(
          (dehors[1] - centre[1]) / .052 - (p[1] - centre[1]) / .049,
          (dehors[2] - centre[2]) / .052 - (p[2] - centre[2]) / .049) < 1e-7);
        assert.ok(dedans, 'rayons intérieur et extérieur correspondants');
        assert.ok(Math.abs(Math.hypot(...soustraire(dehors, dedans)) - .003) < epsilon,
          'épaisseur réelle de la paroi : 3 mm');
      }
      for (const tri of bouche) {
        for (const normale of tri.slice(3)) {
          assert.ok(Math.abs(normale[0] + 1) < 1e-6 && Math.hypot(normale[1], normale[2]) < 1e-6,
            'la lèvre regarde vers l’arrière (-x)');
        }
        assert.ok(!contientYZ(tri, centre[1], centre[2]), 'le centre du conduit reste ouvert');
        for (let j = 0; j < 12; j++) {
          const angle = j * Math.PI / 6;
          assert.ok(!contientYZ(tri, centre[1] + .040 * Math.cos(angle),
            centre[2] + .040 * Math.sin(angle)), 'aucun bouchon dans le disque central');
        }
      }
      let normalsExternes = 0, normalsInternes = 0;
      for (const tri of piece.tri) {
        if (tri.slice(0, 3).every(dansBouche) || !tri.slice(0, 3).some(dansBouche)) continue;
        for (let i = 0; i < 3; i++) {
          const p = tri[i];
          if (!dansBouche(p)) continue;
          const r = rayon(p), radial = [0, (p[1] - centre[1]) / r, (p[2] - centre[2]) / r];
          if (Math.abs(r - .052) < epsilon) {
            assert.ok(scalaire(radial, tri[i + 3]) > .95, 'normale externe vers l’extérieur du tuyau');
            normalsExternes++;
          } else {
            assert.ok(scalaire(radial, tri[i + 3]) < -.95, 'normale interne vers le vide du conduit');
            normalsInternes++;
          }
        }
      }
      assert.ok(normalsExternes > 0 && normalsInternes > 0, 'les deux parois sont effectivement maillées');
    }
  });

  test(`arrière niveau ${niveau} : six cloisons distinctes et cinq ouvertures de diffuseur`, () => {
    const piece = maillages[niveau].find(p => p.nom === 'poste-arriere-diffuseur-cloisons');
    const groupes = composantes(piece.tri);
    assert.equal(groupes.length, 6, 'six volumes de cloison réellement disjoints');
    const aLaSortie = p => Math.abs(p[0] + 2.125) < epsilon;
    const sections = groupes.map(triangles => {
      const bouche = triangles.filter(tri => tri.slice(0, 3).every(aLaSortie));
      assert.ok(bouche.length >= 2, 'chaque cloison rejoint la sortie arrière');
      const sommets = bouche.flatMap(tri => tri.slice(0, 3));
      const minY = Math.min(...sommets.map(v => v[1])), maxY = Math.max(...sommets.map(v => v[1]));
      const minZ = Math.min(...sommets.map(v => v[2])), maxZ = Math.max(...sommets.map(v => v[2]));
      assert.ok(Math.abs(minY - .113) < epsilon && Math.abs(maxY - .239) < epsilon,
        'cloison sur toute la hauteur de la bouche, de 113 à 239 mm');
      assert.ok(Math.abs(maxZ - minZ - .005) < epsilon, 'cloison pleine de 5 mm');
      assert.ok(bouche.some(tri => contientYZ(tri, .176, (minZ + maxZ) / 2)),
        'section de cloison réellement pleine');
      return { minZ, maxZ };
    }).sort((a, b) => a.minZ - b.minZ);
    assert.ok(Math.abs(sections[0].minZ + .409) < epsilon &&
      Math.abs(sections[5].maxZ - .409) < epsilon, 'largeur arrière de 818 mm');
    const surfacesSortie = maillages[niveau].flatMap(p => p.tri)
      .filter(tri => tri.slice(0, 3).every(aLaSortie));
    for (let i = 0; i < 5; i++) {
      const gauche = sections[i].maxZ, droite = sections[i + 1].minZ;
      assert.ok(droite - gauche > .15, `canal ${i + 1} : largeur libre réelle`);
      for (const fraction of [.2, .5, .8]) for (const y of [.135, .176, .221]) {
        const z = gauche + fraction * (droite - gauche);
        assert.ok(surfacesSortie.every(tri => !contientYZ(tri, y, z)),
          `canal ${i + 1} : sortie ouverte à y=${y}, z=${z}`);
      }
    }
  });
}

test('arrière : appels et contextes indépendants, ordre des niveaux sans effet', () => {
  const api = charger();
  for (const niveau of [1, 0, 1, 0]) {
    assert.equal(serialiser(api.creer({ niveau })), serialiser(maillages[niveau]),
      `construction déterministe du niveau ${niveau}`);
  }
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ niveau });
    const premier = api.creer(options);
    const second = api.creer(options);
    const references = objets(premier);
    for (const objet of objets(second)) {
      assert.ok(!references.has(objet), 'deux appels ne partagent pas de tableau ou de pièce mutable');
    }
    premier[0].couleur[0] = 0.999;
    premier[0].tri[0][0][0] = 999;
    premier[0].tri[0][3][0] = 999;
    premier.pop();
    assert.equal(serialiser(second), serialiser(maillages[niveau]));
    assert.equal(serialiser(api.creer(options)), serialiser(maillages[niveau]),
      'modifier un résultat ne doit pas altérer les constructions suivantes');
    assert.equal(options.niveau, niveau);
  }
});
