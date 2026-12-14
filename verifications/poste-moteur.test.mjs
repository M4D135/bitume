import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/moteur.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const budgets = [16000, 2200];
const demiBoite = [0.375, 0.30, 0.31];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375,
  18.125, 23, 27, 28, 29.125]);

function charger() {
  const interdit = () => { throw new Error('Dépendance extérieure interdite'); };
  const maths = Object.create(Math);
  maths.random = interdit;
  const voisin = Object.freeze({ conserver: true });
  const contexte = vm.createContext({
    BITUME: { voisin, poste: { voisin } },
    Math: maths,
    Date: class { constructor() { interdit(); } static now() { interdit(); } },
    fetch: interdit,
    XMLHttpRequest: interdit,
    WebSocket: interdit,
    Image: interdit,
    require: interdit,
    setTimeout: interdit,
    setInterval: interdit
  });
  new vm.Script(source, { filename: fichier.pathname }).runInContext(contexte, { timeout: 5000 });
  assert.equal(contexte.BITUME.voisin, voisin, 'Le registre BITUME existant est conservé');
  assert.equal(contexte.BITUME.poste.voisin, voisin, 'Les autres pièces du poste sont conservées');
  assert.equal(typeof contexte.BITUME.poste.moteur?.creer, 'function');
  return contexte.BITUME.poste.moteur;
}

const module = charger();
const modeles = budgets.map((_, niveau) => module.creer(Object.freeze({ niveau })));
const serialiser = (valeur) => JSON.stringify(valeur);
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nombreTriangles = (pieces) => pieces.reduce((n, piece) => n + piece.tri.length, 0);

test('moteur : module autonome, sans hasard, DOM, réseau ni import', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|OffscreenCanvas)\b/);
  assert.doesNotMatch(code, /\b(?:import|require)\s*(?:\(|['"{*])/);
  assert.ok(Array.isArray(modeles[0]));
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];

  test(`moteur niveau ${niveau} : pièces, matières et budget`, (t) => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-moteur-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `Nom en double : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'moteur', piece.nom);
      assert.ok(matieres.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, piece.nom);
      for (const canal of piece.couleur) {
        assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1,
          `${piece.nom} : couleur linéaire hors [0, 1]`);
      }
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : maillage vide`);
    }
    const triangles = nombreTriangles(pieces);
    assert.ok(triangles <= budgets[niveau], `${triangles} triangles > ${budgets[niveau]}`);
    t.diagnostic(`${pieces.length} pièces, ${triangles}/${budgets[niveau]} triangles`);
  });

  test(`moteur niveau ${niveau} : coordonnées finies, normales unitaires et faces orientées`, () => {
    let volumeSix = 0;
    let normalesLissees = 0;
    for (const piece of pieces) {
      for (let i = 0; i < piece.tri.length; i++) {
        const tri = piece.tri[i];
        const lieu = `${piece.nom}, triangle ${i}`;
        assert.ok(Array.isArray(tri) && tri.length === 6, lieu);
        for (const vecteur of tri) {
          assert.ok(Array.isArray(vecteur) && vecteur.length === 3, lieu);
          assert.ok(vecteur.every(Number.isFinite), `${lieu} : NaN/Infini`);
        }
        const normaleFace = croiser(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
        const aireDouble = Math.hypot(...normaleFace);
        assert.ok(aireDouble > 1e-12, `${lieu} : triangle dégénéré`);
        for (const normale of tri.slice(3)) {
          assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6,
            `${lieu} : normale non unitaire`);
          assert.ok(produit(normaleFace, normale) > aireDouble * 1e-6,
            `${lieu} : normale opposée au sens de la face`);
          if (produit(normaleFace, normale) / aireDouble < 0.99999) normalesLissees++;
        }
        volumeSix += produit(tri[0], croiser(tri[1], tri[2]));
      }
    }
    assert.ok(volumeSix > 0, 'Le volume signé global doit être orienté vers l’extérieur');
    assert.ok(normalesLissees > 0, 'Les surfaces courbes doivent porter des normales lissées');
  });

  test(`moteur niveau ${niveau} : cotes métriques dans la boîte centrée`, (t) => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const piece of pieces) for (const tri of piece.tri) for (const p of tri.slice(0, 3)) {
      for (let axe = 0; axe < 3; axe++) {
        min[axe] = Math.min(min[axe], p[axe]);
        max[axe] = Math.max(max[axe], p[axe]);
        assert.ok(Math.abs(p[axe]) <= demiBoite[axe] + 1e-9,
          `${piece.nom} : axe ${'xyz'[axe]}, ${p[axe]} hors boîte`);
      }
    }
    const taillesMin = [0.45, 0.32, 0.40];
    for (let axe = 0; axe < 3; axe++) {
      assert.ok(max[axe] - min[axe] >= taillesMin[axe], `Échelle trop petite sur ${'xyz'[axe]}`);
      assert.ok(Math.abs((min[axe] + max[axe]) / 2) <= 1e-6,
        `Boîte décentrée sur ${'xyz'[axe]}`);
    }
    t.diagnostic(`Cotes : ${max.map((v, i) => (v - min[i]).toFixed(6)).join(' × ')} m`);
  });

  test(`moteur niveau ${niveau} : déterminisme entre appels et contextes`, () => {
    const attendu = serialiser(pieces);
    assert.equal(serialiser(module.creer({ niveau })), attendu);
    assert.equal(serialiser(charger().creer({ niveau })), attendu);
    const temporaire = module.creer({ niveau: 1 - niveau });
    temporaire.length = 0;
    assert.equal(serialiser(module.creer({ niveau })), attendu,
      'Le changement de niveau ne modifie pas une construction suivante');
  });

  test(`moteur niveau ${niveau} : résultats indépendants et options préservées`, () => {
    const attendu = serialiser(pieces);
    const options = Object.freeze({ niveau });
    const modifie = module.creer(options);
    modifie[0].tri[0][0][0] = 123;
    modifie[0].tri[0][3][0] = 123;
    modifie[0].couleur[0] = 123;
    modifie[0].nom = 'modifie';
    modifie.push({ intrus: true });
    assert.equal(serialiser(module.creer(options)), attendu,
      'Une modification du résultat ne doit pas contaminer les appels suivants');
    assert.deepEqual(options, { niveau });
  });
}

test('moteur : niveau détaillé par défaut et simplification effective', () => {
  assert.equal(serialiser(module.creer()), serialiser(modeles[0]));
  assert.equal(serialiser(module.creer({})), serialiser(modeles[0]));
  assert.equal(serialiser(module.creer(null)), serialiser(modeles[0]));
  assert.ok(nombreTriangles(modeles[1]) < nombreTriangles(modeles[0]),
    'Le niveau 1 doit réellement réduire la géométrie');
});
