// Mission 38 : contrat, géométrie et indépendance du générateur de paillote.
// Exécution autonome : node verifications/poste-paillote.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/paillote.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const materiaux = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const familles = ['pilotis', 'plancher', 'palmes', 'hamac', 'lanternes'];
const soustraire = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const triangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);

function charger() {
  const math = Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math));
  Object.defineProperty(math, 'random', { value() { throw new Error('Math.random interdit'); } });
  Object.freeze(math);
  const temoin = Object.freeze({ conserve: true });
  const autre = Object.freeze({ autreModule: true });
  const poste = { temoin };
  const bitume = { poste, autre };
  const environnement = { BITUME: bitume };
  Object.defineProperty(environnement, 'Math', { value: math, enumerable: true });
  // Ces accès lèvent immédiatement, même si le code tentait de les masquer
  // derrière une valeur de repli ; aucun service externe n'est nécessaire.
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require', 'process', 'performance']) {
    Object.defineProperty(environnement, nom, { get() { throw new Error(`Accès externe interdit : ${nom}`); } });
  }
  class HorlogeInterdite {
    constructor() { throw new Error('Horloge non déterministe'); }
    static now() { throw new Error('Horloge non déterministe'); }
  }
  environnement.Date = HorlogeInterdite;
  const contexte = vm.createContext(environnement, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, contexte, { filename: fichier.pathname, timeout: 10000 });
  return { contexte, bitume, poste, temoin, autre, creer: contexte.BITUME?.poste?.paillote?.creer };
}

function boite(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], tri[i][k]);
      max[k] = Math.max(max[k], tri[i][k]);
    }
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}

function verifierVolumesFermes(pieces) {
  // Soudure géométrique à 10⁻⁸ m, tous matériaux confondus : une coque peut
  // être partagée entre plusieurs pièces sans devenir une surface ouverte.
  const faces = pieces.flatMap(p => p.tri.map((tri, i) => ({ tri, nom: `${p.nom}, triangle ${i}` })));
  const sommets = new Map(), aretes = new Map();
  const parents = faces.map((_, i) => i);
  const cle = p => p.map(v => Math.round(v * 1e8)).join(',');
  function racine(i) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  }
  for (let i = 0; i < faces.length; i++) {
    const ids = faces[i].tri.slice(0, 3).map(p => {
      const position = cle(p);
      if (!sommets.has(position)) sommets.set(position, sommets.size);
      return sommets.get(position);
    });
    for (let j = 0; j < 3; j++) {
      const a = ids[j], b = ids[(j + 1) % 3];
      assert.notEqual(a, b, `${faces[i].nom} : arête écrasée après soudure`);
      const k = `${Math.min(a, b)}:${Math.max(a, b)}`;
      if (!aretes.has(k)) aretes.set(k, []);
      aretes.get(k).push({ face: i, sens: a < b ? 1 : -1 });
    }
  }
  for (const [k, adjacentes] of aretes) {
    assert.equal(adjacentes.length, 2, `arête ${k} : ${adjacentes.length} faces au lieu de deux`);
    const [a, b] = adjacentes;
    assert.equal(a.sens + b.sens, 0, `arête ${k} : faces orientées dans le même sens`);
    parents[racine(a.face)] = racine(b.face);
  }
  const composants = new Map();
  for (let i = 0; i < faces.length; i++) {
    const r = racine(i), face = faces[i];
    if (!composants.has(r)) composants.set(r, { origine: face.tri[0], volume: 0, nom: face.nom });
    const c = composants.get(r);
    const [a, b, d] = face.tri.slice(0, 3).map(p => soustraire(p, c.origine));
    // Origine locale à chaque composant pour ne pas soustraire de grands
    // volumes presque égaux sur les cordages et les détails fins du bois.
    c.volume += scalaire(a, croix(b, d)) / 6;
  }
  assert.ok(composants.size > 0);
  for (const c of composants.values()) {
    assert.ok(Number.isFinite(c.volume) && c.volume > 0, `${c.nom} : coque retournée ou plate, volume ${c.volume}`);
  }
  return composants.size;
}

const module = charger();
assert.equal(typeof module.creer, 'function', 'BITUME.poste.paillote.creer doit être disponible');
const modeles = [0, 1].map(niveau => module.creer(Object.freeze({ niveau })));

test('chargement autonome et conservation des autres modules BITUME', () => {
  assert.equal(module.contexte.BITUME, module.bitume);
  assert.equal(module.bitume.poste, module.poste);
  assert.equal(module.bitume.poste.temoin, module.temoin);
  assert.equal(module.bitume.autre, module.autre);
  assert.deepEqual(Object.keys(module.poste).sort(), ['paillote', 'temoin']);
  const vide = vm.createContext({});
  vm.runInContext(source, vide, { timeout: 10000 });
  assert.equal(typeof vide.BITUME?.poste?.paillote?.creer, 'function', 'création du namespace absent');
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];
  test(`niveau ${niveau} : format, matériaux, couleurs et familles de pièces`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const p of pieces) {
      assert.equal(typeof p.nom, 'string');
      assert.match(p.nom, /^poste-paillote-[a-z0-9-]+$/);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`);
      noms.add(p.nom);
      assert.equal(p.groupe, 'paillote', p.nom);
      assert.ok(materiaux.has(p.mat), `${p.nom} : matière ${p.mat}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3, `${p.nom} : RGB linéaire`);
      for (const c of p.couleur) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, `${p.nom} : couleur hors [0, 1]`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `${p.nom} : maillage vide`);
      for (const t of p.tri) {
        assert.ok(Array.isArray(t) && t.length === 6, `${p.nom} : triangle = trois positions et trois normales`);
        for (const v of t) {
          assert.ok(Array.isArray(v) && v.length === 3, `${p.nom} : vecteur à trois composantes`);
          assert.ok(v.every(Number.isFinite), `${p.nom} : NaN, infini ou composante non numérique`);
        }
      }
    }
    for (const famille of familles) {
      assert.ok(pieces.some(p => p.nom.startsWith(`poste-paillote-${famille}-`)), `${famille} absent au niveau ${niveau}`);
    }
  });

  test(`niveau ${niveau} : triangles non dégénérés, normales unitaires et orientées`, () => {
    let normalesLissees = 0;
    for (const p of pieces) for (let i = 0; i < p.tri.length; i++) {
      const t = p.tri[i], etiquette = `${p.nom}, triangle ${i}`;
      const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(Number.isFinite(aireDouble) && aireDouble > 1e-12, `${etiquette} : triangle dégénéré`);
      for (let k = 3; k < 6; k++) {
        assert.ok(Math.abs(Math.hypot(...t[k]) - 1) < 1e-6, `${etiquette} : normale non unitaire`);
        const alignement = scalaire(face, t[k]) / aireDouble;
        assert.ok(alignement > 1e-8, `${etiquette} : normale opposée à la face`);
        if (alignement < .999) normalesLissees++;
      }
    }
    assert.ok(normalesLissees > 0, 'les éléments courbes doivent porter des normales lissées');
  });

  test(`niveau ${niveau} : coques fermées et faces tournées vers l’extérieur`, t => {
    const nombre = verifierVolumesFermes(pieces);
    t.diagnostic(`${nombre} composants fermés, chacun de volume signé positif.`);
  });

  test(`niveau ${niveau} : budget et encombrement de six mètres par cinq`, () => {
    const nombre = triangles(pieces), limite = niveau === 0 ? 9000 : 900;
    assert.ok(nombre > 0 && nombre <= limite, `${nombre} triangles pour un budget de ${limite}`);
    const b = boite(pieces);
    assert.ok(Math.abs(b.taille[0] - 6) <= .08, `longueur x : ${b.taille[0]} m`);
    assert.ok(Math.abs(b.taille[2] - 5) <= .08, `largeur z : ${b.taille[2]} m`);
    assert.ok(Math.abs(b.min[1]) < 1e-8, `contact au sol : y=${b.min[1]}`);
    assert.ok(b.max[1] >= 3.6 && b.max[1] <= 4.7, `hauteur : ${b.max[1]} m`);
    for (const famille of ['pilotis', 'plancher', 'hamac', 'lanternes']) {
      const f = boite(pieces.filter(p => p.nom.startsWith(`poste-paillote-${famille}-`)));
      assert.ok(f.taille.every(v => Number.isFinite(v) && v > 0), `${famille} doit avoir un volume spatial`);
    }
  });
}

test('le niveau lointain conserve l’emprise et les éléments caractéristiques', () => {
  const proche = boite(modeles[0]), lointain = boite(modeles[1]);
  assert.ok(triangles(modeles[1]) < triangles(modeles[0]), 'le niveau 1 doit réduire le coût');
  for (const extremite of ['min', 'max']) for (let k = 0; k < 3; k++) {
    assert.ok(Math.abs(proche[extremite][k] - lointain[extremite][k]) <= .12,
      `${extremite}, axe ${k} : changement de silhouette entre niveaux`);
  }
  for (const famille of familles) {
    const a = boite(modeles[0].filter(p => p.nom.startsWith(`poste-paillote-${famille}-`)));
    const b = boite(modeles[1].filter(p => p.nom.startsWith(`poste-paillote-${famille}-`)));
    for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(a.min[k] - b.min[k]) <= .25 && Math.abs(a.max[k] - b.max[k]) <= .25,
        `${famille}, axe ${k} : élément déplacé ou amputé au niveau 1`);
    }
  }
});

test('déterminisme répété, entre niveaux et dans une VM neuve', () => {
  const neuf = charger();
  for (const niveau of [0, 1]) {
    const attendue = empreinte(modeles[niveau]);
    module.creer({ niveau: 1 - niveau });
    assert.equal(empreinte(module.creer({ niveau })), attendue);
    assert.equal(empreinte(module.creer({ niveau })), attendue);
    assert.equal(empreinte(neuf.creer({ niveau })), attendue);
  }
});

test('options immuables et aucun tableau partagé entre deux appels', () => {
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ niveau, temoin: Object.freeze({ garde: true }) });
    const avant = JSON.stringify(options);
    const a = module.creer(options), b = module.creer(options);
    const intacte = empreinte(b);
    assert.equal(JSON.stringify(options), avant);
    assert.notEqual(a, b);
    assert.notEqual(a[0], b[0]);
    assert.notEqual(a[0].tri, b[0].tri);
    a[0].couleur[0] = .987654321;
    a[0].tri[0][0][0] += 12;
    a[0].tri[0][3][0] += 2;
    a[0].tri.pop();
    assert.equal(empreinte(b), intacte, 'modifier un résultat ne doit pas altérer un autre résultat');
    assert.equal(empreinte(module.creer(options)), intacte, 'modifier un résultat ne doit pas altérer un appel futur');
  }
});

test('niveau 0 par défaut, options nulles et valeurs de niveau non reconnues', () => {
  const attendue = empreinte(modeles[0]);
  for (const options of [undefined, null, {}, { niveau: undefined }, { niveau: -1 }, { niveau: 2 }, { niveau: NaN }, { niveau: '1' }]) {
    assert.equal(empreinte(module.creer(options)), attendue);
  }
});

test('compte rendu des budgets', t => {
  t.diagnostic(`Paillote : niveau 0 ${triangles(modeles[0])}/9000 ; niveau 1 ${triangles(modeles[1])}/900 triangles.`);
});
