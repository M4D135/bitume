import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const fichier = new URL('../src/poste/mur-pneus.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const GRAINES = [0, 1, 17, 42, 65535, 0xffffffff, -7];
const MATIERES = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const moins = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const produit = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const serialiser = objet => JSON.stringify(objet);

// Aucun renderer, chargement de fichier, DOM, réseau ni générateur aléatoire ambiant
// n'est disponible pour la source. Une lecture de ces services fait échouer le test.
function charger(avecRegistre = true) {
  const math = Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math));
  math.random = () => { throw new Error('Math.random interdit'); };
  Object.freeze(math);
  const autre = Object.freeze({ intact: true });
  const B = { sentinelle: autre, poste: { autre } };
  const contexte = { Math: math };
  if (avecRegistre) contexte.BITUME = B;
  for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest',
    'WebSocket', 'Worker', 'require', 'process', 'Date', 'performance', 'setTimeout', 'setInterval']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error(nom + ' interdit'); } });
  }
  const clesAvant = Reflect.ownKeys(contexte);
  vm.createContext(contexte, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(source, contexte, { filename: fichier.pathname, timeout: 5000 });
  assert.equal(typeof contexte.BITUME?.poste?.['mur-pneus']?.creer, 'function');
  assert.deepEqual(Reflect.ownKeys(contexte).filter(k => k !== 'BITUME'), clesAvant.filter(k => k !== 'BITUME'));
  if (avecRegistre) {
    assert.equal(contexte.BITUME, B, 'le registre BITUME existant doit être conservé');
    assert.equal(B.sentinelle, autre);
    assert.equal(B.poste.autre, autre, 'les autres modules doivent être conservés');
    assert.deepEqual(Object.keys(B.poste).sort(), ['autre', 'mur-pneus']);
  }
  return contexte.BITUME.poste['mur-pneus'];
}

const module = charger();
const scenes = [0, 1].flatMap(niveau => GRAINES.map(graine => ({
  niveau, graine, pieces: module.creer(Object.freeze({ graine, niveau }))
})));

function mesurer(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const piece of pieces) {
    triangles += piece.tri.length;
    for (const tri of piece.tri) for (const p of tri.slice(0, 3)) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
    }
  }
  return { min, max, taille: max.map((v, k) => v - min[k]), triangles };
}

test('module autonome : création du registre, préservation des modules et absence de services externes', () => {
  const isole = charger(false);
  assert.ok(isole.creer({ graine: 42, niveau: 0 }).length > 0);
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, '');
  assert.doesNotMatch(code, /\bMath\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(code, /\b(?:import|export|require|fetch|XMLHttpRequest|WebSocket|document|window|navigator|Image)\b/);
});

test('format des pièces, noms distincts, groupe unique, matières et couleurs linéaires', () => {
  for (const { pieces, niveau, graine } of scenes) {
    assert.ok(Array.isArray(pieces) && pieces.length > 0, 'mur vide N' + niveau + '/' + graine);
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-mur-pneus-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), 'nom dupliqué : ' + piece.nom); noms.add(piece.nom);
      assert.equal(piece.groupe, 'mur-pneus');
      assert.ok(MATIERES.has(piece.mat), piece.nom + ' : matière inconnue ' + piece.mat);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      for (const c of piece.couleur) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, piece.nom + ' : couleur hors [0, 1]');
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, piece.nom + ' : pièce vide');
    }
    assert.ok(pieces.some(piece => piece.mat === 7.25), 'gomme présente aux deux niveaux');
  }
});

test('tous les sommets et normales sont finis : ni NaN, ni infini, ni triangle dégénéré', () => {
  for (const { pieces, niveau, graine } of scenes) for (const piece of pieces) {
    for (const [i, tri] of piece.tri.entries()) {
      const nom = piece.nom + ' N' + niveau + '/' + graine + ', triangle ' + i;
      assert.ok(Array.isArray(tri) && tri.length === 6, nom);
      for (const vecteur of tri) {
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3, nom);
        assert.ok(vecteur.every(Number.isFinite), nom + ' : valeur non finie');
      }
      assert.ok(Math.hypot(...croix(moins(tri[1], tri[0]), moins(tri[2], tri[0]))) > 1e-12, nom + ' : aire nulle');
    }
  }
});

test('normales unitaires et orientation des faces cohérente sur tous les matériaux', () => {
  for (const { pieces, niveau, graine } of scenes) for (const piece of pieces) {
    for (const [i, tri] of piece.tri.entries()) {
      const face = croix(moins(tri[1], tri[0]), moins(tri[2], tri[0]));
      const aire = Math.hypot(...face), nom = piece.nom + ' N' + niveau + '/' + graine + ', triangle ' + i;
      let accord = 0;
      for (const n of tri.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, nom + ' : normale non unitaire');
        const sens = produit(face, n) / aire;
        assert.ok(sens >= -1e-7, nom + ' : normale tournée derrière la face (' + sens + ')');
        accord += sens;
      }
      assert.ok(accord > 1e-4, nom + ' : winding opposé aux normales');
    }
  }
});

test('les solides fermés regardent vers l’extérieur, même lorsque plusieurs matières partagent leur peau', () => {
  const cle = p => p.map(v => Math.round(v * 1e9)).join(',');
  for (const { pieces, niveau, graine } of scenes) {
    const triangles = pieces.flatMap(p => p.tri), parents = triangles.map((_, i) => i), aretes = new Map();
    const racine = i => {
      while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; }
      return i;
    };
    triangles.forEach((tri, i) => {
      const points = tri.slice(0, 3).map(cle);
      for (let k = 0; k < 3; k++) {
        const a = points[k], b = points[(k + 1) % 3], index = a < b ? a + '|' + b : b + '|' + a;
        const arete = aretes.get(index);
        if (arete) {
          parents[racine(i)] = racine(arete.triangle);
          arete.nombre++; arete.sens += a < b ? 1 : -1;
        } else aretes.set(index, { triangle: i, nombre: 1, sens: a < b ? 1 : -1 });
      }
    });
    const composantes = new Map();
    triangles.forEach((tri, i) => {
      const index = racine(i);
      let c = composantes.get(index);
      if (!c) { c = { ferme: true, sens: true, volume: 0 }; composantes.set(index, c); }
      c.volume += produit(tri[0], croix(tri[1], tri[2])) / 6;
    });
    for (const a of aretes.values()) {
      const c = composantes.get(racine(a.triangle));
      if (a.nombre !== 2) c.ferme = false;
      if (a.sens !== 0) c.sens = false;
    }
    // Les éclats plaqués sont des surfaces ouvertes. Le volume signé ne
    // s'applique qu'aux vrais solides ; leurs partitions de matière sont réunies.
    const solides = [...composantes.values()].filter(c => c.ferme);
    assert.ok(solides.length > 0, 'le mur doit contenir de vrais volumes fermés');
    for (const c of solides) {
      assert.ok(c.sens, 'N' + niveau + '/' + graine + ' : couture orientée dans le même sens');
      assert.ok(c.volume > 1e-12, 'N' + niveau + '/' + graine + ' : solide retourné ou volume nul (' + c.volume + ')');
    }
  }
});

test('les normales de la gomme suivent sa courbure au lieu de facetter toutes les faces', () => {
  for (const { pieces, niveau, graine } of scenes) {
    const lissee = pieces.some(p => p.mat === 7.25 && p.tri.some(t => Math.hypot(...moins(t[3], t[4])) > .01));
    assert.ok(lissee, 'N' + niveau + '/' + graine + ' : normales de gomme toutes plates');
  }
});

test('cotes en mètres : longueur 4 m, hauteur 1,2 m, profondeur 1 m et appui au sol', () => {
  const limites = [[-2, 2], [0, 1.2], [-.5, .5]], minimums = [3.8, 1.1, .85];
  for (const { pieces, niveau, graine } of scenes) {
    const { min, max, taille } = mesurer(pieces), nom = 'N' + niveau + '/' + graine;
    for (let k = 0; k < 3; k++) {
      assert.ok(min[k] >= limites[k][0] - 1e-8, nom + ' : borne basse axe ' + k + ' (' + min[k] + ')');
      assert.ok(max[k] <= limites[k][1] + 1e-8, nom + ' : borne haute axe ' + k + ' (' + max[k] + ')');
      assert.ok(taille[k] >= minimums[k], nom + ' : sous-dimensionnement axe ' + k + ' (' + taille[k] + ')');
    }
    assert.ok(Math.abs(min[1]) < 1e-8, nom + ' : le mur doit toucher y = 0');
  }
});

test('budgets : au plus 6000 triangles au niveau 0 et 700 au niveau 1', () => {
  for (const graine of GRAINES) {
    const fin = mesurer(scenes.find(s => s.graine === graine && s.niveau === 0).pieces).triangles;
    const loin = mesurer(scenes.find(s => s.graine === graine && s.niveau === 1).pieces).triangles;
    assert.ok(fin > 0 && fin <= 6000, 'N0/' + graine + ' : ' + fin + ' triangles');
    assert.ok(loin > 0 && loin <= 700, 'N1/' + graine + ' : ' + loin + ' triangles');
    assert.ok(loin < fin, 'N1/' + graine + ' doit réellement simplifier le mur');
  }
});

test('déterminisme indépendant de la séquence des graines et des niveaux', () => {
  for (const { niveau, graine, pieces } of scenes) {
    module.creer({ graine: graine + 113, niveau: 1 - niveau });
    assert.equal(serialiser(module.creer({ graine, niveau })), serialiser(pieces), 'N' + niveau + '/' + graine);
  }
  const neuf = charger();
  for (const niveau of [0, 1]) {
    assert.equal(serialiser(neuf.creer({ graine: 17, niveau })), serialiser(module.creer({ graine: 17, niveau })));
  }
});

test('la graine change effectivement le mur aux deux niveaux sans modifier les options', () => {
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ graine: 17, niveau });
    const a = module.creer(options), b = module.creer({ graine: 42, niveau });
    assert.notEqual(serialiser(a), serialiser(b), 'N' + niveau + ' : graine ignorée');
    assert.equal(options.graine, 17); assert.equal(options.niveau, niveau);
  }
});

test('options omises : résultat valide et stable, équivalent à un objet vide', () => {
  const a = module.creer(), b = module.creer({});
  assert.ok(Array.isArray(a) && a.length > 0);
  assert.equal(serialiser(a), serialiser(b));
  const mesure = mesurer(a);
  assert.ok(mesure.triangles > 0 && mesure.triangles <= 6000);
  assert.ok([...mesure.min, ...mesure.max].every(Number.isFinite));
});

test('les résultats sont indépendants : modifier une instance ne corrompt pas les suivantes', () => {
  for (const niveau of [0, 1]) {
    const options = { graine: 42, niveau };
    const a = module.creer(options), avant = serialiser(a);
    a[0].couleur[0] = 123;
    a[0].tri[0][0][0] = 456;
    a[0].tri[0][3][1] = 789;
    a.pop();
    assert.equal(serialiser(module.creer(options)), avant, 'N' + niveau + ' : données mutables partagées');
  }
});

for (const niveau of [0, 1]) {
  const { triangles, taille } = mesurer(scenes.find(s => s.niveau === niveau && s.graine === 17).pieces);
  console.log('mur-pneus N' + niveau + ' : ' + triangles + ' triangles ; cotes ' + taille.map(v => v.toFixed(5)).join(' × ') + ' m');
}
