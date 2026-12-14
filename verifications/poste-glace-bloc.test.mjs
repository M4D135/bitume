import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/glace-bloc.js', import.meta.url), 'utf8');
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const GRAINES = [0, 1, 39, -2147483648, 0xffffffff];
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const produit = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const serialiser = pieces => JSON.stringify(pieces);

function charger(preexistant = false) {
  const temoin = Object.freeze({ intact: true });
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value() { throw new Error('Hasard global interdit'); } });
  Object.freeze(maths);
  const bac = { Math: maths };
  if (preexistant) bac.BITUME = { temoin, poste: { temoin } };
  for (const nom of ['window', 'document', 'navigator', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Image', 'OffscreenCanvas', 'require', 'process', 'Date', 'setTimeout', 'requestAnimationFrame']) {
    Object.defineProperty(bac, nom, { get() { throw new Error(`Dépendance interdite : ${nom}`); } });
  }
  vm.createContext(bac);
  vm.runInContext(source, bac, { filename: 'src/poste/glace-bloc.js', timeout: 1000 });
  return { bac, temoin, creer: bac.BITUME.poste['glace-bloc'].creer };
}

function controler(pieces, budget) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'des pièces sont produites');
  const noms = new Set();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0, normalesLissees = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-glace-bloc-.+/);
    assert.ok(!noms.has(piece.nom), `nom unique : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'glace-bloc');
    assert.ok(MATIERES.has(piece.mat), `matière autorisée : ${piece.mat}`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'couleur RGB linéaire bornée');
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} n'est pas vide`);
    triangles += piece.tri.length;
    for (const t of piece.tri) {
      assert.equal(t.length, 6, 'trois positions et trois normales par triangle');
      for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), 'vecteur fini, sans NaN');
      const face = croiser(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${piece.nom} : triangle non dégénéré`);
      for (let i = 0; i < 3; i++) {
        for (let axe = 0; axe < 3; axe++) {
          min[axe] = Math.min(min[axe], t[i][axe]);
          max[axe] = Math.max(max[axe], t[i][axe]);
        }
        const n = t[i + 3];
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, `${piece.nom} : normale unitaire`);
        assert.ok(produit(face, n) / aireDouble > 1e-6, `${piece.nom} : normale du côté extérieur de la face`);
      }
      if (produit(t[3], t[4]) < 1 - 1e-8 || produit(t[4], t[5]) < 1 - 1e-8) normalesLissees++;
    }
  }
  assert.ok(triangles <= budget, `${triangles} triangles pour un budget de ${budget}`);
  assert.ok(Math.abs(min[1]) < 1e-8, `contact au sol y=0, minimum ${min[1]}`);
  assert.ok(max[1] >= 1 - 1e-8 && max[1] <= 3 + 1e-8, `hauteur de 1 à 3 m : ${max[1]}`);
  for (const axe of [0, 2]) assert.ok(max[axe] - min[axe] > .05 && max[axe] - min[axe] <= 3 + 1e-8, `emprise de l'axe ${axe} : ${max[axe] - min[axe]} m`);
  return { triangles, normalesLissees, min, max };
}

// Les couleurs peuvent partitionner un même solide : on soude les positions
// entre toutes les pièces, sans imposer de fermeture par matière.
function controlerVolumes(pieces) {
  const faces = pieces.flatMap(p => p.tri);
  const indices = new Map(), aretes = new Map();
  const parents = faces.map((_, i) => i);
  const racine = i => {
    while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; }
    return i;
  };
  const sommet = p => {
    const cle = p.map(v => Math.round(v * 1e8)).join(',');
    if (!indices.has(cle)) indices.set(cle, indices.size);
    return indices.get(cle);
  };
  faces.forEach((face, i) => {
    const ids = face.slice(0, 3).map(sommet);
    for (let k = 0; k < 3; k++) {
      const a = ids[k], b = ids[(k + 1) % 3];
      assert.notEqual(a, b, 'arête de longueur non nulle');
      const cle = a < b ? `${a}/${b}` : `${b}/${a}`;
      if (!aretes.has(cle)) aretes.set(cle, []);
      aretes.get(cle).push({ face: i, sens: a < b ? 1 : -1 });
    }
  });
  for (const [cle, usages] of aretes) {
    assert.equal(usages.length, 2, `arête ${cle} : deux faces ferment le volume`);
    assert.equal(usages[0].sens + usages[1].sens, 0, `arête ${cle} : enroulements opposés`);
    parents[racine(usages[1].face)] = racine(usages[0].face);
  }
  const volumes = new Map();
  faces.forEach((f, i) => {
    const r = racine(i);
    if (!volumes.has(r)) volumes.set(r, { volume: 0, minY: Infinity });
    const solide = volumes.get(r);
    solide.volume += produit(f[0], croiser(f[1], f[2])) / 6;
    for (const p of f.slice(0, 3)) solide.minY = Math.min(solide.minY, p[1]);
  });
  for (const { volume } of volumes.values()) assert.ok(volume > 1e-12, `solide orienté vers l'extérieur, volume signé ${volume}`);
  return [...volumes.values()];
}

test('enregistrement autonome et préservation du registre BITUME existant', () => {
  const { bac, temoin, creer } = charger(true);
  assert.equal(typeof creer, 'function');
  assert.equal(bac.BITUME.temoin, temoin);
  assert.equal(bac.BITUME.poste.temoin, temoin);
  assert.deepEqual(Object.keys(bac.BITUME.poste).sort(), ['glace-bloc', 'temoin']);
  controler(creer(), 2600);
});

for (let type = 0; type < 4; type++) {
  for (let niveau = 0; niveau <= 1; niveau++) {
    test(`type ${type}, niveau ${niveau} : nombres finis, normales, cotes et budget pour cinq graines`, () => {
      const { creer } = charger();
      for (const graine of GRAINES) {
        const mesure = controler(creer(Object.freeze({ graine, type, niveau })), niveau ? 260 : 2600);
        if (!niveau) assert.ok(mesure.normalesLissees > 0, 'le détail proche contient des normales interpolées');
      }
    });
  }
}

test('plaques, arêtes et neige forment des solides fermés orientés vers l’extérieur', () => {
  const { creer } = charger();
  for (let type = 0; type < 4; type++) for (let niveau = 0; niveau <= 1; niveau++) {
    for (const graine of [0, 39]) controlerVolumes(creer({ graine, type, niveau }));
  }
});

test('déterminisme exact, indépendant des autres appels et du contexte JavaScript', () => {
  const a = charger(), b = charger();
  for (let type = 0; type < 4; type++) for (let niveau = 0; niveau <= 1; niveau++) {
    const options = Object.freeze({ graine: 0xffffffff, type, niveau });
    const avant = serialiser(a.creer(options));
    a.creer({ graine: 963, type: (type + 1) % 4, niveau: 1 - niveau });
    assert.equal(serialiser(a.creer(options)), avant);
    assert.equal(serialiser(b.creer(options)), avant);
  }
});

test('graine et type changent la géométrie ; le niveau 1 réduit réellement le détail', () => {
  const { creer } = charger();
  const geometrie = pieces => JSON.stringify(pieces.flatMap(p => p.tri.map(t => t.slice(0, 3))));
  for (let niveau = 0; niveau <= 1; niveau++) {
    const types = new Set();
    for (let type = 0; type < 4; type++) {
      const a = creer({ graine: 39, type, niveau }), b = creer({ graine: 40, type, niveau });
      assert.notEqual(geometrie(a), geometrie(b), 'la graine agit sur les positions');
      types.add(geometrie(a));
    }
    assert.equal(types.size, 4, 'quatre formes distinctes');
  }
  for (let type = 0; type < 4; type++) {
    const a = controler(creer({ graine: 39, type, niveau: 0 }), 2600);
    const b = controler(creer({ graine: 39, type, niveau: 1 }), 260);
    assert.ok(b.triangles < a.triangles, 'le niveau lointain est moins coûteux');
  }
});

test('chaque poche de neige reste appuyée sur le sol aux deux niveaux', () => {
  const { creer } = charger();
  for (const graine of [0, 39, 0xffffffff]) for (let type = 0; type < 4; type++) for (let niveau = 0; niveau <= 1; niveau++) {
    const neige = creer({ graine, type, niveau }).filter(p => /^poste-glace-bloc-neige(?:-|$)/.test(p.nom));
    assert.ok(neige.length > 0, 'la neige est conservée au niveau lointain');
    for (const solide of controlerVolumes(neige)) {
      assert.ok(Math.abs(solide.minY) < 1e-8, `neige ancrée à y=0, type ${type}, niveau ${niveau}, graine ${graine} : ${solide.minY}`);
    }
  }
});

test('les grandes plaques gardent leurs ancrages quand le détail change', () => {
  const { creer } = charger();
  function reperes(pieces) {
    const points = new Map();
    for (const p of pieces.filter(p => /^poste-glace-bloc-glace-/.test(p.nom))) for (const t of p.tri) {
      const face = croiser(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face), normale = face.map(v => v / aireDouble);
      for (const position of t.slice(0, 3)) {
        const cle = position.map(v => v.toFixed(10)).join(',');
        if (!points.has(cle)) points.set(cle, { position, normale, faces: 0, aire: 0, plan: true });
        const point = points.get(cle);
        point.faces++;
        point.aire += aireDouble / 2;
        point.plan &&= produit(point.normale, normale) > 1 - 1e-10;
      }
    }
    // Moyeu d'une face plane, à l'écart de ses biseaux : ni sa position,
    // ni le nombre de plaques, ni les couleurs précises ne sont figés ici.
    return [...points.values()].filter(p => p.plan && p.faces >= 6 && p.aire > .05).map(p => p.position);
  }
  for (const graine of [0, 39, 0xffffffff]) for (let type = 0; type < 4; type++) {
    const proche = reperes(creer({ graine, type, niveau: 0 }));
    const loin = reperes(creer({ graine, type, niveau: 1 }));
    assert.ok(loin.length >= 2 && proche.length >= loin.length, 'plusieurs ancrages de grandes faces sont contrôlés');
    for (const p of loin) {
      const ecart = Math.min(...proche.map(q => Math.hypot(...soustraire(p, q))));
      assert.ok(ecart < 1e-7, `ancrage conservé, type ${type}, graine ${graine} : déplacement ${ecart} m`);
    }
  }
});

test('les résultats et options ne partagent pas d’état mutable entre créations', () => {
  const { creer } = charger();
  const options = Object.freeze({ graine: 39, type: 2, niveau: 0 });
  const a = creer(options), b = creer(options), attendu = serialiser(b);
  assert.notEqual(a, b);
  a[0].couleur[0] = 123;
  a[0].tri[0][0][0] = 456;
  a[0].tri[0][3][0] = 789;
  a[0].tri.pop();
  a.pop();
  assert.equal(serialiser(b), attendu, 'un résultat conservé est indépendant');
  assert.equal(serialiser(creer(options)), attendu, 'une création ultérieure est indépendante');
});

test('options absentes ou hors domaine : sortie finie, bornée et déterministe', () => {
  const { creer } = charger();
  for (const options of [undefined, null, {},
    { graine: NaN, type: NaN, niveau: NaN },
    { graine: Infinity, type: Infinity, niveau: Infinity },
    { graine: -Infinity, type: -99, niveau: -99 },
    { graine: 'baikal', type: 99, niveau: 99 },
    { graine: 4294967303.5, type: 2.8, niveau: 1 }
  ]) {
    if (options) Object.freeze(options);
    const a = creer(options);
    controler(a, options?.niveau === 1 ? 260 : 2600);
    assert.equal(serialiser(a), serialiser(creer(options)));
  }
  assert.equal(serialiser(creer()), serialiser(creer({})), 'les valeurs par défaut sont stables');
});
