import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/souches.js', import.meta.url), 'utf8');
const EPS = 1e-8;
const BUDGETS = [2600, 320];
const GRAINES = [0, 1, 73, 20261214, 0xffffffff, -9];
// Enveloppes en mètres : elles tolèrent les irrégularités des graines, sans
// figer les sommets ni transformer une vue de référence en modèle de test.
const ENVELOPPES = [
  { x: [0.55, 1.65], y: [0.45, 1.1], z: [0.55, 1.65] },
  { x: [2.1, 3.25], y: [0.20, 1.05], z: [0.25, 1.05] },
  { x: [1.5, 2.8], y: [0.10, 0.95], z: [0.25, 1.55] },
  { x: [0.55, 1.75], y: [0.45, 1.1], z: [0.55, 1.75] },
];

function charger() {
  const math = Object.create(Math);
  math.random = () => { throw new Error('Un générateur local à graine est obligatoire'); };
  const voisin = { conserve: true };
  const registre = { voisin };
  const contexte = vm.createContext({
    BITUME: { poste: registre, temoin: 13 },
    Math: Object.freeze(math),
    Date: undefined,
    document: undefined,
    window: undefined,
    fetch: undefined,
    XMLHttpRequest: undefined,
    WebSocket: undefined,
    require: undefined,
  });
  vm.runInContext(source, contexte, { filename: 'src/poste/souches.js', timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, 13);
  assert.equal(contexte.BITUME.poste, registre, 'Le registre existant doit être conservé');
  assert.equal(contexte.BITUME.poste.voisin, voisin, 'Les autres modules restent enregistrés');
  assert.equal(typeof contexte.BITUME.poste.souches.creer, 'function');
  return contexte.BITUME.poste.souches.creer;
}

const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croiser = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function inspecter(pieces, type, niveau, graine) {
  const cas = `type ${type}, niveau ${niveau}, graine ${graine}`;
  assert.ok(Array.isArray(pieces) && pieces.length > 0, `${cas} : pièces absentes`);
  const noms = new Set();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let volume = 0;
  let normalesLissees = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-souches-[a-z0-9-]+$/, `${cas} : nom de pièce`);
    assert.ok(!noms.has(piece.nom), `${cas} : nom dupliqué ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'souches', `${cas} : groupe`);
    assert.ok([7, 18.125, 27].includes(piece.mat), `${cas} : matière inattendue`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, `${cas} : couleur unique`);
    for (const c of piece.couleur) {
      assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, `${cas} : couleur linéaire invalide`);
    }
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${cas} : pièce vide`);
    triangles += piece.tri.length;
    for (const triangle of piece.tri) {
      assert.ok(Array.isArray(triangle) && triangle.length === 6, `${cas} : format [A,B,C,nA,nB,nC]`);
      for (let k = 0; k < 6; k++) {
        const v = triangle[k];
        assert.ok(Array.isArray(v) && v.length === 3, `${cas} : vecteur à trois coordonnées`);
        assert.ok(v.every(Number.isFinite), `${cas} : NaN ou infini`);
        if (k < 3) {
          for (let axe = 0; axe < 3; axe++) {
            min[axe] = Math.min(min[axe], v[axe]);
            max[axe] = Math.max(max[axe], v[axe]);
          }
        } else {
          assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-6, `${cas} : normale non unitaire`);
        }
      }
      const [a, b, c, na, nb, nc] = triangle;
      const normaleFace = croiser(soustraire(b, a), soustraire(c, a));
      const aireDouble = Math.hypot(...normaleFace);
      assert.ok(aireDouble > 1e-12, `${cas} : triangle dégénéré`);
      const moyenne = [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]];
      assert.ok(produit(normaleFace, moyenne) > aireDouble * 1e-7, `${cas} : orientation et normales discordantes`);
      for (const n of [na, nb, nc]) {
        const alignement = produit(normaleFace, n);
        assert.ok(alignement > 0, `${cas} : normale de sommet opposée à la face`);
        if (alignement / aireDouble < 0.99999) normalesLissees++;
      }
      volume += produit(a, croiser(b, c)) / 6;
    }
  }
  assert.ok(triangles <= BUDGETS[niveau], `${cas} : ${triangles} triangles dépassent ${BUDGETS[niveau]}`);
  assert.ok(volume > 1e-7, `${cas} : volume signé négatif ou nul, faces globalement inversées`);
  assert.ok(normalesLissees > triangles / 4, `${cas} : lissage des flancs absent`);
  assert.ok(Math.abs(min[1]) < EPS, `${cas} : contact au sol y=0 (${min[1]})`);
  const tailles = max.map((v, i) => v - min[i]);
  for (const [axe, index] of [['x', 0], ['y', 1], ['z', 2]]) {
    const [bas, haut] = ENVELOPPES[type][axe];
    assert.ok(tailles[index] >= bas && tailles[index] <= haut,
      `${cas} : cote ${axe}=${tailles[index]} m hors [${bas}, ${haut}]`);
  }
  for (const axe of [0, 2]) {
    assert.ok(Math.abs(min[axe] + max[axe]) < 0.12, `${cas} : objet décentré en ${axe === 0 ? 'x' : 'z'}`);
  }
  assert.ok(pieces.some(p => p.mat !== 27), `${cas} : bois absent`);
  if (type !== 2) assert.ok(pieces.some(p => p.mat === 27), `${cas} : mousse absente`);
  return { triangles, min, max, tailles, volume };
}

test('chargement autonome et conservation des autres modules du poste', () => {
  const creer = charger();
  inspecter(creer(), 0, 0, 'défaut');
});

for (let type = 0; type < 4; type++) {
  test(`type ${type} : géométrie finie, lissée, orientée, à l'échelle et dans les budgets`, () => {
    const creer = charger();
    for (const graine of GRAINES) {
      const mesures = [];
      for (let niveau = 0; niveau <= 1; niveau++) {
        const options = Object.freeze({ graine, type, niveau });
        mesures.push(inspecter(creer(options), type, niveau, graine));
      }
      assert.ok(mesures[1].triangles < mesures[0].triangles, 'Le niveau 1 doit réellement alléger le modèle');
      for (let axe = 0; axe < 3; axe++) {
        const ecart = Math.abs(mesures[0].tailles[axe] - mesures[1].tailles[axe]);
        assert.ok(ecart < Math.max(0.13, mesures[0].tailles[axe] * 0.22),
          `type ${type}, graine ${graine} : le changement de niveau modifie trop la silhouette`);
      }
    }
  });
}

test('déterminisme, diversité des graines et absence de dépendance à l’ordre des appels', () => {
  const creer = charger();
  const autreContexte = charger();
  const geometrie = pieces => JSON.stringify(pieces.map(p => p.tri));
  const types = new Set();
  for (let type = 0; type < 4; type++) {
    for (let niveau = 0; niveau <= 1; niveau++) {
      const options = { graine: 73, type, niveau };
      const pieces = creer(options);
      const attendu = JSON.stringify(pieces);
      const maillage = geometrie(pieces);
      creer({ graine: 998, type: (type + 1) % 4, niveau: 1 - niveau });
      assert.equal(JSON.stringify(creer(options)), attendu, 'Un appel intermédiaire ne doit pas consommer la graine');
      assert.equal(JSON.stringify(autreContexte(options)), attendu, 'Deux chargements produisent le même maillage');
      assert.notEqual(geometrie(creer({ ...options, graine: 74 })), maillage, 'La graine doit modifier la géométrie');
      if (niveau === 0) types.add(maillage);
    }
  }
  assert.equal(types.size, 4, 'Les quatre types ne sont pas des doublons');
});

test('chaque appel renvoie des données indépendantes', () => {
  const creer = charger();
  const options = { graine: 13, type: 1, niveau: 0 };
  const premier = creer(options);
  const second = creer(options);
  const attendu = JSON.stringify(second);
  premier[0].couleur[0] = 0.987654;
  premier[0].tri[0][0][0] += 100;
  premier[0].tri[0][3][1] = -9;
  premier.pop();
  assert.equal(JSON.stringify(second), attendu, 'Les sommets, normales ou couleurs sont partagés entre appels');
  assert.equal(JSON.stringify(creer(options)), attendu, 'La modification d’une sortie pollue le générateur');
});

test('types et niveaux externes restent bornés', () => {
  const creer = charger();
  for (const valeur of [-10, -1, 2, 99]) {
    const niveau = valeur < 0 ? 0 : 1;
    assert.equal(JSON.stringify(creer({ graine: 1, type: 0, niveau: valeur })),
      JSON.stringify(creer({ graine: 1, type: 0, niveau })));
  }
  for (const valeur of [-12, 4, 999]) {
    const type = valeur < 0 ? 0 : 3;
    assert.equal(JSON.stringify(creer({ graine: 1, type: valeur, niveau: 1 })),
      JSON.stringify(creer({ graine: 1, type, niveau: 1 })));
  }
});
