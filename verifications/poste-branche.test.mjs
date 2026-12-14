// Réception autonome de la branche feuillue : géométrie, cotes et deux niveaux de détail.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../src/poste/branche.js', import.meta.url), 'utf8');

function charger() {
  const contexte = vm.createContext({ BITUME: { poste: { temoin: 17 }, temoin: 23 } });
  vm.runInContext(`
    Math.random = function () { throw new Error('Math.random interdit'); };
    Object.freeze(Math);
    Date = undefined;
  `, contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/branche.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, 23);
  assert.equal(contexte.BITUME.poste.temoin, 17);
  assert.deepEqual(Object.keys(contexte), ['BITUME', 'Date']);
  assert.equal(typeof contexte.BITUME.poste.branche.creer, 'function');
  return contexte.BITUME.poste.branche.creer;
}

const creer = charger();
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norme = a => Math.hypot(a[0], a[1], a[2]);

function boite(triangles) {
  const bas = [Infinity, Infinity, Infinity], haut = [-Infinity, -Infinity, -Infinity];
  for (const t of triangles) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
    bas[k] = Math.min(bas[k], t[i][k]);
    haut[k] = Math.max(haut[k], t[i][k]);
  }
  return { bas, haut };
}

function verifierPieces(pieces) {
  assert.ok(Array.isArray(pieces));
  assert.equal(pieces.length, 4, 'une pièce de bois et les trois couleurs de feuilles');
  assert.equal(new Set(pieces.map(p => p.nom)).size, 4, 'noms uniques');
  const attendus = new Map([
    ['26.25/0.055,0.042,0.031', 'bois'],
    ['27.25/0.42,0.26,0.045', 'or'],
    ['27.25/0.11,0.13,0.028', 'olive'],
    ['27.25/0.3,0.14,0.025', 'orange']
  ]);
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-branche-.+/);
    assert.equal(piece.groupe, 'branche');
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    const cle = `${piece.mat}/${piece.couleur.join(',')}`;
    assert.ok(attendus.has(cle), `matière/couleur inattendue ou répétée : ${cle}`);
    attendus.delete(cle);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} vide`);
    let normalesLissees = 0;
    for (let j = 0; j < piece.tri.length; j++) {
      const t = piece.tri[j], lieu = `${piece.nom}, triangle ${j}`;
      assert.equal(t.length, 6, lieu);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, lieu);
        assert.ok(v.every(Number.isFinite), `NaN/infini : ${lieu}`);
      }
      const face = croix(moins(t[1], t[0]), moins(t[2], t[0]));
      const aireDouble = norme(face);
      assert.ok(aireDouble > 1e-13, `triangle dégénéré : ${lieu}`);
      for (let k = 3; k < 6; k++) {
        assert.ok(Math.abs(norme(t[k]) - 1) < 1e-7, `normale non unitaire : ${lieu}`);
        const alignement = scal(face, t[k]) / aireDouble;
        assert.ok(alignement > 1e-8, `normale inversée ou tangente : ${lieu}`);
        if (alignement < 1 - 1e-5) normalesLissees++;
      }
    }
    assert.ok(normalesLissees > piece.tri.length * 0.05, `${piece.nom} : normales exclusivement plates`);
  }
  assert.equal(attendus.size, 0);
}

test('chargement isolé : aucune dépendance, aucun DOM/réseau/hasard ambiant', () => {
  verifierPieces(charger()({ graine: 20261213, niveau: 1, longueur: 3 }));
});

for (const niveau of [0, 1]) {
  test(`niveau ${niveau} : nombres finis, normales unitaires et budget sur 18 branches`, () => {
    for (const graine of [0, 1, -1, 20261213, 0x7fffffff, 0xffffffff]) {
      for (const longueur of [2, 3, 4]) {
        const pieces = creer({ graine, niveau, longueur });
        verifierPieces(pieces);
        assert.ok(nombre(pieces) <= (niveau === 0 ? 9000 : 1500), `budget : ${nombre(pieces)} triangles`);
      }
    }
  });

  test(`niveau ${niveau} : attache à l'origine, extension vers +x et retombée en mètres`, () => {
    for (const graine of [0, 20261213, 0xffffffff]) for (const longueur of [2, 3, 4]) {
      const pieces = creer({ graine, niveau, longueur });
      const bois = pieces.find(p => p.mat === 26.25).tri;
      const { bas, haut } = boite(pieces.flatMap(p => p.tri));
      let attache = Infinity;
      for (const t of bois) for (let i = 0; i < 3; i++) attache = Math.min(attache, norme(t[i]));
      assert.ok(attache < longueur * 0.06, 'attache absente autour de (0,0,0)');
      assert.ok(bas[0] > -longueur * 0.1, 'branche prolongée derrière son attache');
      assert.ok(haut[0] >= longueur * 0.85 && haut[0] <= longueur * 1.2 + 0.15, `extension x : ${haut[0]} m`);
      assert.ok(bas[1] < -longueur * 0.08, `retombée absente : ${bas[1]} m`);
      assert.ok(haut[1] - bas[1] < longueur, 'hauteur hors des proportions d’une branche');
      assert.ok(Math.max(Math.abs(bas[2]), Math.abs(haut[2])) < longueur, 'envergure hors des proportions');
      assert.ok(haut[2] - bas[2] > longueur * 0.03, 'rameaux et feuilles réduits à un même plan');
      const extremite = bois.flatMap(t => t.slice(0, 3)).filter(p => p[0] > longueur * 0.85);
      assert.ok(extremite.length > 0, 'le bois n’atteint pas le bout de la branche');
      const yBout = extremite.reduce((s, p) => s + p[1], 0) / extremite.length;
      assert.ok(yBout < -longueur * 0.05, `extrémité non retombante : ${yBout} m`);
    }
  });
}

test('déterminisme, diversité des graines et indépendance entre appels et contextes', () => {
  const options = Object.freeze({ graine: 73419, niveau: 0, longueur: 3.2 });
  const a = creer(options), attendu = empreinte(a);
  assert.equal(empreinte(creer(options)), attendu);
  assert.equal(empreinte(charger()(options)), attendu);
  assert.notEqual(empreinte(creer({ ...options, graine: 73420 })), attendu, 'la graine doit changer la forme');
  creer({ graine: 99, niveau: 1, longueur: 2 });
  assert.equal(empreinte(creer(options)), attendu, 'un autre appel déplace la séquence aléatoire');
  a[0].tri[0][0][0] += 100;
  a[0].couleur[0] = 0;
  a[0].nom = 'retour modifié';
  assert.equal(empreinte(creer(options)), attendu, 'les retours partagent un cache mutable');
});

test('longueur par défaut 3 m et bornage 2–4 m', () => {
  const options = { graine: 71, niveau: 1 };
  assert.equal(empreinte(creer(options)), empreinte(creer({ ...options, longueur: 3 })));
  assert.equal(empreinte(creer({ ...options, longueur: -50 })), empreinte(creer({ ...options, longueur: 2 })));
  assert.equal(empreinte(creer({ ...options, longueur: 50 })), empreinte(creer({ ...options, longueur: 4 })));
  verifierPieces(creer());
});

test('options absentes, nulles et nombres non finis : repli déterministe sans NaN', () => {
  const attendu = empreinte(creer());
  for (const options of [null, {}, ...[NaN, Infinity, -Infinity].map(valeur => ({
    graine: valeur, niveau: valeur, longueur: valeur
  }))]) {
    const pieces = creer(options);
    verifierPieces(pieces);
    assert.equal(empreinte(pieces), attendu, 'les options non finies doivent retrouver les valeurs par défaut');
  }
});

// Composantes par sommets : aucune connaissance du nombre de feuilles ni de leur construction.
function composantes(triangles) {
  const parent = triangles.map((_, i) => i), sommets = new Map();
  function racine(i) {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  }
  for (let i = 0; i < triangles.length; i++) for (let k = 0; k < 3; k++) {
    const cle = triangles[i][k].map(x => x.toFixed(9)).join(',');
    if (sommets.has(cle)) parent[racine(i)] = racine(sommets.get(cle));
    else sommets.set(cle, i);
  }
  const groupes = new Map();
  for (let i = 0; i < triangles.length; i++) {
    const r = racine(i);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(triangles[i]);
  }
  return [...groupes.values()];
}

const cleSommet = p => p.map(x => x.toFixed(9)).join(',');
const sommetsDe = triangles => new Set(triangles.flatMap(t => t.slice(0, 3).map(cleSommet)));

test('bois et feuilles : volumes fermés, arêtes appariées et faces vers l’extérieur', () => {
  for (const graine of [0, 20261213]) for (const niveau of [0, 1]) for (const longueur of [2, 4]) {
    for (const piece of creer({ graine, niveau, longueur })) {
      const aretes = new Map();
      for (const t of piece.tri) for (let k = 0; k < 3; k++) {
        const a = cleSommet(t[k]), b = cleSommet(t[(k + 1) % 3]);
        const cle = a < b ? `${a}|${b}` : `${b}|${a}`;
        const compte = aretes.get(cle) || [0, 0];
        compte[0]++;
        compte[1] += a < b ? 1 : -1;
        aretes.set(cle, compte);
      }
      for (const [cle, [nombreFaces, orientation]] of aretes) {
        assert.equal(nombreFaces, 2, `${piece.nom} : arête libre ou non-manifold ${cle}`);
        assert.equal(orientation, 0, `${piece.nom} : arête parcourue deux fois dans le même sens`);
      }
      for (const composante of composantes(piece.tri)) {
        // Une origine proche évite la soustraction de gros volumes pour les limbes très minces.
        const origine = composante[0][0];
        const volume = composante.reduce((v, t) => v + scal(moins(t[0], origine),
          croix(moins(t[1], origine), moins(t[2], origine))) / 6, 0);
        assert.ok(volume > 1e-12, `${piece.nom} : volume nul ou retourné ${volume} m³`);
      }
    }
  }
});

test('les feuilles conservées au niveau 1 restent attachées aux mêmes rameaux', () => {
  for (const graine of [0, 20261213]) {
    const fin = creer({ graine, niveau: 0, longueur: 3 });
    const simple = creer({ graine, niveau: 1, longueur: 3 });
    const boisFin = sommetsDe(fin.find(p => p.mat === 26.25).tri);
    const boisSimple = sommetsDe(simple.find(p => p.mat === 26.25).tri);
    for (const piece of simple.filter(p => p.mat === 27.25)) {
      const originale = fin.find(p => p.nom === piece.nom);
      const sommetsFins = sommetsDe(originale.tri);
      for (const feuille of composantes(piece.tri)) {
        const sommets = [...sommetsDe(feuille)];
        assert.ok(sommets.some(s => boisSimple.has(s) && boisFin.has(s)), 'attache absente ou déplacée au changement de détail');
        assert.ok(sommets.filter(s => sommetsFins.has(s)).length >= 2, 'extrémités de feuille déplacées au changement de détail');
      }
    }
  }
});

for (const niveau of [0, 1]) {
  test(`niveau ${niveau} : feuilles bombées, non planes et visibles des deux côtés`, () => {
    const pieces = creer({ graine: 20261213, niveau, longueur: 3 });
    for (const piece of pieces.filter(p => p.mat === 27.25)) {
      const feuilles = composantes(piece.tri);
      assert.ok(feuilles.length >= 2, `${piece.nom} : feuillage sans feuilles distinctes`);
      for (const feuille of feuilles) {
        assert.ok(feuille.length >= 8, 'feuille réduite à une carte');
        let tBase = feuille[0], aBase = 0;
        for (const t of feuille) {
          const a = norme(croix(moins(t[1], t[0]), moins(t[2], t[0])));
          if (a > aBase) { tBase = t; aBase = a; }
        }
        const n = croix(moins(tBase[1], tBase[0]), moins(tBase[2], tBase[0])).map(v => v / aBase);
        const { bas, haut } = boite(feuille), diagonale = norme(moins(haut, bas));
        let relief = 0, envers = false;
        for (const t of feuille) {
          for (let i = 0; i < 3; i++) relief = Math.max(relief, Math.abs(scal(moins(t[i], tBase[0]), n)));
          const nf = croix(moins(t[1], t[0]), moins(t[2], t[0]));
          if (scal(nf, n) < -0.2 * norme(nf)) envers = true;
        }
        assert.ok(relief > diagonale * 0.008, `feuille plane : relief ${relief} m`);
        assert.ok(envers, 'feuille sans face arrière orientée vers l’extérieur');
      }
    }
  });
}
