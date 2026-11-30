// Arbres procéduraux des trois essences : géométrie tenue dans le cube, coûts croissants, organes conservés au loin.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
require('../src/botanique.js');
const B = globalThis.BITUME, A = B.botanique;
let controles = 0;
const verifier = (nom, f) => { f(); controles++; console.log('ok ' + nom); };
const sous = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const empreinte = tri => createHash('sha256').update(JSON.stringify(tri)).digest('hex');
const COMBOS = [];
for (const e of A.ESSENCES) for (const loin of [false, true]) for (const q of ['low', 'medium', 'high']) COMBOS.push([e, loin, q]);
const comptes = {};
for (const e of A.ESSENCES) {
  comptes[e] = {};
  for (const q of ['low', 'medium', 'high'])
    comptes[e][q] = { proche: A.forme(e, false, q).length, loin: A.forme(e, true, q).length };
}
verifier('trois essences figées et budgets consultables, segments proches strictement supérieurs aux lointains', () => {
  assert.deepEqual([...A.ESSENCES], ['feuillu', 'pin', 'conifere']);
  assert.ok(Object.isFrozen(A.ESSENCES));
  for (const q of ['low', 'medium', 'high']) {
    const b = A.BUDGETS[q];
    assert.ok(b.segments.proche > b.segments.loin && b.segments.loin > 0, q);
    for (const e of A.ESSENCES) for (const cle of Object.keys(b[e]))
      assert.ok(Number.isInteger(b[e][cle]) && b[e][cle] > 0, `${q}.${e}.${cle}`);
  }
  assert.ok(A.BUDGETS.medium.feuillu.branches > A.BUDGETS.low.feuillu.branches);
  assert.ok(A.BUDGETS.high.feuillu.branches > A.BUDGETS.medium.feuillu.branches);
  assert.ok(A.BUDGETS.medium.pin.étages > A.BUDGETS.low.pin.étages);
  assert.ok(A.BUDGETS.high.pin.étages > A.BUDGETS.medium.pin.étages);
  assert.ok(A.BUDGETS.medium.conifere.verticilles > A.BUDGETS.low.conifere.verticilles);
  assert.ok(A.BUDGETS.high.conifere.verticilles > A.BUDGETS.medium.conifere.verticilles);
});
verifier('dix-huit formes distinctes, nommées et mémoïsées à la référence près', () => {
  const vues = new Map();
  for (const [e, loin, q] of COMBOS) {
    const t1 = A.forme(e, loin, q), t2 = A.forme(e, loin, q);
    assert.equal(t1, t2, `mémoire ${e} ${loin} ${q}`);
    assert.ok(Array.isArray(t1) && t1.length > 0);
    const nom = A.nomForme(e, loin, q);
    assert.ok(!vues.has(nom), 'nom unique ' + nom);
    vues.set(nom, t1);
  }
  assert.equal(vues.size, 18);
  assert.equal(A.nomForme('feuillu', false, 'high'), 'arbre-feuillu-proche-high');
  assert.equal(A.nomForme('pin', true, 'low'), 'arbre-pin-loin-low');
  assert.equal(A.nomForme('conifere', false, 'medium'), 'arbre-conifere-proche-medium');
});
verifier('triangles finis, non dégénérés, normés, tenus dans le cube unité', () => {
  for (const [e, loin, q] of COMBOS) for (const t of A.forme(e, loin, q)) {
    const nom = A.nomForme(e, loin, q);
    assert.equal(t.length, 6);
    for (let i = 0; i < 6; i++) for (const n of t[i]) assert.ok(Number.isFinite(n), nom);
    for (let i = 0; i < 3; i++) for (const n of t[i]) assert.ok(Math.abs(n) <= .50000001, nom);
    const n = croix(sous(t[1], t[0]), sous(t[2], t[0])), aire = Math.hypot(...n);
    assert.ok(aire > 1e-10, nom);
    for (let i = 3; i < 6; i++) {
      assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-10, nom);
      const plat = loin || t[3].every((v, k) => v === t[4][k] && v === t[5][k]);
      assert.ok(dot(n, t[i]) / aire > (plat ? .999999 : .5), nom);
    }
  }
});
verifier('paliers strictement croissants low < medium < high, en proche comme en loin', () => {
  for (const e of A.ESSENCES) for (const loin of [false, true]) {
    const n = q => A.forme(e, loin, q).length;
    assert.ok(n('low') < n('medium'), `${e} ${loin ? 'loin' : 'proche'} low<medium`);
    assert.ok(n('medium') < n('high'), `${e} ${loin ? 'loin' : 'proche'} medium<high`);
  }
  for (const e of A.ESSENCES) for (const q of ['low', 'medium', 'high'])
    assert.ok(A.forme(e, true, q).length < A.forme(e, false, q).length, `${e} ${q} loin<proche`);
});
const sommetsA = (tri, y) => new Set(tri.flatMap(t => t.slice(0, 3))
  .filter(p => Math.abs(p[1] - y) < 1e-9).map(p => p.join(',')).values()).size;
verifier('le lointain ne retire aucun organe : mêmes pieds, mêmes cimes, organes comptés identiques', () => {
  for (const e of A.ESSENCES) for (const q of ['low', 'medium', 'high']) {
    const proche = A.forme(e, false, q), loin = A.forme(e, true, q), o = A.organes(e, q);
    assert.equal(sommetsA(proche, -.5), sommetsA(loin, -.5), `${e} ${q} pieds au sol`);
    assert.ok(sommetsA(proche, -.5) > 0, `${e} ${q} pied présent`);
    assert.equal(sommetsA(proche, .5), sommetsA(loin, .5), `${e} ${q} cimes`);
    assert.ok(sommetsA(proche, .5) > 0, `${e} ${q} cime présente`);
    assert.ok(loin.length >= o.pointes * 4, `${e} ${q} chaque organe reste triangulé au loin`);
    assert.ok(o.amas > 0 && o.pointes > o.branches, `${e} ${q} organes de base dénombrés`);
  }
});
verifier('déterminisme : deux exécutions indépendantes donnent les mêmes empreintes sha256', () => {
  const premieres = {};
  for (const [e, loin, q] of COMBOS) premieres[A.nomForme(e, loin, q)] = empreinte(A.forme(e, loin, q));
  delete require.cache[require.resolve('../src/botanique.js')];
  require('../src/botanique.js');
  const A2 = globalThis.BITUME.botanique;
  for (const [e, loin, q] of COMBOS)
    assert.equal(empreinte(A2.forme(e, loin, q)), premieres[A.nomForme(e, loin, q)], A.nomForme(e, loin, q));
});
// Dix-neuf formes : les dix-huit arbres et le tronc d'écorce de la version lointaine (TRONC_LOINTAIN), qui remplace
// au loin le cylindre à seize côtés du moteur sous la silhouette allégée.
verifier('installer enregistre les dix-huit arbres et le tronc lointain, et refuse un rendu indisponible', () => {
  assert.equal(A.installer(null), false);
  assert.equal(A.installer(undefined), false);
  assert.equal(A.installer({}), false);
  const enregistrees = new Map();
  assert.equal(A.installer({ forme: (nom, tri) => enregistrees.set(nom, tri) }), true);
  assert.equal(enregistrees.size, 27);
  assert(enregistrees.get(A.RAMURE_ALLEE).length < 720);
  const couronne = enregistrees.get(A.COURONNE_ALLEE);
  assert.equal(couronne.length, 2240);
  for (const t of couronne) {
    assert(t.slice(0, 3).every(p => p.every(x => Math.abs(x) <= .500001)));
    assert(t.slice(3).every(n => Math.abs(Math.hypot(...n) - 1) < 1e-6));
  }
  for (const [e, loin, q] of COMBOS)
    assert.equal(enregistrees.get(A.nomForme(e, loin, q)), A.forme(e, loin, q));
  assert.equal(A.TRONC_LOINTAIN, 'arbre-tronc-loin');
  assert.equal(enregistrees.get(A.TRONC_LOINTAIN), A.formeTroncLointain());
  for (const q of A.QUALITES) for (const loin of [false, true])
    assert.equal(enregistrees.get(A.nomFormeNue(loin, q)), A.formeNue(loin, q));
});

verifier('les deux triangles de chaque panneau du fût regardent vers l’extérieur', () => {
  const grille = new Map(); A.installer({ forme: (nom, tri) => grille.set(nom, tri) });
  const f = grille.get(A.RAMURE_ALLEE);
  const normale = t => croix(sous(t[1], t[0]), sous(t[2], t[0]));
  // Les trois premiers anneaux de la première branche, six panneaux par anneau.
  for (let i = 0; i < 36; i += 2) {
    const g = normale(f[i]), d = normale(f[i+1]);
    assert.ok(dot(g, d) / (Math.hypot(...g) * Math.hypot(...d)) > .95, 'une diagonale ne retourne pas la moitié du bois');
  }
  // Toute gerbe a son attache à l’intérieur du cœur convexe : aucun losange flottant à contre-jour.
  const c = grille.get(A.COURONNE_ALLEE);
  for (let groupe = 0; groupe < c.length; groupe += 56) {
    for (let j = 8; j < 56; j += 4) {
      const attache = c[groupe+j][0];
      for (let k = 0; k < 8; k++) {
        const t = c[groupe+k]; assert.ok(dot(normale(t), sous(attache, t[0])) <= 1e-12);
      }
    }
  }
});

// Formes proches figées : nombres de triangles exacts et
// empreintes des coordonnées arrondies au millionième, pour qu'un écart d'un bit d'une plateforme à l'autre ne
// compte pas. Référence 0.2.390 : fûts fermés vers l’extérieur, pointes du bois sans double face et normales lissées.
const PROCHES_HISTORIQUES = {
  'feuillu-low': [496, 'bbd144f55ffa8940ffd8fd9181019ebca2b3f23e6a79f6640598cbaf4c2bcf15'],
  'feuillu-medium': [1080, '5efef46634112fed8a41df1afe4301341bd51b6b0b2d68deb18db66a192f336d'],
  'feuillu-high': [2016, '947a7a27b18d4af098829edb87345d2fa09cc7425b8e6f257751652ca7344864'],
  'pin-low': [656, '83a67fbfa0eaf0b6b6e34e1d2fffbaa67797959104d83de6ad7ad377bc34fbca'],
  'pin-medium': [1384, '73091745c33ed2da717c77f4e61d0a0f7351d8620f325f990032686a53aa5580'],
  'pin-high': [2528, '7356e695d58cf5f84138851cc039f5f0994973c272890e6e0615bb866370fd17'],
  'conifere-low': [1168, 'c0265d4398b466e6d349ee3c43893b4937439b8a40465c812fa658517a0a704d'],
  'conifere-medium': [2640, '4326bcb06cbc47a5d5fbda57b0825a11689ca281e1acd0a498dec0424f105e94'],
  'conifere-high': [4960, '8fd0c4249ed0944cf93e395d135927911b383d6e9be882d8e068b4cdedf3bce6'],
};
const arrondi = tri => tri.map(t => t.map(p => p.map(v => Math.round(v * 1e6) / 1e6)));
verifier('formes proches figées (triangles et empreintes arrondies)', () => {
  for (const e of A.ESSENCES) for (const q of ['low', 'medium', 'high']) {
    const [n, sha] = PROCHES_HISTORIQUES[e + '-' + q], tri = A.forme(e, false, q);
    assert.equal(tri.length, n, `${e} ${q} : nombre de triangles proches`);
    assert.equal(empreinte(arrondi(tri)), sha, `${e} ${q} : géométrie proche modifiée`);
  }
});
verifier('silhouette lointaine tenue dans la boîte de la forme proche', () => {
  for (const e of A.ESSENCES) for (const q of ['low', 'medium', 'high']) {
    const boite = tri => {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const t of tri) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], t[i][k]); max[k] = Math.max(max[k], t[i][k]);
      }
      return { min, max };
    };
    const p = boite(A.forme(e, false, q)), l = boite(A.forme(e, true, q));
    for (let k = 0; k < 3; k++) {
      assert.ok(l.min[k] >= p.min[k] - 1e-12 && l.max[k] <= p.max[k] + 1e-12, `${e} ${q} axe ${k} hors de la boîte proche`);
    }
    // Même hauteur à la bascule : la cime et le pied tombent aux mêmes ordonnées que la forme proche.
    assert.equal(l.min[1], p.min[1], `${e} ${q} pied`);
    assert.equal(l.max[1], p.max[1], `${e} ${q} cime`);
  }
});
verifier('silhouette lointaine : volume organique fermé sans faces doubles redondantes', () => {
  const cle = (a, b, c) => JSON.stringify([a, b, c]);
  for (const e of A.ESSENCES) for (const q of ['low', 'medium', 'high']) {
    const loin = A.forme(e, true, q), faces = new Set(loin.map(t => cle(t[0], t[1], t[2])));
    // Couronnes volumétriques fermées (feuillu, pin parasol bombé, conifère) : aucune face double redondante.
    const doubles = loin.filter(t => faces.has(cle(t[0], t[2], t[1]))).length / 2;
    assert.equal(doubles, 0, `${e} ${q} : faces doubles`);
  }
});
verifier('silhouette lointaine au moins 2,5 fois plus légère que la forme proche en Moyenne et en Fine', () => {
  for (const e of A.ESSENCES) for (const q of ['medium', 'high']) {
    const proche = A.forme(e, false, q).length, loin = A.forme(e, true, q).length;
    assert.ok(loin * 2.5 <= proche, `${e} ${q} : ${loin} triangles au loin pour ${proche} de près`);
  }
  assert.ok(Object.isFrozen(A.SILHOUETTE) && Object.isFrozen(A.SILHOUETTE.fut));
});
// Silhouette figée pour les modèles organiques 0.2.88 : quatre faces par branche, huit rayons par couronne de pin.
const LOINTAINES_MESUREES = { feuillu: [144, 212, 296], pin: [286, 454, 670], conifere: [410, 738, 1158] };
verifier('silhouette lointaine figée : quatre faces par branche, huit rayons par plateau, triangles mesurés', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(A.SILHOUETTE)), { fut: { feuillu: 2, pin: 4, conifere: 2 }, facesBranche: 4, rayonsPlateau: 8 });
  for (const e of A.ESSENCES) ['low', 'medium', 'high'].forEach((q, i) =>
    assert.equal(A.forme(e, true, q).length, LOINTAINES_MESUREES[e][i], `${e} ${q} : triangles de la silhouette`));
});
verifier('tronc lointain : prisme à six faces sans fonds, normales lisses horizontales, dans le cylindre unité', () => {
  const t = A.formeTroncLointain();
  assert.equal(t, A.formeTroncLointain(), 'mémoïsé');
  assert.equal(t.length, 12);
  for (const tri of t) {
    assert.equal(tri.length, 6);
    for (let i = 0; i < 3; i++) {
      const [x, y, z] = tri[i];
      assert.ok(Math.abs(Math.hypot(x, z) - .5) < 1e-12 && Math.abs(Math.abs(y) - .5) < 1e-12, 'sommet sur le bord du cylindre unité');
      const n = tri[3 + i];
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-12 && n[1] === 0, 'normale unitaire horizontale');
      // Lisse : la normale d'un sommet est la direction radiale de ce sommet, partagée par ses deux faces.
      assert.ok(Math.abs(n[0] - x / .5) < 1e-12 && Math.abs(n[2] - z / .5) < 1e-12, 'normale radiale');
    }
    // Sens direct vu de l'extérieur : la face regarde du côté de ses normales (le moteur retire les faces arrière).
    const f = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
    const centre = [0, 1, 2].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3);
    assert.ok(f[0] * centre[0] + f[2] * centre[2] > 0, 'face tournée vers l\'extérieur');
  }
});
verifier('matières du moteur : écorce 26 (fibrousBark), feuillage 27 (botanicalFoliage)', () => {
  assert.equal(A.matiere('ecorce'), 26);
  assert.equal(A.matiere('feuillage'), 27);
});
console.log(JSON.stringify({ controles, comptes }, null, 2));
