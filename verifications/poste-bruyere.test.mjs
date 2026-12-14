import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/bruyere.js', import.meta.url), 'utf8');
const script = new vm.Script(source, { filename: 'src/poste/bruyere.js' });
const matieres = new Set([1.125, 1.25, 7, 7.125, 7.25, 7.375, 16, 17, 18.125, 23, 27, 28, 29.125]);
const graines = [0, 1, 46, 20261214, -17, 0x7fffffff, 0xffffffff, 'nord-atlantique', 'bruyère', ''];
const empreinte = (valeur) => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const soustraire = (a, b) => a.map((valeur, i) => valeur - b[i]);
const produit = (a, b) => a.reduce((somme, valeur, i) => somme + valeur * b[i], 0);
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function charger() {
  const interdit = (nom) => () => { throw new Error('Dépendance interdite : ' + nom); };
  const math = Object.create(Math);
  Object.defineProperty(math, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({
    Math: Object.freeze(math),
    BITUME: { poste: { temoin }, temoin },
    Date: interdit('Date'),
    performance: Object.freeze({ now: interdit('performance.now') }),
    crypto: Object.freeze({ getRandomValues: interdit('crypto.getRandomValues') }),
    fetch: interdit('fetch'),
    XMLHttpRequest: interdit('XMLHttpRequest'),
    WebSocket: interdit('WebSocket'),
    Image: interdit('Image'),
    require: interdit('require'),
    setTimeout: interdit('setTimeout'),
    setInterval: interdit('setInterval'),
  }, { codeGeneration: { strings: false, wasm: false } });
  script.runInContext(contexte, { timeout: 1000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste.bruyere?.creer, 'function');
  return {
    contexte,
    creer(options) {
      contexte.optionsDeTest = options;
      try {
        return vm.runInContext('BITUME.poste.bruyere.creer(optionsDeTest)', contexte, { timeout: 2000 });
      } finally {
        delete contexte.optionsDeTest;
      }
    },
  };
}

// Reconstitue les composantes par leurs arêtes géométriques. Des sommets peuvent
// avoir plusieurs normales à un pli : leurs coordonnées restent identiques.
function verifierVolumes(piece, description) {
  const sommets = new Map(), aretes = new Map();
  const parents = piece.tri.map((_, i) => i);
  const racine = (i) => {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  };
  const sommet = (p) => {
    const cle = JSON.stringify(p);
    if (!sommets.has(cle)) sommets.set(cle, sommets.size);
    return sommets.get(cle);
  };
  piece.tri.forEach((tri, indice) => {
    const ids = tri.slice(0, 3).map(sommet);
    for (let i = 0; i < 3; i++) {
      const a = ids[i], b = ids[(i + 1) % 3];
      const cle = Math.min(a, b) + ',' + Math.max(a, b);
      const sens = a < b ? 1 : -1;
      if (!aretes.has(cle)) aretes.set(cle, []);
      const voisines = aretes.get(cle);
      if (voisines.length) parents[racine(indice)] = racine(voisines[0].indice);
      voisines.push({ indice, sens });
    }
  });
  for (const [cle, voisines] of aretes) {
    assert.equal(voisines.length, 2, description + ' : arête fermée ' + cle);
    assert.equal(voisines[0].sens + voisines[1].sens, 0, description + ' : arête orientée ' + cle);
  }
  const composantes = new Map();
  piece.tri.forEach((tri, indice) => {
    const id = racine(indice);
    if (!composantes.has(id)) composantes.set(id, { origine: tri[0], volume: 0 });
    const composante = composantes.get(id);
    const [a, b, c] = tri.slice(0, 3).map((p) => soustraire(p, composante.origine));
    composante.volume += produit(a, croiser(b, c)) / 6;
  });
  for (const { volume } of composantes.values()) {
    assert.ok(volume > 0, description + ' : volume fermé orienté vers l’extérieur');
  }
}

function verifier(pieces, niveau, graine) {
  const lieu = 'niveau ' + niveau + ', graine ' + graine;
  assert.ok(Array.isArray(pieces) && pieces.length > 0, lieu + ' : pièces présentes');
  const noms = new Set();
  const presentes = new Set();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  let lisses = 0;

  for (const piece of pieces) {
    const contexte = lieu + ', ' + piece.nom;
    assert.match(piece.nom, /^poste-bruyere-.+$/, contexte + ' : nom');
    assert.ok(!noms.has(piece.nom), contexte + ' : nom unique');
    noms.add(piece.nom);
    assert.equal(piece.groupe, 'bruyere', contexte + ' : groupe');
    assert.ok(matieres.has(piece.mat), contexte + ' : matière autorisée');
    presentes.add(piece.mat);
    assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, contexte + ' : couleur RGB');
    for (const canal of piece.couleur) {
      assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1, contexte + ' : canal linéaire borné');
    }
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, contexte + ' : triangles présents');
    triangles += piece.tri.length;

    for (const [indice, tri] of piece.tri.entries()) {
      const description = contexte + ', triangle ' + indice;
      assert.ok(Array.isArray(tri) && tri.length === 6, description + ' : six vecteurs');
      for (let i = 0; i < 6; i++) {
        const vecteur = tri[i];
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3, description + ' : vecteur 3D');
        assert.ok(vecteur.every(Number.isFinite), description + ' : ni NaN ni infini');
        if (i < 3) {
          for (let axe = 0; axe < 3; axe++) {
            min[axe] = Math.min(min[axe], vecteur[axe]);
            max[axe] = Math.max(max[axe], vecteur[axe]);
          }
        } else {
          assert.ok(Math.abs(Math.hypot(...vecteur) - 1) < 1e-6, description + ' : normale unitaire');
        }
      }

      const [a, b, c, na, nb, nc] = tri;
      const face = croiser(soustraire(b, a), soustraire(c, a));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-12, description + ' : surface non dégénérée');
      for (const normale of [na, nb, nc]) {
        assert.ok(produit(face, normale) / aireDouble > 1e-8, description + ' : chaque normale pointe du côté de sa face');
      }
      if (na.some((valeur, i) => Math.abs(valeur - nb[i]) > 1e-5 || Math.abs(valeur - nc[i]) > 1e-5)) lisses++;
    }
    verifierVolumes(piece, contexte);
  }

  assert.ok(triangles <= (niveau === 0 ? 3600 : 400), lieu + ' : budget dépassé (' + triangles + ')');
  assert.ok(presentes.has(27), lieu + ' : feuillage conservé');
  assert.ok(presentes.has(23), lieu + ' : cailloux conservés');
  assert.ok(lisses > 0, lieu + ' : normales interpolées présentes');
  assert.ok(min[0] >= -1.5 - 1e-8 && max[0] <= 1.5 + 1e-8, lieu + ' : longueur maximale 3 m');
  assert.ok(min[2] >= -1 - 1e-8 && max[2] <= 1 + 1e-8, lieu + ' : largeur maximale 2 m');
  assert.ok(Math.abs(max[0] - min[0] - 3) < 1e-6, lieu + ' : coussin long de 3 m');
  assert.ok(Math.abs(max[2] - min[2] - 2) < 1e-6, lieu + ' : coussin large de 2 m');
  assert.ok(Math.abs(min[1]) < 1e-8, lieu + ' : ancrage au sol y=0');
  assert.ok(max[1] > 0.1 && max[1] <= 0.65, lieu + ' : lande rase sous 65 cm');
  return triangles;
}

test('bruyère : module autonome et ajout limité au registre poste', () => {
  const { contexte, creer } = charger();
  assert.deepEqual(Object.keys(contexte.BITUME).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(contexte.BITUME.poste).sort(), ['bruyere', 'temoin']);
  const pieces = creer();
  verifier(pieces, 0, 'défaut');
  assert.equal(empreinte(pieces), empreinte(creer({})), 'options absentes et vides équivalentes');
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|Image|require|importScripts)\b/);
  assert.doesNotMatch(code, /\bimport\s*(?:\(|['"{*])|\bexport\s/);
});

for (const niveau of [0, 1]) {
  test('bruyère : géométrie, normales, cotes et budget du niveau ' + niveau, () => {
    const { creer } = charger();
    for (const graine of graines) verifier(creer({ graine, niveau }), niveau, graine);
  });
}

test('bruyère : déterminisme malgré les appels intercalés, entre VM et sans modifier les options', () => {
  const premier = charger();
  const second = charger();
  for (const niveau of [0, 1]) {
    for (const graine of [0, 46, -17, 0xffffffff, 'nord-atlantique', '']) {
      const options = Object.freeze({ graine, niveau });
      const attendu = empreinte(premier.creer(options));
      premier.creer({ graine: graine + 1, niveau: 1 - niveau });
      assert.equal(empreinte(premier.creer(options)), attendu, 'répétition après un autre tirage');
      assert.equal(empreinte(second.creer(options)), attendu, 'nouvelle VM');
      assert.deepEqual(options, { graine, niveau });
    }
  }
});

test('bruyère : valeurs par défaut et niveau 1 strictement numérique', () => {
  const { creer } = charger();
  const defaut = empreinte(creer());
  for (const options of [undefined, null, false, 0, 'bruyère', {}]) {
    assert.equal(empreinte(creer(options)), defaut, 'options absentes ou hors domaine');
  }
  for (const graine of [undefined, null, NaN, Infinity, -Infinity, {}, []]) {
    assert.equal(empreinte(creer({ graine })), defaut, 'graine hors domaine : repli déterministe');
  }
  for (const niveau of [undefined, null, 0, -1, 2, '1', NaN, Infinity]) {
    assert.equal(empreinte(creer({ niveau })), defaut, 'seul le nombre 1 demande le LOD');
  }
  assert.notEqual(empreinte(creer({ niveau: 1 })), defaut);
});

test('bruyère : les graines diversifient la géométrie et le niveau 1 réduit le coût', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    const variantes = graines.map((graine) => empreinte(creer({ graine, niveau }).map((piece) => piece.tri)));
    assert.equal(new Set(variantes).size, graines.length, 'chaque graine change les positions');
  }
  const compter = (pieces) => pieces.reduce((somme, piece) => somme + piece.tri.length, 0);
  for (const graine of graines) {
    assert.ok(compter(creer({ graine, niveau: 1 })) < compter(creer({ graine, niveau: 0 })), 'LOD réellement simplifié');
  }
});

test('bruyère : deux créations ne partagent pas de tableaux mutables', () => {
  const { creer } = charger();
  for (const niveau of [0, 1]) {
    const options = { graine: 46, niveau };
    const a = creer(options);
    const b = creer(options);
    const attendu = empreinte(b);
    a[0].couleur[0] = 123;
    a[0].tri[0][0][0] = 123;
    a[0].tri[0][3][0] = 123;
    assert.equal(empreinte(b), attendu, 'modification locale sans effet sur la seconde création');
    assert.equal(empreinte(creer(options)), attendu, 'modification locale sans effet sur les créations futures');
  }
});
