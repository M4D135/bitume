import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/flaque-bord.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const programme = new vm.Script(source, { filename: fichier.pathname });
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375,
  18.125, 23, 27, 28, 29.125]);
const GRAINES = [0, 1, 17, 31, 123456789, 0x7fffffff, 0xffffffff, -19];

function charger() {
  const temoin = { intact: true };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', {
    value() { throw new Error('Une géométrie à graine ne doit pas appeler Math.random'); }
  });
  const contexte = vm.createContext({
    BITUME: { poste: { temoin }, conserver: 42 },
    Math: maths,
    Date: class { constructor() { throw new Error('Horloge interdite'); } },
    window: undefined, document: undefined, Image: undefined,
    fetch: undefined, XMLHttpRequest: undefined, Worker: undefined,
    require: undefined, process: undefined, performance: undefined
  });
  programme.runInContext(contexte, { timeout: 1000 });
  return { contexte, temoin, creer: contexte.BITUME.poste['flaque-bord'].creer };
}

const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const difference = (a, b) => a.map((v, i) => v - b[i]);
const croix = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const serialiser = (valeur) => JSON.stringify(valeur);

function verifier(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'Liste de pièces non vide');
  const noms = new Set();
  const mini = [Infinity, Infinity, Infinity];
  const maxi = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string');
    assert.ok(piece.nom.startsWith('poste-flaque-bord-') && piece.nom.length > 18);
    assert.ok(!noms.has(piece.nom), `Nom unique : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'flaque-bord');
    assert.ok(MATIERES.has(piece.mat), `${piece.nom} : matière autorisée`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    for (const canal of piece.couleur) {
      assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1,
        `${piece.nom} : couleur linéaire finie dans [0,1]`);
    }
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0,
      `${piece.nom} : triangles présents`);
    triangles += piece.tri.length;
    for (let it = 0; it < piece.tri.length; it++) {
      const t = piece.tri[it];
      const repere = `${piece.nom}, triangle ${it}`;
      assert.ok(Array.isArray(t) && t.length === 6, repere);
      for (let k = 0; k < 6; k++) {
        assert.ok(Array.isArray(t[k]) && t[k].length === 3, `${repere}, vecteur ${k}`);
        for (const coordonnee of t[k]) {
          assert.ok(Number.isFinite(coordonnee), `${repere} : aucun NaN/Infini`);
        }
        if (k < 3) {
          for (let axe = 0; axe < 3; axe++) {
            mini[axe] = Math.min(mini[axe], t[k][axe]);
            maxi[axe] = Math.max(maxi[axe], t[k][axe]);
          }
        } else {
          assert.ok(Math.abs(Math.hypot(...t[k]) - 1) < 2e-6,
            `${repere} : normale ${k - 3} unitaire`);
        }
      }
      const face = croix(difference(t[1], t[0]), difference(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${repere} : triangle non dégénéré`);
      for (const normale of t.slice(3)) {
        assert.ok(produit(face, normale) / aireDouble >= -2e-5,
          `${repere} : normale dans le sens de la face`);
      }
    }
  }
  assert.ok(triangles <= (niveau === 0 ? 2600 : 300),
    `Budget niveau ${niveau} : ${triangles} triangles`);
  assert.ok(mini[0] >= -2.5 - 1e-9 && maxi[0] <= 2.5 + 1e-9, 'Longueur bornée à 5 m');
  assert.ok(mini[2] >= -1 - 1e-9 && maxi[2] <= 1 + 1e-9, 'Largeur bornée à 2 m');
  assert.ok(Math.abs(maxi[0] - mini[0] - 5) < 1e-9, 'Emprise longitudinale de 5 m');
  assert.ok(Math.abs(maxi[2] - mini[2] - 2) < 1e-9, 'Emprise transversale de 2 m');
  assert.ok(Math.abs(mini[1]) < 1e-9, 'Module ancré au sol y=0');
  assert.ok(mini[1] >= -1e-9 && maxi[1] <= 0.15, 'Relief bas, sans passage sous le sol');
  return { triangles, mini, maxi };
}

// Analyse de la géométrie livrée : aucune connaissance du générateur de contours.
function composantes(triangles) {
  const parents = triangles.map((_, i) => i);
  const racine = i => parents[i] === i ? i : (parents[i] = racine(parents[i]));
  const sommets = new Map();
  for (let i = 0; i < triangles.length; i++) {
    for (const p of triangles[i].slice(0, 3)) {
      const cle = p.join(',');
      if (sommets.has(cle)) parents[racine(i)] = racine(sommets.get(cle));
      else sommets.set(cle, i);
    }
  }
  const groupes = new Map();
  for (let i = 0; i < triangles.length; i++) {
    const r = racine(i);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(triangles[i]);
  }
  return [...groupes.values()];
}

function nappes(triangles) {
  return composantes(triangles).map(groupe => {
    let aire = 0;
    const centre = [0, 0];
    for (const t of groupe) {
      const a = Math.abs(croix(difference(t[1], t[0]), difference(t[2], t[0]))[1]) / 2;
      aire += a;
      centre[0] += a * (t[0][0] + t[1][0] + t[2][0]) / 3;
      centre[1] += a * (t[0][2] + t[1][2] + t[2][2]) / 3;
    }
    return { aire, centre: centre.map(v => v / aire) };
  });
}

function recouvrement(a, b) {
  // Axes séparateurs des deux triangles en x/z ; un bord commun ne compte pas.
  for (const t of [a, b]) {
    for (let i = 0; i < 3; i++) {
      const p = t[i], q = t[(i + 1) % 3];
      const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz);
      const projection = r => (-dz * r[0] + dx * r[2]) / l;
      const pa = a.slice(0, 3).map(projection), pb = b.slice(0, 3).map(projection);
      const largeur = Math.min(Math.max(...pa), Math.max(...pb)) -
        Math.max(Math.min(...pa), Math.min(...pb));
      if (largeur <= 1e-10) return false;
    }
  }
  return true;
}

test('chargement autonome et conservation du namespace BITUME', () => {
  const { contexte, temoin, creer } = charger();
  assert.equal(typeof creer, 'function');
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(contexte.BITUME.conserver, 42);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['flaque-bord', 'temoin']);
  assert.ok(creer().length > 0, 'Création sans DOM, réseau, horloge ou hasard global');
});

for (const niveau of [0, 1]) {
  test(`niveau ${niveau} : géométrie, normales, cotes et budget sur ${GRAINES.length} graines`, () => {
    const { creer } = charger();
    for (const graine of GRAINES) verifier(creer({ graine, niveau }), niveau);
  });

  test(`niveau ${niveau} : eau plane séparée, couleur imposée et faces vers le haut`, () => {
    const { creer } = charger();
    for (const graine of [0, 31, 0xffffffff]) {
      const pieces = creer({ graine, niveau });
      const eaux = pieces.filter((piece) => piece.nom.endsWith('-eau'));
      assert.equal(eaux.length, 1, 'Une seule pièce rassemble les nappes d’eau');
      const eau = eaux[0];
      assert.equal(eau.mat, 1.25);
      assert.equal(serialiser(eau.couleur), '[0.02,0.02,0.02]');
      const hauteur = eau.tri[0][0][1];
      assert.ok(hauteur >= 0 && hauteur <= 0.03, 'Nappe proche du sol');
      for (const t of eau.tri) {
        for (const sommet of t.slice(0, 3)) assert.equal(sommet[1], hauteur);
        for (const normale of t.slice(3)) {
          assert.ok(Math.abs(normale[0]) < 1e-12 && Math.abs(normale[1] - 1) < 1e-12 &&
            Math.abs(normale[2]) < 1e-12, 'Eau : normale verticale constante');
        }
        assert.ok(croix(difference(t[1], t[0]), difference(t[2], t[0]))[1] > 0,
          'Eau : winding visible depuis le dessus');
      }
      for (const famille of [/boue/, /feuill/, /gravier/]) {
        assert.ok(pieces.some((piece) => famille.test(piece.nom)),
          `Famille de détails conservée : ${famille}`);
      }
    }
  });

  test(`niveau ${niveau} : déterminisme, variation et absence d’état entre appels`, () => {
    const { creer } = charger();
    const options = Object.freeze({ graine: 31, niveau });
    const reference = serialiser(creer(options));
    creer({ graine: 90817, niveau: 1 - niveau });
    assert.equal(serialiser(creer(options)), reference, 'Aucune dérive du générateur après un autre appel');
    assert.equal(serialiser(charger().creer(options)), reference, 'Identique dans une nouvelle VM');
    assert.notEqual(serialiser(creer({ graine: 17, niveau })), reference, 'La graine agit sur la géométrie');
    assert.notEqual(serialiser(creer({ graine: 0, niveau })), reference, 'La graine zéro reste utilisable');
    const modifiable = creer(options);
    modifiable[0].tri[0][0][0] += 10;
    modifiable[0].couleur[0] = 0.99;
    modifiable.pop();
    assert.equal(serialiser(creer(options)), reference, 'Aucune géométrie mutable partagée entre créations');
    assert.deepEqual(options, { graine: 31, niveau });
  });

  test(`niveau ${niveau} : trois bassins indépendants sans triangles d’eau superposés`, () => {
    const { creer } = charger();
    for (const graine of [0, 31, 0xffffffff]) {
      const eau = creer({ graine, niveau }).find(piece => piece.nom.endsWith('-eau')).tri;
      assert.equal(nappes(eau).length, 3, 'Trois nappes distinctes, sans contact entre leurs rives');
      for (let i = 0; i < eau.length; i++) {
        for (let j = i + 1; j < eau.length; j++) {
          assert.ok(!recouvrement(eau[i], eau[j]),
            `Graine ${graine} : les triangles d’eau ${i} et ${j} ne se recouvrent pas`);
        }
      }
    }
  });
}

test('passage de LOD : les bassins gardent leur position et leur surface principale', () => {
  const { creer } = charger();
  for (const graine of GRAINES) {
    const lire = niveau => nappes(creer({ graine, niveau }).find(p => p.nom.endsWith('-eau')).tri);
    const proches = lire(0), lointaines = lire(1);
    assert.equal(proches.length, lointaines.length, 'Aucun bassin supprimé au loin');
    const prises = new Set();
    for (const proche of proches) {
      let index = -1, ecart = Infinity;
      for (let i = 0; i < lointaines.length; i++) {
        if (prises.has(i)) continue;
        const distance = Math.hypot(...difference(proche.centre, lointaines[i].centre));
        if (distance < ecart) { ecart = distance; index = i; }
      }
      assert.ok(index >= 0 && ecart <= 0.05, 'Centre surfacique conservé à 5 cm près');
      prises.add(index);
      assert.ok(Math.abs(lointaines[index].aire / proche.aire - 1) <= 0.08,
        'La simplification conserve la surface d’eau à 8 % près');
    }
  }
});

test('orientation extérieure des terres, feuilles et graviers', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    for (const graine of [0, 31, 0xffffffff]) {
      const pieces = creer({ graine, niveau });
      for (const piece of pieces.filter(p => /boue/.test(p.nom))) {
        for (const t of piece.tri) {
          assert.ok(croix(difference(t[1], t[0]), difference(t[2], t[0]))[1] > 0,
            `${piece.nom} : surface du sol orientée vers le haut`);
        }
      }
      for (const piece of pieces.filter(p => /gravier|feuilles-\d+$/.test(p.nom))) {
        for (const coque of composantes(piece.tri)) {
          const aretes = new Map(), origine = coque[0][0];
          let volume = 0;
          for (const t of coque) {
            for (let k = 0; k < 3; k++) {
              const a = t[k].join(','), b = t[(k + 1) % 3].join(',');
              const cle = a < b ? `${a}|${b}` : `${b}|${a}`;
              const e = aretes.get(cle) || { nombre: 0, sens: 0 };
              e.nombre++;
              e.sens += a < b ? 1 : -1;
              aretes.set(cle, e);
            }
            volume += produit(difference(t[0], origine),
              croix(difference(t[1], origine), difference(t[2], origine))) / 6;
          }
          for (const e of aretes.values()) {
            assert.equal(e.nombre, 2, `${piece.nom} : coque fermée sans trou`);
            assert.equal(e.sens, 0, `${piece.nom} : faces adjacentes orientées de façon cohérente`);
          }
          assert.ok(volume > 1e-12, `${piece.nom} : volume signé positif, faces vers l’extérieur`);
        }
      }
    }
  }
});

test('valeurs par défaut stables et niveau lointain réellement allégé', () => {
  const { creer } = charger();
  const defaut = serialiser(creer({ graine: 31, niveau: 0 }));
  assert.equal(serialiser(creer()), defaut);
  assert.equal(serialiser(creer(null)), defaut);
  assert.equal(serialiser(creer({})), defaut);
  const proche = verifier(creer({ graine: 31, niveau: 0 }), 0);
  const loin = verifier(creer({ graine: 31, niveau: 1 }), 1);
  assert.ok(loin.triangles < proche.triangles, 'Réduction effective du nombre de triangles');
  assert.equal(serialiser(creer({ graine: 31, niveau: 2 })),
    serialiser(creer({ graine: 31, niveau: 1 })), 'Niveau supérieur ramené au dernier LOD disponible');
});
