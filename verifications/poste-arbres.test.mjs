// Arbres du poste : contrat de géométrie autonome, budgets et continuité des niveaux.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/arbres.js', import.meta.url), 'utf8');
const ESSENCES = ['chene', 'erable', 'hetre'];
const BUDGETS = [14000, 2500, 300];
const PALETTE = [
  [26.375, [.10, .075, .055]],
  [27.25, [.46, .27, .045]],
  [27.25, [.42, .15, .025]],
  [27.25, [.13, .15, .035]],
];

function charger() {
  const contexte = vm.createContext({ BITUME: { temoin: 17, poste: { temoin: 23 } } });
  // Un accès accidentel échoue aussi bien au chargement qu'à la création d'un arbre.
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error('Dépendance interdite : ' + nom); } });
  }
  vm.runInContext("Math.random = () => { throw new Error('Math.random interdit'); };", contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/arbres.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, 17);
  assert.equal(contexte.BITUME.poste.temoin, 23);
  assert.equal(typeof contexte.BITUME.poste.arbres.creer, 'function');
  return contexte.BITUME.poste.arbres.creer;
}

const creer = charger();
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const t of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], t[i][k]); max[k] = Math.max(max[k], t[i][k]); }
  }
  return { min, max };
}

function verifierGeometrie(pieces, niveau, contexte) {
  assert.ok(Array.isArray(pieces) && pieces.length === 4, contexte + ' : quatre pièces');
  assert.equal(new Set(pieces.map(p => p.nom)).size, 4, contexte + ' : noms distincts');
  const attendus = new Set(PALETTE.map(p => JSON.stringify(p)));
  const comptes = [];
  for (const piece of pieces) {
    assert.ok(typeof piece.nom === 'string' && piece.nom.length > 0);
    assert.ok(piece.groupe !== undefined && piece.groupe !== null, piece.nom + ' : groupe');
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    assert.ok(attendus.delete(JSON.stringify([piece.mat, piece.couleur])), piece.nom + ' : matière/couleur unique et exacte');
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, piece.nom + ' : géométrie présente');
    comptes.push(piece.tri.length);
    for (let j = 0; j < piece.tri.length; j++) {
      const t = piece.tri[j], id = contexte + '/' + piece.nom + '/' + j;
      assert.ok(Array.isArray(t) && t.length === 6, id + ' : format triangle');
      for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), id + ' : vecteur fini');
      const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-10, id + ' : triangle non dégénéré');
      for (const normale of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6, id + ' : normale unitaire');
        assert.ok(scalaire(face, normale) / aireDouble > -1e-7, id + ' : normale du même côté que la face');
      }
      const moyenne = [0, 1, 2].map(k => t[3][k] + t[4][k] + t[5][k]);
      assert.ok(scalaire(face, moyenne) > 0, id + ' : winding cohérent avec les normales');
    }
  }
  assert.equal(attendus.size, 0, contexte + ' : palette complète');
  const total = comptes.reduce((a, b) => a + b, 0);
  assert.ok(total <= BUDGETS[niveau], contexte + ' : ' + total + ' triangles, budget ' + BUDGETS[niveau]);
  const { min, max } = bornes(pieces);
  assert.ok(Math.abs(min[1]) < 1e-7, contexte + ' : pied au sol y=0');
  assert.ok(max[1] >= 14 - 1e-7 && max[1] <= 22 + 1e-7, contexte + ' : hauteur en mètres ' + max[1]);
  assert.ok(min[0] < 0 && max[0] > 0 && min[2] < 0 && max[2] > 0, contexte + ' : arbre autour de son origine');
  return total;
}

const triangles = {};
for (const essence of ESSENCES) for (let niveau = 0; niveau <= 2; niveau++) {
  verifier(essence + ', niveau ' + niveau + ' : palette, géométrie, normales, hauteur et budget sur quatre graines', () => {
    let maximum = 0;
    for (const graine of [0, 1, 42, 0xffffffff]) {
      maximum = Math.max(maximum, verifierGeometrie(creer({ essence, graine, niveau }), niveau, essence + '/' + niveau + '/' + graine));
    }
    (triangles[essence] ??= [0, 0, 0])[niveau] = maximum;
  });
}

verifier('déterminisme indépendant de l’ordre des appels et d’un nouveau contexte', () => {
  const autre = charger();
  for (const essence of ESSENCES) for (let niveau = 0; niveau <= 2; niveau++) {
    const options = Object.freeze({ essence, graine: 123456789, niveau });
    const avant = empreinte(creer(options));
    creer({ essence: 'hetre', graine: 7351, niveau: 2 });
    assert.equal(empreinte(creer(options)), avant, essence + '/' + niveau + ' : appels intercalés');
    assert.equal(empreinte(autre(options)), avant, essence + '/' + niveau + ' : contexte neuf');
  }
});

verifier('la graine et les trois essences changent effectivement la géométrie', () => {
  for (const essence of ESSENCES) {
    assert.notEqual(empreinte(creer({ essence, graine: 12, niveau: 2 })), empreinte(creer({ essence, graine: 13, niveau: 2 })), essence);
  }
  const silhouettes = ESSENCES.map(essence => empreinte(creer({ essence, graine: 12, niveau: 2 }).map(p => p.tri)));
  assert.equal(new Set(silhouettes).size, 3, 'identités géométriques distinctes');
});

// Enveloppes projetées dans quatre vues et douze directions par vue : cette vérification
// repère un changement de volume/cadrage, sans prétendre mesurer les trouées ni la fidélité photo.
function enveloppe(pieces) {
  const directions = [];
  for (let vue = 0; vue < 4; vue++) for (let angle = 0; angle < 12; angle++) {
    const a = angle * Math.PI / 6, v = vue * Math.PI / 4;
    directions.push([Math.cos(a) * Math.cos(v), Math.sin(a), Math.cos(a) * Math.sin(v)]);
  }
  const supports = directions.map(() => ({ min: Infinity, max: -Infinity }));
  for (const piece of pieces) for (const t of piece.tri) for (let i = 0; i < 3; i++) {
    for (let j = 0; j < directions.length; j++) {
      const d = scalaire(t[i], directions[j]), s = supports[j];
      s.min = Math.min(s.min, d); s.max = Math.max(s.max, d);
    }
  }
  return supports;
}

verifier('les trois niveaux conservent leurs enveloppes dans quatre directions de vue', () => {
  for (const essence of ESSENCES) for (const graine of [1, 42]) {
    const proche = enveloppe(creer({ essence, graine, niveau: 0 }));
    for (const niveau of [1, 2]) {
      const loin = enveloppe(creer({ essence, graine, niveau }));
      for (let i = 0; i < proche.length; i++) {
        const tolerance = (proche[i].max - proche[i].min) * .15 + 1e-7;
        for (const bord of ['min', 'max']) {
          assert.ok(Math.abs(proche[i][bord] - loin[i][bord]) <= tolerance, essence + '/' + graine + '/' + niveau + ' : enveloppe ' + i + '/' + bord);
        }
      }
    }
  }
});

// Couverture géométrique binaire du feuillage dans un cadre orthographique fixe
// de 24 mètres, échantillonné au centre de 128 × 128 pixels, faces arrière éliminées
// comme dans FERRO. Ces seuils tolèrent
// l'agrégation des feuilles tout en détectant une couronne brutalement pleine
// ou clairsemée ; ils ne prouvent ni identité photométrique ni fidélité aux photos.
function masqueFeuillage(pieces, azimut) {
  const taille = 128, masque = new Uint8Array(taille * taille), echelle = (taille - 2) / 24;
  const co = Math.cos(azimut), si = Math.sin(azimut);
  const projeter = p => [(p[0] * co + p[2] * si + 12) * echelle, (24 - p[1]) * echelle];
  const arete = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  for (const piece of pieces) {
    if (piece.mat !== 27.25) continue;
    for (const t of piece.tri) {
      const [a, b, c] = t.slice(0, 3).map(projeter), aire = arete(a, b, c);
      // Vue depuis +Z (tournée autour de Y) : l'inversion écran de Y donne
      // une aire négative aux faces tournées vers la caméra.
      if (aire >= -1e-8) continue;
      const signe = Math.sign(aire);
      const xmin = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), xmax = Math.min(taille - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const ymin = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), ymax = Math.min(taille - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = ymin; y <= ymax; y++) for (let x = xmin; x <= xmax; x++) {
        const p = [x + .5, y + .5];
        if (signe * arete(a, b, p) >= 0 && signe * arete(b, c, p) >= 0 && signe * arete(c, a, p) >= 0) masque[y * taille + x] = 1;
      }
    }
  }
  return masque;
}

verifier('la couverture des couronnes reste comparable aux trois niveaux dans deux vues', () => {
  for (const essence of ESSENCES) {
    const pieces = [0, 1, 2].map(niveau => creer({ essence, graine: 1, niveau }));
    for (const azimut of [0, Math.PI / 4]) {
      const masques = pieces.map(p => masqueFeuillage(p, azimut));
      const surfaces = masques.map(m => m.reduce((n, pixel) => n + pixel, 0));
      for (const niveau of [1, 2]) {
        const id = essence + '/' + niveau + '/vue-' + azimut;
        const rapport = surfaces[niveau] / surfaces[0];
        assert.ok(rapport >= .75 && rapport <= 1.30, id + ' : rapport de couverture ' + rapport);
        let intersection = 0, union = 0;
        for (let i = 0; i < masques[0].length; i++) {
          intersection += masques[0][i] && masques[niveau][i] ? 1 : 0;
          union += masques[0][i] || masques[niveau][i] ? 1 : 0;
        }
        const recouvrement = intersection / union;
        assert.ok(recouvrement >= .55, id + ' : intersection/union ' + recouvrement);
      }
    }
  }
});

verifier('les résultats sont indépendants : modifier un arbre ne corrompt pas le suivant', () => {
  const options = { essence: 'erable', graine: 79, niveau: 2 };
  const a = creer(options), attendu = empreinte(a);
  a[0].tri[0][0][0] = 9999;
  a[1].couleur[0] = 0;
  a[2].tri.length = 0;
  assert.equal(empreinte(creer(options)), attendu);
});

verifier('valeurs par défaut explicites et options non valides refusées', () => {
  assert.equal(empreinte(creer()), empreinte(creer({ essence: 'chene', graine: 1, niveau: 0 })));
  const erreurOptions = erreur => erreur && ['TypeError', 'RangeError'].includes(erreur.name);
  for (const options of [
    { essence: 'saule' }, { essence: null },
    { niveau: -1 }, { niveau: 3 }, { niveau: .5 }, { niveau: NaN }, { niveau: Infinity },
    { graine: NaN }, { graine: Infinity }, { graine: '42' },
  ]) assert.throws(() => creer(options), erreurOptions, JSON.stringify(options));
});

console.log(JSON.stringify({ passed: controles, total: controles, triangles_maximum_mesures: triangles }));
