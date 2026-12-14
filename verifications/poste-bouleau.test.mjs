import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/bouleau.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const budgets = [7000, 1300, 160];
const graines = [0, 1, 42, 20261214, 0xffffffff, -7];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375,
  18.125, 23, 27, 28, 29.125]);

function charger() {
  const temoin = Object.freeze({ conserver: true });
  const autrePoste = Object.freeze({ temoin: true });
  const contexte = vm.createContext({ BITUME: { temoin, poste: { temoin: autrePoste } } },
    { codeGeneration: { strings: false, wasm: false } });
  // Le module et ses créations fonctionnent sans horloge, réseau, DOM ou RNG global.
  vm.runInContext(`
    Math.random = function () { throw new Error('Hasard global interdit'); };
    Date = class { constructor() { throw new Error('Horloge interdite'); }
      static now() { throw new Error('Horloge interdite'); } };
  `, contexte);
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest',
    'WebSocket', 'Worker', 'require', 'process', 'performance']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error(`${nom} interdit`); } });
  }
  new vm.Script(source, { filename: fichier.pathname }).runInContext(contexte,
    { timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin, 'le registre BITUME existant est conservé');
  assert.equal(contexte.BITUME.poste.temoin, autrePoste, 'les autres pièces sont conservées');
  assert.equal(typeof contexte.BITUME.poste.bouleau?.creer, 'function');
  return contexte.BITUME.poste.bouleau.creer;
}

const creer = charger();
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function verifier(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'des pièces sont produites');
  assert.ok(nombre(pieces) <= budgets[niveau], `budget du niveau ${niveau}`);
  const noms = new Set();
  const bas = [Infinity, Infinity, Infinity];
  const haut = [-Infinity, -Infinity, -Infinity];
  let rayon = 0;
  let feuilles = 0;
  let bois = 0;
  for (const p of pieces) {
    assert.match(p.nom, /^poste-bouleau-/);
    assert.ok(!noms.has(p.nom), `nom unique : ${p.nom}`);
    noms.add(p.nom);
    assert.equal(p.groupe, 'bouleau');
    assert.ok(matieres.has(p.mat), `matière autorisée pour ${p.nom}`);
    assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
    assert.ok(p.couleur.every(x => Number.isFinite(x) && x >= 0 && x <= 1),
      `couleur linéaire finie : ${p.nom}`);
    assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `géométrie présente : ${p.nom}`);
    if (p.mat === 27) feuilles += p.tri.length;
    else bois += p.tri.length;
    for (const [i, t] of p.tri.entries()) {
      const ou = `${p.nom}, triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, `format [A,B,C,nA,nB,nC] : ${ou}`);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, `vecteur 3D : ${ou}`);
        assert.ok(v.every(Number.isFinite), `aucun NaN ni infini : ${ou}`);
      }
      for (const v of t.slice(0, 3)) {
        for (let axe = 0; axe < 3; axe++) {
          bas[axe] = Math.min(bas[axe], v[axe]);
          haut[axe] = Math.max(haut[axe], v[axe]);
        }
        rayon = Math.max(rayon, Math.hypot(v[0], v[2]));
      }
      const face = croix(moins(t[1], t[0]), moins(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-14, `triangle non dégénéré : ${ou}`);
      let accord = 0;
      for (const normale of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6,
          `normale unitaire : ${ou}`);
        accord += produit(face, normale) / aireDouble;
      }
      assert.ok(accord > 1e-8, `orientation de la face et des normales cohérente : ${ou}`);
    }
  }
  assert.ok(feuilles > 0 && bois > 0, 'feuillage et structure présents à chaque niveau');
  assert.ok(bas[1] >= -1e-8, 'aucune géométrie sous le sol');
  assert.ok(Math.abs(bas[1]) <= 1e-6, 'le pied touche le sol y=0');
  assert.ok(haut[1] >= 15.8 && haut[1] <= 16.2, `hauteur de 16 m : ${haut[1]}`);
  assert.ok(rayon <= 5.5, `houppier de bouleau contenu : rayon ${rayon}`);
  assert.ok(haut[0] - bas[0] > 2 && haut[2] - bas[2] > 2,
    'houppier réellement volumique dans les deux axes horizontaux');
}

test('bouleau : chargement pur, registre conservé et options par défaut', () => {
  const seul = charger();
  verifier(seul(), 0);
  assert.equal(empreinte(seul()), empreinte(seul({})), 'mêmes options par défaut');
});

for (const niveau of [0, 1, 2]) {
  test(`bouleau : géométrie, normales, cotes et budget au niveau ${niveau}`, () => {
    for (const graine of graines) verifier(creer(Object.freeze({ graine, niveau })), niveau);
  });
}

test('bouleau : déterminisme par graine et niveau, indépendant de l’ordre des appels', () => {
  for (const niveau of [0, 1, 2]) {
    const premier = empreinte(creer({ graine: 42, niveau }));
    for (const autre of graines) creer({ graine: autre, niveau: (niveau + 1) % 3 });
    assert.equal(empreinte(creer({ graine: 42, niveau })), premier,
      `mêmes octets après des appels intercalés, niveau ${niveau}`);
    assert.equal(empreinte(charger()({ graine: 42, niveau })), premier,
      `mêmes octets dans un contexte neuf, niveau ${niveau}`);
    assert.notEqual(empreinte(creer({ graine: 43, niveau })), premier,
      `la graine influence l'arbre, niveau ${niveau}`);
  }
});

test('bouleau : chaque création possède ses tableaux et laisse les options intactes', () => {
  const options = Object.freeze({ graine: 12345, niveau: 0 });
  const a = creer(options);
  const b = creer(options);
  const avant = empreinte(b);
  a[0].couleur[0] = -1;
  a[0].tri[0][0][0] = 1000;
  a[0].tri[0][3][0] = 1000;
  a[0].tri.pop();
  assert.equal(empreinte(b), avant, 'aucun tableau partagé entre deux arbres');
  assert.equal(empreinte(creer(options)), avant, 'aucune contamination du générateur');
  assert.deepEqual(options, { graine: 12345, niveau: 0 });
});

test('bouleau : budgets décroissants sans perdre le volume de l’arbre', () => {
  const p = [0, 1, 2].map(niveau => creer({ graine: 42, niveau }));
  const n = p.map(nombre);
  assert.ok(n[0] > n[1] && n[1] > n[2], `réduction effective : ${n.join(' / ')}`);
  for (let niveau = 0; niveau < 3; niveau++) verifier(p[niveau], niveau);
});

test('bouleau : écorce claire, fissures sombres et feuillage jaune en détail', () => {
  const pieces = creer({ graine: 42, niveau: 0 });
  const bois = pieces.filter(p => p.mat !== 27);
  const feuilles = pieces.filter(p => p.mat === 27);
  assert.ok(bois.some(p => Math.min(...p.couleur) > 0.3 &&
    Math.max(...p.couleur) - Math.min(...p.couleur) < 0.2), 'écorce blanche ou grise');
  assert.ok(bois.some(p => Math.max(...p.couleur) < 0.15), 'fissures noires visibles');
  assert.ok(feuilles.every(({ couleur: [r, v, b] }) => r > 0.1 && v > 0.06 &&
    b < Math.min(r, v) * 0.65), 'pigments jaunes d’automne');
});
