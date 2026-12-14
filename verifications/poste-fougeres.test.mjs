import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/fougeres.js', import.meta.url), 'utf8');
const TYPES = ['fougere', 'ronce', 'souche', 'tronc-mort'];
const GRAINES = [0, 1, 42, 77, 1977, -1, 0xffffffff];
const HAUTEURS = { fougere: .9, ronce: 1.4, souche: .7 };
const BOIS = [.060, .045, .033];
const MOUSSE = [.060, .075, .020];
const FRONDES = [[.075, .095, .022], [.24, .115, .026]];
const proches = (a, b, message, epsilon = 1e-7) =>
  assert.ok(Math.abs(a - b) <= epsilon, `${message} : ${a} / ${b}`);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const couleurEgale = (a, b) => a.length === b.length && a.every((v, k) => Math.abs(v - b[k]) < 1e-12);

function charger() {
  const temoin = {}, posteExistant = {};
  const B = { temoin, poste: { autre: posteExistant } };
  const interdit = nom => () => { throw new Error(`Ressource interdite : ${nom}`); };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value: interdit('Math.random') });
  const bac = { BITUME: B, Math: maths };
  for (const nom of ['window', 'document', 'navigator', 'Image', 'ImageBitmap',
    'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker', 'require', 'process',
    'setTimeout', 'setInterval', 'requestAnimationFrame', 'localStorage', 'Date', 'performance']) {
    Object.defineProperty(bac, nom, { get: interdit(nom) });
  }
  const contexte = vm.createContext(bac, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, contexte, { filename: 'src/poste/fougeres.js', timeout: 2000 });
  assert.equal(B.temoin, temoin, 'le registre BITUME existant est conservé');
  assert.equal(B.poste.autre, posteExistant, 'les autres pièces sont conservées');
  assert.equal(typeof B.poste.fougeres?.creer, 'function');
  return B.poste.fougeres;
}

const module = charger();

function examiner(pieces, type, niveau, graine) {
  const contexte = `${type}, niveau ${niveau}, graine ${graine}`;
  assert.ok(Array.isArray(pieces) && pieces.length > 0, contexte + ' : pièces présentes');
  const noms = new Set();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-fougeres-.+$/, contexte + ' : nom');
    assert.ok(!noms.has(piece.nom), contexte + ' : noms uniques');
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'fougeres', contexte + ' : groupe');
    assert.ok([26.25, 27.25].includes(piece.mat), contexte + ' : matière');
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3 &&
      piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), contexte + ' : couleur linéaire');
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, contexte + ' : pièce non vide');
    triangles += piece.tri.length;
    for (let i = 0; i < piece.tri.length; i++) {
      const triangle = piece.tri[i], lieu = `${contexte}, ${piece.nom}, triangle ${i}`;
      assert.equal(triangle.length, 6, lieu + ' : format');
      for (const v of triangle) {
        assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), lieu + ' : vecteur fini');
      }
      for (const p of triangle.slice(0, 3)) {
        for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
      }
      const normaleFace = croiser(soustraire(triangle[1], triangle[0]), soustraire(triangle[2], triangle[0]));
      const aireDouble = Math.hypot(...normaleFace);
      assert.ok(aireDouble > 1e-14, lieu + ' : face non dégénérée');
      const somme = [0, 0, 0];
      for (const n of triangle.slice(3)) {
        proches(Math.hypot(...n), 1, lieu + ' : normale unitaire', 1e-6);
        for (let k = 0; k < 3; k++) somme[k] += n[k];
      }
      assert.ok(scalaire(normaleFace, somme) > aireDouble * 1e-8,
        lieu + ' : le sens direct de la face suit les normales extérieures');
    }
  }
  assert.ok(triangles <= (niveau === 0 ? 2500 : 260), `${contexte} : budget dépassé (${triangles})`);
  proches(min[1], 0, contexte + ' : pied au sol');
  proches(min[0] + max[0], 0, contexte + ' : centrage x');
  proches(min[2] + max[2], 0, contexte + ' : centrage z');
  assert.ok(max[0] > min[0] && max[2] > min[2], contexte + ' : volume non aplati');
  if (type === 'tronc-mort') {
    proches(max[0] - min[0], 3, contexte + ' : longueur couchée selon x');
    assert.ok(max[1] < 1.2 && max[2] - min[2] < 1.2, contexte + ' : tronc couché');
  } else {
    proches(max[1], HAUTEURS[type], contexte + ' : hauteur en mètres');
  }
  return triangles;
}

test('chargement autonome dans un registre vide, sans DOM, image, réseau ni hasard global', () => {
  const bac = { Math: Object.assign(Object.create(Math), {
    random() { throw new Error('Math.random interdit'); }
  }) };
  vm.runInNewContext(source, bac, { filename: 'fougeres.js', timeout: 2000 });
  assert.equal(typeof bac.BITUME?.poste?.fougeres?.creer, 'function');
  for (const type of TYPES) for (const niveau of [0, 1]) {
    assert.ok(module.creer(Object.freeze({ type, niveau, graine: 42 })).length > 0);
  }
});

for (const type of TYPES) for (const niveau of [0, 1]) {
  test(`${type}, niveau ${niveau} : cotes, matériaux, normales, faces et budget sur ${GRAINES.length} graines`, () => {
    for (const graine of GRAINES) examiner(module.creer({ type, niveau, graine }), type, niveau, graine);
  });
}

test('le bois, la mousse et les frondes gardent les teintes et matières du contrat', () => {
  for (const niveau of [0, 1]) for (const type of TYPES) {
    const pieces = module.creer({ type, niveau, graine: 42 });
    const contient = (mat, couleur) => pieces.some(p => p.mat === mat && couleurEgale(p.couleur, couleur));
    if (type === 'souche' || type === 'tronc-mort') {
      assert.ok(contient(26.25, BOIS), `${type}, niveau ${niveau} : bois`);
    }
    if (type === 'souche') assert.ok(contient(27.25, MOUSSE), `souche, niveau ${niveau} : mousse`);
    if (type === 'fougere' || type === 'ronce') {
      assert.ok(FRONDES.some(c => contient(27.25, c)), `${type}, niveau ${niveau} : frondes d'automne`);
    }
  }
});

test('chaque graine est déterministe, sensible à sa valeur et indépendante des autres appels', () => {
  const autre = charger();
  for (const type of TYPES) for (const niveau of [0, 1]) {
    for (const graine of GRAINES) {
      const options = Object.freeze({ type, niveau, graine });
      const attendu = empreinte(module.creer(options));
      module.creer({ type: TYPES[(TYPES.indexOf(type) + 1) % TYPES.length], niveau: 1 - niveau, graine: 71 });
      assert.equal(empreinte(module.creer(options)), attendu, `${type}/${niveau}/${graine} : répétition`);
      assert.equal(empreinte(autre.creer(options)), attendu, `${type}/${niveau}/${graine} : nouveau contexte`);
    }
    assert.notEqual(empreinte(module.creer({ type, niveau, graine: 0 })),
      empreinte(module.creer({ type, niveau, graine: 42 })), `${type}/${niveau} : la graine varie la géométrie`);
  }
});

test('les résultats sont indépendants : modifier une instance ne corrompt pas les suivantes', () => {
  for (const type of TYPES) for (const niveau of [0, 1]) {
    const options = { type, niveau, graine: 42 };
    const pieces = module.creer(options), avant = empreinte(pieces);
    pieces[0].couleur[0] = .999;
    pieces[0].tri[0][0][0] += 10;
    pieces[0].tri.pop();
    assert.equal(empreinte(module.creer(options)), avant, `${type}/${niveau} : indépendance des sorties`);
  }
});

test('les deux niveaux respectent les budgets et le niveau distant réduit chaque maillage', t => {
  for (const type of TYPES) {
    const compter = niveau => module.creer({ type, niveau, graine: 42 }).reduce((n, p) => n + p.tri.length, 0);
    const proche = compter(0), lointain = compter(1);
    assert.ok(proche <= 2500 && lointain <= 260 && lointain < proche, type + ' : réduction réelle');
    t.diagnostic(`${type} : ${proche} / ${lointain} triangles (niveaux 0 / 1)`);
  }
});
