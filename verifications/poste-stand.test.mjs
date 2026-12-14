import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {test} from 'node:test';

const source = readFileSync(new URL('../src/poste/stand.js', import.meta.url), 'utf8');
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const PREFIXE = 'poste-stand-';
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const scalaire = (a, b) => a.reduce((s, v, i) => s + v*b[i], 0);
const compter = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const serialiser = pieces => JSON.stringify(pieces);

function charger() {
  const interdit = nom => () => { throw new Error('Dépendance interdite : ' + nom); };
  const maths = Object.create(null);
  Object.defineProperties(maths, Object.getOwnPropertyDescriptors(Math));
  Object.defineProperty(maths, 'random', {value: interdit('Math.random')});
  const autre = {temoin: 23};
  const B = {temoin: 17, poste: {autre}};
  const espace = {Math: Object.freeze(maths), BITUME: B};
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'require', 'process', 'navigator', 'crypto', 'Date', 'performance']) {
    Object.defineProperty(espace, nom, {get: interdit(nom)});
  }
  const contexte = createContext(espace);
  runInContext(source, contexte, {filename: 'stand.js', timeout: 3000});
  assert.equal(espace.BITUME, B, 'le registre BITUME existant est conservé');
  assert.equal(B.poste.autre, autre, 'les autres modules poste sont conservés');
  assert.equal(B.temoin, 17);
  assert.equal(typeof B.poste.stand?.creer, 'function');
  return {
    creer(options) {
      espace.optionsStandTest = options;
      try {
        return runInContext('BITUME.poste.stand.creer(optionsStandTest)', contexte, {timeout: 3000});
      } finally {
        delete espace.optionsStandTest;
      }
    }
  };
}

function bornes(pieces) {
  assert.ok(pieces.length, 'ensemble de pièces présent');
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of pieces) for (const t of p.tri) for (const v of t.slice(0, 3)) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], v[i]);
      max[i] = Math.max(max[i], v[i]);
    }
  }
  return {min, max, taille: max.map((v, i) => v - min[i])};
}

function famille(pieces, nom) {
  const resultat = pieces.filter(p => p.nom === PREFIXE + nom || p.nom.startsWith(PREFIXE + nom + '-'));
  assert.ok(resultat.length, 'élément conservé : ' + nom);
  return resultat;
}

function proche(a, b, message, tolerance = 1e-7) {
  assert.ok(Math.abs(a - b) <= tolerance, message + ' : ' + a + ' au lieu de ' + b);
}

// Intersection réelle avec les triangles, dans les deux sens de chacun des axes.
// Aucun rejet des faces arrière : une paroi retournée doit être détectée et signalée.
function sonderAxe(pieces, origine, axe, sens) {
  let impact = null;
  const [i, j] = [0, 1, 2].filter(k => k !== axe);
  for (const p of pieces) for (const t of p.tri) {
    const [a, b, c] = t;
    const bi = b[i]-a[i], bj = b[j]-a[j], ci = c[i]-a[i], cj = c[j]-a[j];
    const det = bi*cj-bj*ci;
    if (Math.abs(det) < 1e-12) continue;
    const u = ((origine[i]-a[i])*cj-(origine[j]-a[j])*ci)/det;
    const v = (bi*(origine[j]-a[j])-bj*(origine[i]-a[i]))/det;
    if (u < -1e-9 || v < -1e-9 || u+v > 1+1e-9) continue;
    const coordonnee = a[axe]+u*(b[axe]-a[axe])+v*(c[axe]-a[axe]);
    const distance = (coordonnee-origine[axe])*sens;
    if (distance < 0 || (impact && distance >= impact.distance)) continue;
    const position = origine.slice();
    position[axe] = coordonnee;
    impact = {x: position[0], position, distance, piece: p.nom, normale: t[3], normales: t.slice(3)};
  }
  return impact;
}

// Le rayon part du parvis à x = 1,8 m et entre dans le garage suivant -x.
function premierImpact(pieces, y, z) {
  return sonderAxe(pieces, [1.8, y, z], 0, -1);
}

// Raccord des sommets de même position, y compris la fermeture des anneaux à 2π.
// Les centres sont déduits des maillages : déplacer les pneus ne change pas le test.
function composantes(pieces) {
  const triangles = pieces.flatMap(p => p.tri);
  const parents = triangles.map((_, i) => i), sommets = new Map();
  function racine(i) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  }
  for (let i = 0; i < triangles.length; i++) for (const v of triangles[i].slice(0, 3)) {
    const cle = v.map(c => Math.round(c*1e8)).join(',');
    if (sommets.has(cle)) parents[racine(i)] = racine(sommets.get(cle));
    else sommets.set(cle, i);
  }
  const groupes = new Map();
  for (let i = 0; i < triangles.length; i++) {
    const r = racine(i);
    if (!groupes.has(r)) groupes.set(r, {nom: 'anneau-' + r, tri: []});
    groupes.get(r).tri.push(triangles[i]);
  }
  return [...groupes.values()];
}

const fabrique = charger();
const modeles = [0, 1].map(niveau => fabrique.creer(Object.freeze({niveau})));

test('stand : module autonome, valeurs par défaut et registres préservés', () => {
  assert.equal(serialiser(fabrique.creer()), serialiser(modeles[0]));
  const nu = createContext({});
  runInContext(source, nu, {timeout: 3000});
  assert.equal(typeof nu.BITUME.poste.stand.creer, 'function', 'chargement sans registre préalable');
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];
  test('stand niveau ' + niveau + ' : contrat, NaN, matières, normales et budget', () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.equal(typeof p.nom, 'string');
      assert.ok(p.nom.startsWith(PREFIXE), 'préfixe de ' + p.nom);
      assert.ok(!noms.has(p.nom), 'nom unique : ' + p.nom);
      noms.add(p.nom);
      assert.equal(p.groupe, 'stand');
      assert.ok(MATIERES.has(p.mat), 'matière autorisée : ' + p.nom);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, 'une couleur par pièce');
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'couleur linéaire bornée : ' + p.nom);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, 'triangles présents : ' + p.nom);
      for (let i = 0; i < p.tri.length; i++) {
        const t = p.tri[i], contexte = p.nom + ', triangle ' + i;
        assert.ok(Array.isArray(t) && t.length === 6, contexte + ' : trois positions et trois normales');
        for (const v of t) {
          assert.ok(Array.isArray(v) && v.length === 3, contexte + ' : vecteur de dimension 3');
          assert.ok(v.every(Number.isFinite), contexte + ' : aucune valeur non finie');
        }
        const face = produit(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
        const aireDouble = Math.hypot(...face);
        assert.ok(aireDouble > 1e-10, contexte + ' : triangle non dégénéré');
        for (const n of t.slice(3)) {
          proche(Math.hypot(...n), 1, contexte + ' : normale unitaire', 1e-6);
          assert.ok(scalaire(face, n)/aireDouble > 1e-6, contexte + ' : normale accordée au sens de la face');
        }
      }
    }
    assert.ok(compter(pieces) <= [7000, 700][niveau], 'plafond de triangles au niveau ' + niveau);
  });

  test('stand niveau ' + niveau + ' : façade de 6 m, sol et encombrement', () => {
    const corps = bornes(famille(pieces, 'maconnerie'));
    proche(corps.min[2], -3, 'rive gauche');
    proche(corps.max[2], 3, 'rive droite');
    proche(corps.taille[2], 6, 'largeur de façade');
    proche(corps.min[0], -5.4, 'profondeur de maçonnerie');
    proche(corps.max[0], 0, 'façade face à +x');
    const tout = bornes(pieces);
    proche(tout.min[1], 0, 'assise au sol');
    assert.ok(tout.max[1] >= 3.8 && tout.max[1] <= 4.2, 'hauteur réaliste');
    assert.ok(tout.min[0] >= -5.55 && tout.max[0] <= 1.75, 'profondeur et débord bornés');
    assert.ok(tout.min[2] >= -3.15 && tout.max[2] <= 3.15, 'raccords latéraux bornés');
    const abri = bornes(famille(pieces, 'auvent'));
    assert.ok(abri.max[0] >= 1.35 && abri.max[0] <= 1.6, 'auvent en saillie');
    assert.ok(abri.min[1] >= 2.85, 'auvent au-dessus du passage');
  });

  test('stand niveau ' + niveau + ' : garage ouvert en profondeur et parois vers l’extérieur', () => {
    for (const y of [0.3, 1.4, 2.7]) for (const z of [-2.05, -1.02, 0, 1.02, 2.05]) {
      const impact = premierImpact(pieces, y, z);
      assert.ok(impact, 'le garage possède une paroi arrière');
      assert.ok(impact.x < -0.25, 'baie libre à y=' + y + ', z=' + z + ' : ' + impact.piece);
      assert.ok(impact.x >= -5.41, 'intérieur contenu dans le bâtiment');
    }
    const fond = premierImpact(pieces, 2.2, 0);
    assert.ok(fond && fond.x < -4.5, 'volume intérieur réel, pas une façade noire');
    for (const z of [-2.65, 2.65]) {
      const jambage = premierImpact(famille(pieces, 'maconnerie'), 1.5, z);
      assert.ok(jambage && jambage.x >= -0.04, 'jambage de façade présent');
      assert.ok(jambage.normale[0] > 0.9, 'façade tournée vers +x');
    }
    const porte = bornes(famille(pieces, 'porte-relevee'));
    assert.ok(porte.min[1] >= 2.9 && porte.max[1] <= 3.5, 'porte relevée sous le plafond');
    assert.ok(porte.max[0] <= 0.02 && porte.min[0] <= -2, 'porte rangée horizontalement à l’intérieur');
    assert.ok(porte.max[0] < -0.28, 'porte entièrement derrière le linteau de 28 cm');
    assert.ok(porte.taille[2] >= 4 && porte.taille[1] < 0.3, 'panneaux relevés conservés');
  });

  test('stand niveau ' + niveau + ' : normales des murs latéraux et arrière vers l’extérieur', () => {
    const murs = famille(pieces, 'maconnerie');
    for (const cote of [-1, 1]) for (const x of [-4.8, -2.5, -0.4]) for (const y of [0.6, 2.1, 3.55]) {
      const impact = sonderAxe(murs, [x, y, 4*cote], 2, -cote);
      assert.ok(impact, 'mur latéral présent au point sondé');
      proche(impact.position[2], 3*cote, 'face extérieure du mur latéral');
      for (const n of impact.normales) assert.ok(n[2]*cote > 0.99, 'normale tournée hors du mur latéral');
    }
    for (const y of [0.6, 2, 3.5]) for (const z of [-2.8, -1.3, 1.3, 2.8]) {
      const impact = sonderAxe(murs, [-6, y, z], 0, 1);
      assert.ok(impact, 'mur arrière présent au point sondé');
      proche(impact.position[0], -5.4, 'face extérieure du mur arrière');
      for (const n of impact.normales) assert.ok(n[0] < -0.99, 'normale arrière tournée vers -x');
    }
  });

  test('stand niveau ' + niveau + ' : trois pneus creux en appui sur la dalle', () => {
    const pneus = famille(pieces, 'pneus');
    const anneaux = composantes(pneus).map(piece => ({piece, boite: bornes([piece])}));
    assert.equal(anneaux.length, 3, 'trois volumes de pneus distincts');
    anneaux.sort((a, b) => a.boite.min[1]-b.boite.min[1]);
    for (const {piece, boite} of anneaux) {
      const cx = (boite.min[0]+boite.max[0])/2, cz = (boite.min[2]+boite.max[2])/2;
      const ecart = Math.min(boite.taille[0], boite.taille[2])*0.12;
      for (const [dx, dz] of [[0, 0], [ecart, 0], [-ecart, 0], [0, ecart], [0, -ecart]]) {
        assert.equal(sonderAxe([piece], [cx+dx, boite.max[1]+0.1, cz+dz], 1, -1), null,
          'ouverture axiale traversante dans chaque pneu');
      }
    }
    const pile = bornes(pneus), cx = (pile.min[0]+pile.max[0])/2, cz = (pile.min[2]+pile.max[2])/2;
    assert.equal(sonderAxe(pneus, [cx, pile.max[1]+0.1, cz], 1, -1), null,
      'axe commun traversant les trois pneus sans bouchon de gomme');
    const dalle = famille(pieces, 'dalle'), sol = bornes(dalle);
    proche(pile.min[1], sol.max[1], 'pneu inférieur en appui sur la dalle');
    const bas = anneaux[0];
    const contact = bas.piece.tri.flatMap(t => t.slice(0, 3)).find(v => Math.abs(v[1]-pile.min[1]) < 1e-8);
    assert.ok(contact, 'sommet de contact du pneu inférieur');
    const appui = sonderAxe(dalle, [contact[0], contact[1]+0.05, contact[2]], 1, -1);
    assert.ok(appui, 'la dalle couvre le point de contact réel');
    proche(appui.position[1], contact[1], 'absence de flottement et d’enfoncement');
    for (let i = 1; i < anneaux.length; i++) {
      proche(anneaux[i].boite.min[1], anneaux[i-1].boite.max[1], 'continuité verticale de la pile');
    }
  });

  test('stand niveau ' + niveau + ' : établi, pneus, bandeau et évacuation conservés', () => {
    const plateau = bornes(famille(pieces, 'etabli-plateau'));
    assert.ok(plateau.min[1] >= 0.75 && plateau.max[1] <= 1.1, 'établi à hauteur de travail');
    assert.ok(plateau.taille[2] >= 1 && plateau.taille[0] >= 0.4, 'plateau utilisable');
    assert.ok(plateau.max[0] < -1 && plateau.min[0] > -5.4, 'établi à l’intérieur');
    const pneus = famille(pieces, 'pneus');
    const pneu = bornes(pneus);
    assert.ok(pneus.some(p => p.mat === 7.25), 'gomme pour les pneus');
    assert.ok(pneus.some(p => p.tri.some(t =>
      Math.hypot(...soustraire(t[3], t[4])) > 0.01 || Math.hypot(...soustraire(t[3], t[5])) > 0.01
    )), 'normales lissées sur les courbes des pneus');
    assert.ok(pneu.max[0] < -0.25 && pneu.min[0] > -5.4, 'pneus à l’intérieur');
    assert.ok(pneu.min[1] >= 0 && pneu.max[1] < 2, 'pneus posés au sol ou empilés');
    assert.ok(pneu.taille[0] >= 0.45 && pneu.taille[2] >= 0.45, 'volume réel des pneus');
    for (const nom of ['etabli-chassis', 'bandeau', 'gouttiere', 'descente', 'rails-porte']) famille(pieces, nom);
  });
}

test('stand : déterminisme entre appels, niveaux intercalés et contextes isolés', () => {
  const autre = charger();
  for (const niveau of [1, 0, 1, 0]) {
    const attendu = serialiser(modeles[niveau]);
    assert.equal(serialiser(fabrique.creer({niveau})), attendu, 'ordre des appels sans effet');
    assert.equal(serialiser(autre.creer({niveau})), attendu, 'contexte isolé identique');
  }
  assert.ok(compter(modeles[1]) < compter(modeles[0]), 'le niveau 1 réduit réellement la géométrie');
  const fin = bornes(modeles[0]), loin = bornes(modeles[1]);
  for (let i = 0; i < 3; i++) {
    proche(loin.min[i], fin.min[i], 'silhouette LOD min ' + i, 0.12);
    proche(loin.max[i], fin.max[i], 'silhouette LOD max ' + i, 0.12);
  }
});

test('stand : les résultats sont indépendants des mutations du consommateur', () => {
  for (const niveau of [0, 1]) {
    const attendu = serialiser(modeles[niveau]);
    const premier = fabrique.creer({niveau});
    const second = fabrique.creer({niveau});
    premier[0].couleur[0] = 123;
    premier[0].tri[0][0][0] = 456;
    premier[0].tri[0][3][0] = 789;
    premier[0].tri.pop();
    premier[0].nom = 'modification-locale';
    assert.equal(serialiser(second), attendu, 'une autre instance existante reste intacte');
    assert.equal(serialiser(fabrique.creer({niveau})), attendu, 'une nouvelle instance reste intacte');
  }
});
