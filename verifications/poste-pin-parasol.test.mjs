// Mission 33 : contrat du pin parasol isolé, sans moteur, navigateur ni texture.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const racine = process.env.BITUME_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(path.join(racine, 'src/poste/pin-parasol.js'), 'utf8');
const budgets = [8000, 1400, 170];
const graines = [0, 1, 33, 313, 0xffffffff];
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const resultats = [];

function verifier(nom, action) {
  try {
    action();
    resultats.push({ nom, ok: true });
  } catch (erreur) {
    resultats.push({ nom, ok: false, erreur: erreur.message });
  }
}

function charger() {
  const voisin = Object.freeze({ intact: true });
  const B = { poste: { temoin: voisin }, temoin: voisin };
  const contexte = vm.createContext({ BITUME: B });
  vm.runInContext(`
    Object.defineProperty(Math, 'random', {
      value() { throw new Error('Math.random interdit : graine obligatoire'); }
    });
    for (const nom of ['document', 'window', 'navigator', 'Image', 'fetch',
      'XMLHttpRequest', 'WebSocket', 'Worker', 'require', 'process', 'Date', 'performance']) {
      Object.defineProperty(globalThis, nom, {
        get() { throw new Error(nom + ' interdit dans la génération autonome'); }
      });
    }
  `, contexte);
  new vm.Script(source, { filename: 'pin-parasol.js' }).runInContext(contexte, { timeout: 2000 });
  assert.equal(B.temoin, voisin, 'espace BITUME conservé');
  assert.equal(B.poste.temoin, voisin, 'module voisin conservé');
  assert.equal(typeof B.poste['pin-parasol']?.creer, 'function', 'API creer enregistrée');
  return B.poste['pin-parasol'].creer;
}

function empreinte(pieces) {
  return createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
}

function soustraire(a, b) { return a.map((v, i) => v - b[i]); }
function produit(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function croiser(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const triangle of piece.tri) {
    for (let i = 0; i < 3; i++) for (let axe = 0; axe < 3; axe++) {
      min[axe] = Math.min(min[axe], triangle[i][axe]);
      max[axe] = Math.max(max[axe], triangle[i][axe]);
    }
  }
  return { min, max, taille: max.map((v, i) => v - min[i]) };
}

function verifierCoques(piece) {
  const index = new Map(), sommets = [], parents = [], aretes = new Map();
  function id(point) {
    // Les normales des coupes sont distinctes ; la couture concerne les positions.
    const cle = point.join(',');
    if (!index.has(cle)) {
      index.set(cle, sommets.length);
      parents.push(sommets.length);
      sommets.push(point);
    }
    return index.get(cle);
  }
  function racine(i) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  }
  const faces = piece.tri.map(tri => tri.slice(0, 3).map(id));
  for (const f of faces) {
    parents[racine(f[1])] = racine(f[0]);
    parents[racine(f[2])] = racine(f[0]);
    for (let i = 0; i < 3; i++) {
      const a = f[i], b = f[(i + 1) % 3], cle = a < b ? a + '/' + b : b + '/' + a;
      const arete = aretes.get(cle) || { nombre: 0, sens: 0 };
      arete.nombre++;
      arete.sens += a < b ? 1 : -1;
      aretes.set(cle, arete);
    }
  }
  for (const [cle, arete] of aretes) {
    assert.equal(arete.nombre, 2, piece.nom + ' : coque fermée, arête ' + cle);
    assert.equal(arete.sens, 0, piece.nom + ' : orientations opposées sur l’arête ' + cle);
  }
  const volumes = new Map();
  for (const [a, b, c] of faces) {
    const composante = racine(a), origine = sommets[composante];
    // Origine locale : pas de perte par soustraction de grands volumes pour les aiguilles.
    const volume = produit(soustraire(sommets[a], origine),
      croiser(soustraire(sommets[b], origine), soustraire(sommets[c], origine))) / 6;
    volumes.set(composante, (volumes.get(composante) || 0) + volume);
  }
  for (const [composante, volume] of volumes) {
    assert.ok(volume > 1e-14, piece.nom + ' : faces vers l’extérieur de la composante ' + composante);
  }
}

function verifierMaillage(pieces, niveau) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0, 'liste de pièces non vide');
  const noms = new Set();
  let triangles = 0, trianglesLisses = 0;
  for (const piece of pieces) {
    assert.match(piece.nom, /^poste-pin-parasol-[a-z0-9-]+$/, 'nom stable préfixé');
    assert.ok(!noms.has(piece.nom), 'noms uniques : ' + piece.nom);
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'pin-parasol');
    assert.ok(matieres.has(piece.mat), 'matière autorisée : ' + piece.mat);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, 'une couleur RGB par pièce');
    assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'couleur finie dans [0,1]');
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, 'pièce sans maillage vide');
    triangles += piece.tri.length;
    for (const [indice, tri] of piece.tri.entries()) {
      const lieu = piece.nom + ', triangle ' + indice;
      assert.ok(Array.isArray(tri) && tri.length === 6, lieu + ' : trois positions et trois normales');
      for (const vecteur of tri) {
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3, lieu + ' : vecteur XYZ');
        assert.ok(vecteur.every(Number.isFinite), lieu + ' : aucun NaN/Infinity');
      }
      const face = croiser(soustraire(tri[1], tri[0]), soustraire(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, lieu + ' : triangle non dégénéré');
      for (const normale of tri.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6, lieu + ' : normale unitaire');
        assert.ok(produit(face, normale) / aireDouble > -1e-7, lieu + ' : normale non retournée');
      }
      const moyenne = [0, 1, 2].map(axe => tri[3][axe] + tri[4][axe] + tri[5][axe]);
      assert.ok(produit(face, moyenne) / aireDouble > 1e-6, lieu + ' : enroulement cohérent');
      if (produit(tri[3], tri[4]) < 1 - 1e-7 || produit(tri[4], tri[5]) < 1 - 1e-7) trianglesLisses++;
    }
    verifierCoques(piece);
  }
  assert.ok(triangles <= budgets[niveau], `niveau ${niveau} : ${triangles} > ${budgets[niveau]} triangles`);
  assert.ok(trianglesLisses > 0, 'des normales interpolées lissent les volumes');
  assert.ok(pieces.some(piece => piece.mat === 27), 'feuillage présent');
  assert.ok(pieces.some(piece => piece.mat !== 27), 'bois présent');
  return triangles;
}

function verifierCotes(pieces) {
  const b = bornes(pieces);
  assert.ok(Math.abs(b.min[1]) < 1e-6, 'pied au sol y=0');
  assert.ok(b.max[1] >= 11.7 && b.max[1] <= 12.05, 'pin de 12 m : ' + b.max[1]);
  for (const axe of [0, 2]) {
    assert.ok(b.taille[axe] >= 7 && b.taille[axe] <= 15, 'ombrelle large, en mètres : ' + b.taille[axe]);
    assert.ok(b.min[axe] > -10 && b.max[axe] < 10, 'pied proche de l’origine');
  }
  const h = bornes(pieces.filter(piece => piece.mat === 27));
  assert.ok(h.min[1] >= 6, 'tronc dégagé sous le houppier');
  assert.ok(h.taille[1] < Math.min(h.taille[0], h.taille[2]) * 0.5, 'houppier en ombrelle aplatie');
  return b;
}

let creer;
verifier('API autonome, espace BITUME préservé et défauts utilisables', () => {
  creer = charger();
  assert.equal(empreinte(creer()), empreinte(creer({})), 'options omises identiques aux options vides');
});

const mesures = [];
for (const graine of graines) for (let niveau = 0; niveau < budgets.length; niveau++) {
  verifier(`graine ${graine}, niveau ${niveau} : géométrie, normales, budget et cotes`, () => {
    const options = Object.freeze({ graine, niveau });
    const pieces = creer(options);
    const triangles = verifierMaillage(pieces, niveau);
    const b = verifierCotes(pieces);
    mesures.push({ graine, niveau, triangles, bornes: b });
  });
}

for (let niveau = 0; niveau < budgets.length; niveau++) {
  verifier(`niveau ${niveau} : déterminisme, graines distinctes et absence d’état caché`, () => {
    const options = Object.freeze({ graine: 313, niveau });
    const premier = creer(options), attendu = empreinte(premier);
    assert.notEqual(empreinte(creer({ graine: 314, niveau })), attendu, 'la graine modifie le pin');
    assert.equal(empreinte(creer(options)), attendu, 'les appels intercalés ne changent pas le résultat');
    assert.equal(empreinte(charger()(options)), attendu, 'même résultat dans une VM neuve');
    premier[0].tri[0][0][0] += 100;
    premier[0].couleur[0] = 0.99;
    assert.equal(empreinte(creer(options)), attendu, 'une sortie modifiée ne contamine pas les appels suivants');
  });
}

verifier('les trois niveaux conservent l’échelle et réduisent réellement le maillage', () => {
  for (const graine of graines) {
    const serie = mesures.filter(m => m.graine === graine);
    assert.equal(serie.length, 3, 'trois niveaux valides');
    assert.ok(serie[0].triangles > serie[1].triangles && serie[1].triangles > serie[2].triangles);
    for (const m of serie.slice(1)) for (const axe of [0, 1, 2]) {
      const ratio = m.bornes.taille[axe] / serie[0].bornes.taille[axe];
      assert.ok(ratio > 0.8 && ratio < 1.2, 'enveloppe conservée au niveau ' + m.niveau);
    }
  }
});

console.log(JSON.stringify({
  passed: resultats.filter(r => r.ok).length,
  total: resultats.length,
  triangles: mesures.filter(m => m.graine === 313).map(m => ({ niveau: m.niveau, triangles: m.triangles })),
  resultats
}));
if (resultats.some(r => !r.ok)) process.exitCode = 1;
