// Mission 27 : géométrie autonome de jante, en mètres, deux largeurs et deux niveaux.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/jante.js', import.meta.url), 'utf8');
const RAYON = .170, EPS = 1e-9;
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);

function charger() {
  const sentinelle = Object.freeze({conserver: true});
  const B = {sentinelle, poste: {existant: sentinelle}};
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', {value() { throw new Error('Hasard interdit'); }});
  const contexte = vm.createContext({
    BITUME: B, Math: maths, Date: undefined, performance: undefined, crypto: undefined,
    require: undefined, process: undefined, fetch: undefined, document: undefined,
    window: undefined, XMLHttpRequest: undefined, WebSocket: undefined, Image: undefined,
    Worker: undefined, setTimeout: undefined, setInterval: undefined
  }, {codeGeneration: {strings: false, wasm: false}});
  const clesGlobales = Object.keys(contexte).sort();
  vm.runInContext(source, contexte, {filename: 'src/poste/jante.js', timeout: 2000});
  assert.deepEqual(Object.keys(contexte).sort(), clesGlobales, 'pollution du contexte global');
  assert.deepEqual(Object.keys(B).sort(), ['poste', 'sentinelle']);
  assert.deepEqual(Object.keys(B.poste).sort(), ['existant', 'jante']);
  assert.strictEqual(B.sentinelle, sentinelle);
  assert.strictEqual(B.poste.existant, sentinelle);
  assert.equal(typeof B.poste.jante.creer, 'function');
  return B.poste.jante;
}

const jante = charger();
const variantes = [];
for (const type of ['avant', 'arriere']) for (const niveau of [0, 1]) {
  const options = Object.freeze({type, niveau});
  const pieces = jante.creer(options);
  variantes.push({type, niveau, options, pieces, largeur: type === 'arriere' ? .40 : .28});
}
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const triangles = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const proche = (a, b, message) => assert(Math.abs(a - b) <= EPS, `${message} : ${a}, attendu ${b}`);

// Premier contact d'un rayon lancé depuis l'air : il doit voir une face sortante.
// Cela distingue une vraie orientation extérieure de normales inversées avec les faces.
function premierImpact(pieces, origine, direction) {
  let distance = Infinity, face = null;
  for (const piece of pieces) for (const t of piece.tri) {
    const e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]);
    const h = cross(direction, e2), determinant = dot(e1, h);
    if (Math.abs(determinant) < 1e-14) continue;
    const s = sub(origine, t[0]), u = dot(s, h) / determinant;
    if (u < -EPS || u > 1 + EPS) continue;
    const q = cross(s, e1), v = dot(direction, q) / determinant;
    if (v < -EPS || u + v > 1 + EPS) continue;
    const d = dot(e2, q) / determinant;
    if (d > EPS && d < distance) {
      distance = d;
      face = cross(e1, e2);
    }
  }
  return face;
}

test('jante : module isolé, sans dépendance, ressource extérieure ni source de hasard', () => {
  assert(!/\bMath\s*\.\s*random\s*\(/.test(source), 'Math.random interdit');
  assert(!/\b(?:require|import)\s*(?:\(|['"{*])/.test(source), 'import de dépendance interdit');
  assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|Image|Worker|OffscreenCanvas)\s*\(/.test(source), 'ressource extérieure interdite');
  assert(!/\b(?:document|window)\s*[.[]/.test(source), 'DOM interdit');
  const contexte = vm.createContext({});
  vm.runInContext(source, contexte, {timeout: 2000});
  assert.deepEqual(Object.keys(contexte), ['BITUME'], 'seul BITUME est créé');
  assert.equal(typeof contexte.BITUME.poste.jante.creer, 'function', 'initialisation sans BITUME préexistant');
});

for (const {type, niveau, options, pieces, largeur} of variantes) {
  const nom = `jante ${type}, niveau ${niveau}`;

  test(`${nom} : contrat des pièces, couleurs linéaires, matières et budget`, () => {
    assert(Array.isArray(pieces) && pieces.length > 0, 'liste de pièces vide');
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-jante-.+$/);
      assert(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'jante');
      assert(MATIERES.has(piece.mat), `matière inconnue : ${piece.mat}`);
      assert(Array.isArray(piece.couleur) && piece.couleur.length === 3, 'couleur RGB unique par pièce');
      assert(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'couleur linéaire hors de [0, 1]');
      assert(Array.isArray(piece.tri) && piece.tri.length > 0, `maillage vide : ${piece.nom}`);
    }
    const compte = triangles(pieces), budget = niveau === 0 ? 8000 : 900;
    assert(compte > 0 && compte <= budget, `${compte} triangles, budget ${budget}`);
  });

  test(`${nom} : valeurs finies, normales unitaires et faces orientées`, () => {
    for (const piece of pieces) for (let i = 0; i < piece.tri.length; i++) {
      const t = piece.tri[i], repere = `${piece.nom}, triangle ${i}`;
      assert(Array.isArray(t) && t.length === 6, `format [A,B,C,nA,nB,nC] : ${repere}`);
      for (const v of t) {
        assert(Array.isArray(v) && v.length === 3, `vecteur 3D : ${repere}`);
        assert(v.every(Number.isFinite), `NaN/Infini : ${repere}`);
      }
      const face = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert(aireDouble > 1e-16, `triangle dégénéré : ${repere}`);
      const normaleFace = face.map(v => v / aireDouble);
      let accord = 0;
      for (const n of t.slice(3)) {
        assert(Math.abs(Math.hypot(...n) - 1) < 1e-8, `normale non unitaire : ${repere}`);
        const alignement = dot(normaleFace, n);
        assert(alignement >= -1e-9, `normale opposée au triangle : ${repere}`);
        accord += alignement;
      }
      assert(accord > 1e-7, `normales tangentes à la face : ${repere}`);
    }
  });

  test(`${nom} : surfaces fermées, sans bord libre ni couture inversée`, () => {
    // Les coutures de matières et tours trigonométriques sont soudés à 1 nm.
    const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
    const aretes = new Map();
    for (const piece of pieces) for (const t of piece.tri) for (let k = 0; k < 3; k++) {
      const a = cle(t[k]), b = cle(t[(k + 1) % 3]);
      const id = a < b ? a + '|' + b : b + '|' + a;
      const arete = aretes.get(id) || {faces: 0, sens: 0};
      arete.faces++;
      arete.sens += a < b ? 1 : -1;
      aretes.set(id, arete);
    }
    for (const [id, arete] of aretes) {
      assert.equal(arete.faces, 2, `bord libre ou surchargé : ${id}`);
      assert.equal(arete.sens, 0, `couture inversée : ${id}`);
    }
  });

  test(`${nom} : rayon 170 mm, sol y=0 et largeur ${largeur * 1000} mm`, () => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let rayonMax = 0;
    for (const piece of pieces) for (const t of piece.tri) for (const p of t.slice(0, 3)) {
      const rayon = Math.hypot(p[0], p[1] - RAYON);
      assert(rayon <= RAYON + EPS, `dépassement radial : ${piece.nom}, ${rayon}`);
      rayonMax = Math.max(rayonMax, rayon);
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], p[k]);
        max[k] = Math.max(max[k], p[k]);
      }
    }
    proche(rayonMax, RAYON, 'rayon extérieur');
    proche(min[0], -RAYON, 'x minimum');
    proche(max[0], RAYON, 'x maximum');
    proche(min[1], 0, 'contact au sol');
    proche(max[1], 2 * RAYON, 'hauteur');
    proche(min[2], -largeur / 2, 'extrémité intérieure z');
    proche(max[2], largeur / 2, 'extrémité extérieure z');
    proche(max[2] - min[2], largeur, 'largeur totale');
  });

  test(`${nom} : le premier contact depuis l’extérieur présente une face sortante`, () => {
    function verifier(origine, direction, obligatoire) {
      const face = premierImpact(pieces, origine, direction);
      if (obligatoire) assert(face, 'barillet non rencontré depuis l’extérieur');
      if (face) assert(dot(face, direction) < 0, `face retournée depuis ${origine}`);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i + .173) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
      verifier([.24 * c, RAYON + .24 * s, ((i % 3) - 1) * largeur * .28], [-c, -s, 0], true);
    }
    for (const cote of [-1, 1]) for (const r of [.012, .060, .120, .155]) for (let i = 0; i < 3; i++) {
      const a = .217 + i * 2.071;
      verifier([r * Math.cos(a), RAYON + r * Math.sin(a), cote * (largeur / 2 + .10)], [0, 0, -cote], false);
    }
  });

  test(`${nom} : les six perçages du moyeu et l’alésage central sont traversants`, () => {
    const origine = (x, y) => [x, RAYON + y, largeur / 2 + .10];
    const direction = [0, 0, -1];
    assert.equal(premierImpact(pieces, origine(0, 0), direction), null, 'alésage central bouché');
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
      // Une petite section libre autour de chaque centre, pas un simple point vide.
      for (const decalage of [-.001, 0, .001]) {
        const x = .0298 * c - decalage * s, y = .0298 * s + decalage * c;
        assert.equal(premierImpact(pieces, origine(x, y), direction), null, `perçage ${k} obstrué`);
      }
      const x = .0298 * c - .007 * s, y = .0298 * s + .007 * c;
      assert(premierImpact(pieces, origine(x, y), direction), `matière absente autour du perçage ${k}`);
    }
  });

  test(`${nom} : seize espaces ouverts séparent les rayons, sans disque de fond`, () => {
    const direction = [0, 0, -1], r = .095;
    const impact = a => premierImpact(pieces,
      [r * Math.cos(a), RAYON + r * Math.sin(a), largeur / 2 + .10], direction);
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8;
      assert.equal(impact(a), null, `espace ${k} bouché entre les rayons`);
      // La recherche tolère la légère courbure du rayon fin et son LOD rectiligne.
      assert([0, .04, -.04].some(decalage => impact(a + Math.PI / 16 + decalage)), `rayon ${k} manquant`);
    }
  });

  test(`${nom} : déterminisme, options intactes et géométrie indépendante des appels`, () => {
    const empreinte = JSON.stringify(pieces);
    assert.equal(JSON.stringify(jante.creer(options)), empreinte, 'deux appels identiques');
    assert.equal(JSON.stringify(charger().creer(options)), empreinte, 'deux contextes indépendants');
    assert.deepEqual(options, {type, niveau}, 'options modifiées');
    const copie = jante.creer(options);
    copie[0].tri[0][0][0] += 1;
    copie[0].couleur[0] = -1;
    assert.equal(JSON.stringify(jante.creer(options)), empreinte, 'cache mutable partagé entre appels');
    assert.equal(JSON.stringify(pieces), empreinte, 'un appel a altéré le précédent');
  });
}

test('jante : la valeur par défaut est la jante avant au niveau 0', () => {
  assert.equal(JSON.stringify(jante.creer()), JSON.stringify(jante.creer({type: 'avant', niveau: 0})));
});

test('jante : les niveaux allégés conservent les cotes avec moins de triangles', () => {
  for (const type of ['avant', 'arriere']) {
    const fin = variantes.find(v => v.type === type && v.niveau === 0);
    const loin = variantes.find(v => v.type === type && v.niveau === 1);
    assert(triangles(loin.pieces) < triangles(fin.pieces), `${type} : niveau 1 non simplifié`);
  }
});
