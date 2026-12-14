import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/projecteur.js', import.meta.url), 'utf8');
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const interdit = () => { throw new Error('Ressource extérieure ou hasard interdit dans le générateur'); };

function charger() {
  const temoin = { intact: true };
  const contexte = vm.createContext({
    BITUME: { temoin, poste: { temoin } },
    Math: Object.freeze(Object.assign(Object.create(Math), { random: interdit })),
    Date: interdit, performance: { now: interdit },
    fetch: interdit, XMLHttpRequest: interdit, WebSocket: interdit,
    Image: interdit, require: interdit, setTimeout: interdit, setInterval: interdit
  });
  vm.runInContext(source, contexte, { filename: 'projecteur.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste.projecteur?.creer, 'function');
  return contexte.BITUME.poste.projecteur;
}

const module = charger();
const niveaux = [module.creer({ niveau: 0 }), module.creer({ niveau: 1 })];
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const references = niveaux.map(empreinte);
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const proche = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
const piece = (pieces, suffixe) => {
  const trouvee = pieces.find(p => p.nom === `poste-projecteur-${suffixe}`);
  assert.ok(trouvee, `pièce ${suffixe} présente`);
  return trouvee;
};
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const difference = (a, b) => a.map((v, k) => v - b[k]);
const scalaire = (a, b) => a.reduce((n, v, k) => n + v * b[k], 0);

function bornes(triangles) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const t of triangles) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], t[i][k]);
    max[k] = Math.max(max[k], t[i][k]);
  }
  return { min, max, taille: max.map((v, k) => v - min[k]), centre: max.map((v, k) => (v + min[k]) / 2) };
}

// Connexité géométrique : deux triangles voisins peuvent avoir des normales différentes.
// Arrondir les coordonnées évite de distinguer artificiellement la couture 0 / 2π.
function composants(triangles) {
  const parents = new Map(), cle = p => p.map(v => Math.round(v * 1e7)).join(':');
  function racine(k) {
    if (!parents.has(k)) parents.set(k, k);
    let r = k;
    while (parents.get(r) !== r) r = parents.get(r);
    while (parents.get(k) !== k) {
      const suivant = parents.get(k); parents.set(k, r); k = suivant;
    }
    return r;
  }
  for (const t of triangles) {
    const r = racine(cle(t[0]));
    parents.set(racine(cle(t[1])), r);
    parents.set(racine(cle(t[2])), r);
  }
  const groupes = new Map();
  for (const t of triangles) {
    const r = racine(cle(t[0]));
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(t);
  }
  return [...groupes.values()];
}

test('chargement autonome, namespace conservé et aucun appel aléatoire', () => {
  assert.doesNotMatch(source, /\bMath\s*\.\s*random\s*\(/);
  assert.doesNotMatch(source, /\b(?:import|require)\s*\(/);
  assert.deepEqual(Object.keys(module), ['creer']);
  assert.equal(empreinte(charger().creer({ niveau: 0 })), references[0]);
});

for (const niveau of [0, 1]) {
  test(`niveau ${niveau} : contrat des pièces, matières et couleurs linéaires bornées`, () => {
    const pieces = niveaux[niveau];
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.match(p.nom, /^poste-projecteur-[a-z0-9-]+$/);
      assert.ok(!noms.has(p.nom), `nom unique : ${p.nom}`); noms.add(p.nom);
      assert.equal(p.groupe, 'projecteur');
      assert.ok(matieres.has(p.mat), `matière autorisée : ${p.nom}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `couleur finie : ${p.nom}`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `géométrie présente : ${p.nom}`);
    }
    for (const nom of ['mat', 'socle', 'echelle', 'crinoline', 'plateforme', 'garde-corps', 'coques', 'verres']) piece(pieces, nom);
  });

  test(`niveau ${niveau} : coordonnées finies, surfaces non dégénérées, normales unitaires et orientées`, () => {
    let normalesLissees = 0;
    for (const p of niveaux[niveau]) for (const [i, t] of p.tri.entries()) {
      const message = `${p.nom}, triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, message);
      for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), message);
      const geometrie = croix(difference(t[1], t[0]), difference(t[2], t[0]));
      const aireDouble = Math.hypot(...geometrie);
      assert.ok(aireDouble > 1e-12, `triangle non dégénéré : ${message}`);
      for (const n of t.slice(3)) {
        proche(Math.hypot(...n), 1, 1e-8);
        assert.ok(scalaire(geometrie, n) / aireDouble > 1e-6, `winding et normale cohérents : ${message}`);
      }
      if (Math.hypot(...difference(t[3], t[4])) > 1e-5) normalesLissees++;
    }
    assert.ok(normalesLissees > 0, 'les surfaces courbes ont des normales lissées');
  });

  test(`niveau ${niveau} : budget, mât de 18 m, plateforme et échelle dans les bonnes proportions`, () => {
    const pieces = niveaux[niveau], total = nombre(pieces);
    assert.ok(total > 0 && total <= (niveau === 0 ? 5000 : 500), `${total} triangles`);
    const globales = bornes(pieces.flatMap(p => p.tri));
    proche(globales.min[1], 0); proche(globales.max[1], 18);
    assert.ok(globales.taille[0] >= .5 && globales.taille[0] <= 4, 'profondeur en mètres');
    assert.ok(globales.taille[2] >= 2.4 && globales.taille[2] <= 4.5, 'largeur de la couronne');
    const mat = bornes(piece(pieces, 'mat').tri);
    proche(mat.max[1], 18);
    assert.ok(mat.min[1] >= 0 && mat.taille[1] >= 17, 'mât continu depuis le socle');
    assert.ok(mat.taille[0] <= 1 && mat.taille[2] <= 1, 'fût élancé');
    const echelle = bornes(piece(pieces, 'echelle').tri);
    assert.ok(echelle.min[1] < 1 && echelle.max[1] > 15, 'échelle desservant la plateforme');
    const cage = bornes(piece(pieces, 'crinoline').tri);
    assert.ok(cage.taille[1] > 10 && cage.taille[0] > .3 && cage.taille[2] > .3, 'crinoline volumique');
    const plateforme = bornes(piece(pieces, 'plateforme').tri);
    assert.ok(plateforme.min[1] > 14 && plateforme.max[1] < 18, 'plateforme en tête de mât');
    assert.ok(plateforme.taille[0] > .7 && plateforme.taille[2] > 1, 'surface de maintenance');
  });

  test(`niveau ${niveau} : huit verres ronds isolés, deux rangées et émission réservée aux optiques`, () => {
    const pieces = niveaux[niveau], verre = piece(pieces, 'verres');
    assert.ok(Number.isFinite(verre.emissif) && verre.emissif > 0);
    assert.equal(verre.emissive, verre.emissif, 'alias FERRO cohérent');
    for (const p of pieces) if (p !== verre) {
      assert.equal(p.emissif ?? 0, 0, `pas d'émission parasite : ${p.nom}`);
      assert.equal(p.emissive ?? 0, 0, `pas d'émission FERRO parasite : ${p.nom}`);
    }
    const optiques = composants(verre.tri);
    assert.equal(optiques.length, 8, 'huit lentilles déconnectées dans une seule pièce');
    const enveloppes = optiques.map(bornes).sort((a, b) => a.centre[1] - b.centre[1]);
    for (const b of enveloppes) {
      assert.ok(b.min[1] > 15 && b.max[1] <= 18);
      assert.ok(b.taille[2] > .25 && b.taille[2] < .9, 'diamètre rond crédible');
      assert.ok(b.taille[1] > .2 && b.taille[1] < .9, 'hauteur de lentille crédible');
    }
    assert.ok(enveloppes[3].centre[1] - enveloppes[0].centre[1] < .3, 'rangée inférieure');
    assert.ok(enveloppes[7].centre[1] - enveloppes[4].centre[1] < .3, 'rangée supérieure');
    assert.ok(enveloppes[4].centre[1] - enveloppes[3].centre[1] > .5, 'rangées distinctes');
    for (const ligne of [enveloppes.slice(0, 4), enveloppes.slice(4)]) {
      ligne.sort((a, b) => a.centre[2] - b.centre[2]);
      for (let i = 1; i < 4; i++) assert.ok(ligne[i].min[2] - ligne[i - 1].max[2] > .02, 'optiques espacées');
    }
    assert.ok(verre.tri.some(t => t[3][0] > .5 && t[3][1] < -.05), 'visée vers +x et le sol');
  });
}

test('options absentes ou non objet robustes ; tous les niveaux finis >= 1 sont simplifiés', () => {
  for (const options of [undefined, null, {}, false, 42, 'invalide'])
    assert.equal(empreinte(module.creer(options)), references[0]);
  for (const niveau of [1, 2, 10, 1.5])
    assert.equal(empreinte(module.creer({ niveau })), references[1]);
  assert.ok(nombre(niveaux[1]) < nombre(niveaux[0]));
});

test('déterminisme entre appels intercalés, contextes indépendants et absence de modification des options', () => {
  const autre = charger();
  for (const niveau of [0, 1, 0, 1]) {
    const options = Object.freeze({ niveau });
    assert.equal(empreinte(module.creer(options)), references[niveau]);
    assert.equal(empreinte(autre.creer(options)), references[niveau]);
    assert.equal(options.niveau, niveau);
  }
});

test('une géométrie modifiée par son consommateur ne contamine pas les appels suivants', () => {
  for (const niveau of [0, 1]) {
    const a = module.creer({ niveau }), b = module.creer({ niveau });
    assert.notEqual(a, b); assert.notEqual(a[0], b[0]);
    a[0].tri[0][0][0] += 100;
    a[0].tri[0][3][1] = NaN;
    a[0].couleur[0] = 100;
    piece(a, 'verres').emissif = -1;
    a.pop();
    assert.equal(empreinte(b), references[niveau]);
    assert.equal(empreinte(module.creer({ niveau })), references[niveau]);
  }
});
