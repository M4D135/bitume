// Qualification autonome de la travée de halle : mètres, triangles explicites et deux niveaux.
// Aucun moteur de rendu, DOM ou fichier de texture n'est nécessaire pour ces contrôles.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/halle-forge.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'halle-forge.js' });
const materiaux = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const empreinte = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const proche = (reel, attendu, message, epsilon = 1e-7) =>
  assert.ok(Math.abs(reel - attendu) <= epsilon, `${message} : ${reel}, attendu ${attendu}`);

function charger() {
  const temoin = Object.freeze({ autrePiece: true });
  const B = { poste: { temoin }, preserve: temoin };
  const hasard = Object.create(Math);
  Object.defineProperty(hasard, 'random', { value() { throw new Error('Math.random interdit'); } });
  const contexte = vm.createContext({ BITUME: B, Math: hasard });
  // Ces accès lèvent aussi si le module tente un recours silencieux à un environnement externe.
  for (const nom of ['window', 'document', 'navigator', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'Image', 'OffscreenCanvas', 'require', 'process', 'requestAnimationFrame']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error(`${nom} interdit`); } });
  }
  script.runInContext(contexte, { timeout: 1000 });
  return { B, contexte, creer: B.poste['halle-forge']?.creer, temoin };
}

function verifier(pieces, budget) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'liste non vide de pièces');
  const noms = new Set();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0, lisses = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-halle-forge-[a-z0-9-]+$/);
    assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'halle-forge');
    assert.ok(materiaux.has(piece.mat), `${piece.nom} : matière autorisée`);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
    for (const c of piece.couleur) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1,
      `${piece.nom} : canal linéaire fini dans [0,1]`);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : géométrie non vide`);
    triangles += piece.tri.length;
    for (let i = 0; i < piece.tri.length; i++) {
      const t = piece.tri[i], lieu = `${piece.nom}, triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, `${lieu} : [A,B,C,nA,nB,nC]`);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, `${lieu} : vecteur XYZ`);
        assert.ok(v.every(Number.isFinite), `${lieu} : ni NaN ni infini`);
      }
      for (const p of t.slice(0, 3)) for (let axe = 0; axe < 3; axe++) {
        min[axe] = Math.min(min[axe], p[axe]);
        max[axe] = Math.max(max[axe], p[axe]);
      }
      const [a, b, c] = t;
      const u = b.map((v, j) => v - a[j]), v = c.map((w, j) => w - a[j]);
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0]];
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, `${lieu} : triangle non dégénéré`);
      for (const normale of t.slice(3)) {
        proche(Math.hypot(...normale), 1, `${lieu} : normale unitaire`, 1e-6);
        const alignement = face.reduce((s, f, j) => s + f * normale[j], 0) / aireDouble;
        assert.ok(alignement > 1e-7, `${lieu} : winding contraire à la normale (${alignement})`);
      }
      if (t[3].some((v, j) => Math.abs(v - t[4][j]) > 1e-6) ||
          t[3].some((v, j) => Math.abs(v - t[5][j]) > 1e-6)) lisses++;
    }
  }
  assert.ok(triangles <= budget, `${triangles} triangles pour un plafond de ${budget}`);
  assert.ok(lisses > 0, 'les surfaces courbes ont des normales lissées par sommet');
  proche(min[0], -6, 'limite arrière x');
  proche(max[0], 6, 'limite avant x');
  proche(min[2], -7, 'limite gauche z');
  proche(max[2], 7, 'limite droite z');
  proche(min[1], 0, 'assise au sol');
  assert.ok(max[1] >= 8 && max[1] <= 11, `hauteur cohérente de la halle : ${max[1]} m`);
  return { triangles, min, max, lisses };
}

test('enregistrement autonome et préservation du registre existant', () => {
  const { B, contexte, creer, temoin } = charger();
  assert.equal(typeof creer, 'function');
  assert.equal(B.preserve, temoin);
  assert.equal(B.poste.temoin, temoin);
  assert.deepEqual(Object.keys(B).sort(), ['poste', 'preserve']);
  assert.deepEqual(Object.keys(B.poste).sort(), ['halle-forge', 'temoin']);
  const avant = Object.keys(contexte).sort();
  creer({ graine: 47, niveau: 1 });
  assert.deepEqual(Object.keys(contexte).sort(), avant, 'aucune nouvelle globale au maillage');
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(B.poste.temoin, temoin, 'rechargement compatible avec les autres pièces');
  assert.equal(typeof B.poste['halle-forge'].creer, 'function');
});

// 7591 et 23911 sollicitent beaucoup de fragments : régression du dépassement
// qui n'apparaissait pas avec les six premières graines du niveau lointain.
for (const niveau of [0, 1]) for (const graine of [0, 1, 47, 7591, 23911, 20261214, -17, 0xffffffff]) {
  test(`niveau ${niveau}, graine ${graine} : contrat, NaN, normales, cotes et budget`, () => {
    const { creer } = charger();
    verifier(creer({ graine, niveau }), niveau === 0 ? 9000 : 900);
  });
}

test('déterminisme intercalé et indépendant du contexte de chargement', () => {
  const a = charger().creer, b = charger().creer;
  for (const niveau of [0, 1]) {
    const reference = empreinte(a({ graine: 47, niveau }));
    a({ graine: 1978, niveau: 1 - niveau });
    assert.equal(empreinte(a({ graine: 47, niveau })), reference, 'appel répété après une autre graine');
    assert.equal(empreinte(b({ graine: 47, niveau })), reference, 'nouvelle VM');
    assert.notEqual(empreinte(a({ graine: 48, niveau })), reference, 'la graine change le vieillissement');
  }
});

test('les deux niveaux conservent l’emprise et la hauteur, avec moins de triangles au loin', () => {
  const { creer } = charger();
  const fin = verifier(creer({ graine: 47, niveau: 0 }), 9000);
  const loin = verifier(creer({ graine: 47, niveau: 1 }), 900);
  assert.ok(loin.triangles < fin.triangles);
  for (let axe = 0; axe < 3; axe++) {
    proche(loin.min[axe], fin.min[axe], `min axe ${axe}`);
    proche(loin.max[axe], fin.max[axe], `max axe ${axe}`, axe === 1 ? .1 : 1e-7);
  }
});

test('chaque appel renvoie des données indépendantes et ne modifie pas les options', () => {
  const { creer } = charger();
  const options = Object.freeze({ graine: 47, niveau: 0 });
  const a = creer(options), attendu = empreinte(a), b = creer(options);
  a[0].tri[0][0][0] = 12345;
  a[0].tri[0][3][1] = -999;
  a[0].couleur[0] = 999;
  a[0].nom = 'modification-appelant';
  assert.equal(empreinte(b), attendu, 'aucun tableau partagé entre appels');
  assert.equal(empreinte(creer(options)), attendu, 'aucun état interne contaminé');
});

test('options absentes ou non finies : géométrie bornée et répétable', () => {
  const { creer } = charger();
  const defaut = empreinte(creer());
  assert.equal(empreinte(creer({})), defaut);
  assert.equal(empreinte(creer({ niveau: 0 })), defaut, 'niveau détaillé par défaut');
  for (const options of [null, { graine: NaN }, { graine: Infinity }, { graine: -Infinity },
    { niveau: NaN }, { niveau: Infinity }, { niveau: -3 }, { niveau: 42 },
    { graine: 'forge', niveau: null }]) {
    const resultat = creer(options);
    verifier(resultat, 9000);
    assert.equal(empreinte(resultat), empreinte(creer(options)), 'repli déterministe');
  }
});
