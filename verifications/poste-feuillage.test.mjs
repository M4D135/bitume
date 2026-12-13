/* BITUME — contrat de la couronne seule, niveaux moyen et lointain.
   Les bornes ci-dessous sont mesurées sur le feuillage du niveau 0 de
   agent/poste-arbres (blob 17eb1e2272d9c4c7493a70de0fbd152c3ae40398).
   Elles restent utilisables sans importer cet autre lot. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/feuillage.js', import.meta.url), 'utf8');
const interdit = () => { throw new Error('API externe ou hasard non déterministe'); };
const maths = Object.create(Math);
Object.defineProperty(maths, 'random', { value: interdit });
const contexte = vm.createContext({ Math: maths, Date: interdit, document: undefined,
  window: undefined, Image: undefined, fetch: interdit, XMLHttpRequest: interdit,
  WebSocket: interdit, require: interdit, setTimeout: interdit });
vm.runInContext(source, contexte, { filename: 'feuillage.js', timeout: 1000 });
const creer = contexte.BITUME?.poste?.feuillage?.creer;
const palette = [[.46, .27, .045], [.42, .15, .025], [.13, .15, .035]];
const cotes = [
  { essence: 'chene', graine: 1, min: [-5.48825716,5.57769452,-5.16937476], max: [5.46484150,18.91976645,5.64428733] },
  { essence: 'chene', graine: 42, min: [-4.83379420,5.49610825,-5.19505144], max: [5.36482749,17.26739039,4.58296798] },
  { essence: 'chene', graine: 4294967295, min: [-5.95168574,6.22335394,-6.19213597], max: [6.25102890,21.46829773,5.96761075] },
  { essence: 'erable', graine: 1, min: [-5.02866862,7.07006888,-4.66517102], max: [4.90000160,19.91738992,4.89129433] },
  { essence: 'erable', graine: 42, min: [-5.62114154,7.39413085,-4.97788130], max: [5.52017219,21.01389659,5.49138356] },
  { essence: 'erable', graine: 4294967295, min: [-3.87683272,5.72900313,-3.96067364], max: [4.24957835,15.64320646,3.81698191] },
  { essence: 'hetre', graine: 1, min: [-4.36758694,6.85329605,-4.09775675], max: [4.22593906,17.09291015,4.34030377] },
  { essence: 'hetre', graine: 42, min: [-4.16909179,6.37049696,-3.85917202], max: [4.17629030,17.89216988,4.07724517] },
  { essence: 'hetre', graine: 4294967295, min: [-3.85027950,5.47451177,-3.51606273], max: [3.80287800,15.18522799,3.49087333] }
];
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croiser = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const produit = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const serialiser = valeur => JSON.stringify(valeur);

function mesurer(pieces, niveau) {
  assert.ok(Array.isArray(pieces));
  assert.equal(pieces.length, 3, 'une pièce par couleur du feuillage');
  const noms = new Set(), couleurs = new Set();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const supports = Array.from({ length: 8 }, () => [Infinity, -Infinity]);
  let triangles = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-feuillage-[a-z0-9-]+$/);
    assert.ok(!noms.has(piece.nom), 'noms uniques'); noms.add(piece.nom);
    assert.equal(piece.groupe, 'feuillage');
    assert.equal(piece.mat, 27.25);
    const couleur = serialiser(piece.couleur);
    assert.ok(palette.some(p => serialiser(p) === couleur), 'palette linéaire du niveau 0');
    couleurs.add(couleur);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0);
    triangles += piece.tri.length;
    for (const tri of piece.tri) {
      assert.equal(tri.length, 6);
      for (const vecteur of tri) {
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3);
        assert.ok(vecteur.every(Number.isFinite), 'coordonnées et normales finies');
      }
      for (let i = 3; i < 6; i++) assert.ok(Math.abs(Math.hypot(...tri[i]) - 1) < 1e-8, 'normale unitaire');
      const face = croiser(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      assert.ok(Math.hypot(...face) > 1e-12, 'aucune face dégénérée');
      const normales = [0,1,2].map(k => tri[3][k] + tri[4][k] + tri[5][k]);
      assert.ok(produit(face, normales) > 0, 'sens direct accordé aux normales extérieures');
      for (let i = 3; i < 6; i++) assert.ok(produit(face, tri[i]) > 0, 'chaque normale reste dans l’hémisphère de sa face');
      for (let i = 0; i < 3; i++) {
        const p = tri[i], suivant = tri[(i + 1) % 3];
        assert.ok(Math.hypot(...soustraire(p, suivant)) <= (niveau === 1 ? .45 : .9) + 1e-9,
          'aucune arête au-delà de la taille maximale des facettes');
        for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4, d = p[0] * Math.cos(a) + p[2] * Math.sin(a);
          supports[k][0] = Math.min(supports[k][0], d); supports[k][1] = Math.max(supports[k][1], d);
        }
      }
    }
  }
  assert.equal(couleurs.size, 3);
  assert.ok(triangles <= (niveau === 1 ? 4200 : 900), `budget N${niveau} : ${triangles}`);
  return { min, max, supports, triangles };
}

test('API autonome, défaut au niveau 1', () => {
  assert.equal(typeof creer, 'function');
  assert.equal(serialiser(creer()), serialiser(creer({ essence: 'chene', graine: 1, niveau: 1 })));
});

for (const cote of cotes) for (const niveau of [1, 2]) {
  test(`${cote.essence}, graine ${cote.graine}, N${niveau} : géométrie, budget et cotes N0`, () => {
    const mesure = mesurer(creer({ essence: cote.essence, graine: cote.graine, niveau }), niveau);
    for (const borne of ['min', 'max']) for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(mesure[borne][k] - cote[borne][k]) <= 1e-7,
        `${borne}[${k}] : ${mesure[borne][k]} attendu ${cote[borne][k]}`);
    }
  });
}

test('silhouette oblique conservée à moins de 45 cm', () => {
  // Mesures de l'ancien N0 : les seules bornes XYZ ne protègent pas les diagonales.
  const oracles = [
    { essence: 'chene', graine: 1, angle: 1, bornes: [-5.25868055, 4.96167149] },
    { essence: 'chene', graine: 1, angle: 3, bornes: [-5.26292300, 5.23104452] },
    { essence: 'chene', graine: 42, angle: 1, bornes: [-4.39887082, 4.50990031] },
    { essence: 'chene', graine: 42, angle: 3, bornes: [-4.70547862, 5.12770746] },
    { essence: 'chene', graine: 4294967295, angle: 1, bornes: [-6.12146639, 5.91786653] },
    { essence: 'chene', graine: 4294967295, angle: 3, bornes: [-5.66323046, 6.15586127] },
    { essence: 'erable', graine: 1, angle: 1, bornes: [-4.82147601, 4.86211903] },
    { essence: 'erable', graine: 1, angle: 3, bornes: [-4.48509087, 4.83124412] },
    { essence: 'erable', graine: 42, angle: 1, bornes: [-5.10052548, 4.97625320] },
    { essence: 'erable', graine: 42, angle: 3, bornes: [-4.93573792, 5.19511527] },
    { essence: 'erable', graine: 4294967295, angle: 1, bornes: [-3.92508957, 3.80788985] },
    { essence: 'erable', graine: 4294967295, angle: 3, bornes: [-3.54303908, 3.70656460] },
    { essence: 'hetre', graine: 1, angle: 1, bornes: [-3.84177582, 4.01118885] },
    { essence: 'hetre', graine: 1, angle: 3, bornes: [-4.05584997, 3.66423316] },
    { essence: 'hetre', graine: 42, angle: 1, bornes: [-3.94426950, 3.63588526] },
    { essence: 'hetre', graine: 42, angle: 3, bornes: [-3.89318558, 3.76102809] },
    { essence: 'hetre', graine: 4294967295, angle: 1, bornes: [-3.43997671, 3.43588767] },
    { essence: 'hetre', graine: 4294967295, angle: 3, bornes: [-3.15073450, 3.45925614] }
  ];
  for (const oracle of oracles) for (const niveau of [1, 2]) {
    const support = mesurer(creer({ essence: oracle.essence, graine: oracle.graine, niveau }), niveau).supports[oracle.angle];
    for (let k = 0; k < 2; k++) assert.ok(Math.abs(support[k] - oracle.bornes[k]) <= .45,
      `${oracle.essence} N${niveau}, projection ${oracle.angle * 45}°, borne ${k}`);
  }
});

test('déterminisme, variation des graines et absence de cache mutable partagé', () => {
  for (const essence of ['chene', 'erable', 'hetre']) for (const niveau of [1, 2]) {
    const options = Object.freeze({ essence, niveau, graine: 7 });
    const pieces = creer(options), attendu = serialiser(pieces);
    creer({ essence, niveau, graine: 123456789 });
    assert.equal(serialiser(creer(options)), attendu, 'ordre des appels sans effet');
    assert.notEqual(serialiser(creer({ essence, niveau, graine: 8 })), attendu, 'graines distinctes');
    pieces[0].tri[0][0][0] += 100;
    pieces[0].couleur[0] = 100;
    pieces[0].tri.pop();
    assert.equal(serialiser(creer(options)), attendu, 'une sortie modifiée ne pollue pas la suivante');
  }
});

test('contour diagonal N0 retrouvé sur la graine qui perdait 47 cm', () => {
  // Mesure indépendante du module proche ; les bornes XYZ seules passaient.
  for (const niveau of [1, 2]) {
    const mesure = mesurer(creer({ essence: 'erable', graine: 3041712726, niveau }), niveau);
    assert.ok(Math.abs(mesure.supports[5][1] - 5.111636235991514) < 1e-7);
  }
});

test('graines extrêmes, nulles et intermédiaires : aucune géométrie invalide', () => {
  for (const essence of ['chene', 'erable', 'hetre']) for (const graine of [0, 7, 123456789, 2147483648]) {
    for (const niveau of [1, 2]) mesurer(creer({ essence, graine, niveau }), niveau);
  }
});

test('options invalides refusées explicitement', () => {
  for (const valeur of [null, [], 1, 'chene', true]) assert.throws(() => creer(valeur), { name: 'TypeError' });
  for (const essence of ['pin', '', '__proto__', 'constructor', null, 12]) assert.throws(() => creer({ essence }), { name: 'RangeError' });
  for (const niveau of [0, -1, 3, 1.5, '1', null, NaN, Infinity]) assert.throws(() => creer({ niveau }), { name: 'RangeError' });
  for (const graine of [-1, 0x100000000, 1.5, '1', null, NaN, Infinity]) assert.throws(() => creer({ graine }), { name: 'RangeError' });
});
