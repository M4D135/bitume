import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const fichier = new URL('../src/poste/isba.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375,
  18.125, 23, 27, 28, 29.125]);

function charger(preexistant) {
  const contexte = vm.createContext(preexistant ? { BITUME: preexistant } : {}, {
    codeGeneration: { strings: false, wasm: false }
  });
  vm.runInContext(`Math.random = function () {
    throw new Error('La géométrie ne doit pas dépendre de Math.random');
  }; Date.now = function () {
    throw new Error('La géométrie ne doit pas dépendre de l’horloge');
  };`, contexte);
  vm.runInContext(source, contexte, { filename: fichier.pathname, timeout: 5000 });
  return {
    contexte,
    creer(options) {
      contexte.optionsDeTest = options;
      try {
        return vm.runInContext('BITUME.poste.isba.creer(optionsDeTest)', contexte,
          { timeout: 15000 });
      } finally {
        delete contexte.optionsDeTest;
      }
    }
  };
}

const sujet = charger();
const modeles = [0, 1].map(niveau => sujet.creer(Object.freeze({ niveau })));
const nombre = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const difference = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) {
    for (const p of tri.slice(0, 3)) for (let axe = 0; axe < 3; axe++) {
      min[axe] = Math.min(min[axe], p[axe]);
      max[axe] = Math.max(max[axe], p[axe]);
    }
  }
  return { min, max, taille: max.map((v, axe) => v - min[axe]) };
}

function famille(pieces, expression) {
  const trouvees = pieces.filter(p => expression.test(p.nom));
  assert.ok(trouvees.length > 0, `Famille absente : ${expression}`);
  return trouvees;
}

test('isba : script autonome, registre conservé et appel sans options', () => {
  assert.doesNotMatch(source, /Math\s*(?:\.\s*random|\[\s*['"]random['"]\s*\])/);
  assert.doesNotMatch(source, /\b(?:require|import)\s*\(/);
  assert.doesNotMatch(source, /(?:^|\n)\s*(?:import|export)\s/m);
  assert.doesNotMatch(source, /\b(?:document|window|navigator|fetch|XMLHttpRequest|WebSocket|Image|Audio)\s*(?:\.|\()/);
  assert.deepEqual(Object.keys(sujet.contexte), ['BITUME']);
  assert.equal(typeof sujet.contexte.BITUME.poste.isba.creer, 'function');
  assert.equal(empreinte(sujet.creer()), empreinte(modeles[0]));
  assert.equal(empreinte(sujet.creer(Object.freeze({}))), empreinte(modeles[0]));

  const voisin = Object.freeze({ conserver: true });
  const registre = { poste: { voisin }, voisin };
  const avecVoisin = charger(registre);
  assert.equal(avecVoisin.contexte.BITUME, registre);
  assert.equal(registre.voisin, voisin);
  assert.equal(registre.poste.voisin, voisin);
  assert.deepEqual(Object.keys(registre.poste).sort(), ['isba', 'voisin']);
  assert.equal(empreinte(avecVoisin.creer({ niveau: 0 })), empreinte(modeles[0]));
});

for (const niveau of [0, 1]) {
  const pieces = modeles[niveau];

  test(`isba niveau ${niveau} : format, valeurs finies et matières`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-isba-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `Nom en double : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'isba');
      assert.ok(matieres.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1),
        `${piece.nom} : couleur linéaire hors de [0,1]`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} vide`);
      for (let i = 0; i < piece.tri.length; i++) {
        const tri = piece.tri[i];
        assert.ok(Array.isArray(tri) && tri.length === 6, `${piece.nom} triangle ${i}`);
        for (const v of tri) {
          assert.ok(Array.isArray(v) && v.length === 3, `${piece.nom} : vecteur XYZ`);
          assert.ok(v.every(Number.isFinite), `${piece.nom} : NaN ou infini au triangle ${i}`);
        }
      }
    }
  });

  test(`isba niveau ${niveau} : normales unitaires, lissage et orientation des faces`, () => {
    let lisses = 0, facesAuSol = 0;
    for (const piece of pieces) for (let i = 0; i < piece.tri.length; i++) {
      const [a, b, c, ...normales] = piece.tri[i];
      const face = croix(difference(b, a), difference(c, a));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-10, `${piece.nom} : triangle ${i} dégénéré`);
      for (const n of normales) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6,
          `${piece.nom} : normale non unitaire au triangle ${i}`);
        assert.ok(produit(n, face) / aireDouble > 1e-6,
          `${piece.nom} : normale opposée à la face au triangle ${i}`);
      }
      if (/rondins/.test(piece.nom) &&
          Math.hypot(...difference(normales[0], normales[1])) > 1e-4) lisses++;

      // Les faces portées par une limite de l'enveloppe doivent regarder dehors.
      for (const [axe, position, sens] of [[0, -4, -1], [0, 4, 1],
        [2, -3, -1], [2, 3, 1], [1, 0, -1]]) {
        if ([a, b, c].every(v => Math.abs(v[axe] - position) < 1e-7)) {
          assert.ok(face[axe] * sens > 0,
            `${piece.nom} : face rentrée à la limite ${axe}/${position}`);
          if (axe === 1) facesAuSol++;
        }
      }
    }
    assert.ok(lisses > 0, 'Les rondins doivent conserver des normales lissées');
    assert.ok(facesAuSol > 0, 'Le soubassement doit reposer sur y = 0');
  });

  test(`isba niveau ${niveau} : budget et enveloppe de 8 × 6 mètres`, () => {
    const triangles = nombre(pieces), limite = niveau === 0 ? 10000 : 1000;
    assert.ok(triangles > 0 && triangles <= limite, `${triangles} triangles pour ${limite}`);
    const b = bornes(pieces);
    assert.ok(Math.abs(b.min[0] + 4) < 1e-6 && Math.abs(b.max[0] - 4) < 1e-6,
      `L'emprise longitudinale doit être [-4,4] m : ${b.min[0]}, ${b.max[0]}`);
    assert.ok(Math.abs(b.min[2] + 3) < 1e-6 && Math.abs(b.max[2] - 3) < 1e-6,
      `L'emprise transversale doit être [-3,3] m : ${b.min[2]}, ${b.max[2]}`);
    assert.ok(Math.abs(b.min[1]) < 1e-7, `Sol y = ${b.min[1]}`);
    assert.ok(b.max[1] >= 5 && b.max[1] <= 6, `Hauteur en mètres : ${b.max[1]}`);
  });

  test(`isba niveau ${niveau} : rondins, cadres bleus, neige, cheminée et bûches`, () => {
    const rondins = bornes(famille(pieces, /rondins/));
    assert.ok(rondins.taille[0] > 6 && rondins.taille[2] > 4 && rondins.taille[1] > 2,
      'Les rondins doivent former le corps du bâtiment');
    const bleus = famille(pieces, /fenetres.*bleu/);
    assert.ok(bleus.every(p => p.couleur[2] > p.couleur[0] && p.couleur[2] > p.couleur[1]),
      'Les encadrements sculptés doivent être bleus');
    assert.ok(bornes(bleus).taille[1] > 0.8, 'Les cadres doivent entourer de vraies fenêtres');
    famille(pieces, /fenetres.*vitrage/);
    const neige = famille(pieces, /neige-toit/), toit = bornes(neige);
    assert.ok(neige.every(p => p.couleur.every(v => v > 0.4)), 'Neige trop sombre');
    assert.ok(toit.min[1] > 2 && toit.max[1] > 4,
      'La neige doit couvrir un toit en pente au-dessus des murs');
    assert.ok(toit.taille[0] > 7.5 && toit.taille[2] > 5.5,
      'La couverture enneigée doit conserver ses deux débords');
    const cheminee = bornes(famille(pieces, /cheminee/));
    assert.ok(cheminee.max[1] > toit.max[1], 'La cheminée doit dépasser le faîtage');
    const buches = bornes(famille(pieces, /buches/));
    assert.ok(buches.min[1] >= 0 && buches.max[1] < 2,
      'Les bûches doivent former un tas près du sol');
    assert.ok(buches.taille[0] > 0.3 && buches.taille[2] > 0.3);
  });

  test(`isba niveau ${niveau} : déterminisme, options intactes et sorties indépendantes`, () => {
    const reference = empreinte(pieces);
    const options = Object.freeze({ niveau });
    const autreVM = charger();
    const a = autreVM.creer(options), b = autreVM.creer(options);
    assert.equal(empreinte(a), reference, 'Une autre VM doit produire la même géométrie');
    assert.equal(empreinte(b), reference, 'Deux appels doivent être identiques');
    autreVM.creer({ niveau: 1 - niveau });
    assert.equal(empreinte(autreVM.creer(options)), reference,
      'Le niveau précédent ne doit pas laisser un état aléatoire');
    a[0].tri[0][0][0] += 42;
    a[0].tri[0][3][1] = 99;
    a[0].couleur[1] = 99;
    a[0].nom = 'modification-exterieure';
    a[0].tri.pop();
    a.pop();
    assert.equal(empreinte(b), reference, 'Les sorties ne doivent pas partager leur stockage');
    assert.equal(empreinte(autreVM.creer(options)), reference,
      'La mutation par un appelant ne doit pas empoisonner le générateur');
    assert.deepEqual(options, { niveau });
  });
}

test('isba : le niveau lointain allège réellement le modèle sans changer son enveloppe', () => {
  assert.ok(nombre(modeles[1]) < nombre(modeles[0]) / 2,
    'Le second niveau doit réduire le coût de la géométrie');
  const proche = bornes(modeles[0]), lointain = bornes(modeles[1]);
  for (let axe = 0; axe < 3; axe++) {
    assert.ok(Math.abs(proche.min[axe] - lointain.min[axe]) < 0.1);
    assert.ok(Math.abs(proche.max[axe] - lointain.max[axe]) < 0.1);
  }
});

test('isba : cotes et centre du tas de bûches stables entre niveaux', () => {
  // Mesurer le bois lui-même : un socle conservé ne doit pas masquer un tas
  // raccourci ou déplacé lors de la simplification des cylindres.
  const [proche, lointain] = modeles.map(pieces =>
    bornes(famille(pieces, /buches-(?:ecorce|about)(?:-|$)/)));
  for (const [axe, libelle] of [[0, 'x'], [2, 'z']]) {
    const ecartTaille = Math.abs(proche.taille[axe] - lointain.taille[axe]);
    const centreProche = (proche.min[axe] + proche.max[axe]) / 2;
    const centreLointain = (lointain.min[axe] + lointain.max[axe]) / 2;
    assert.ok(ecartTaille <= 0.08,
      `Tas de bûches : taille ${libelle} modifiée de ${ecartTaille.toFixed(4)} m`);
    assert.ok(Math.abs(centreProche - centreLointain) <= 0.08,
      `Tas de bûches : centre ${libelle} déplacé de ${Math.abs(centreProche - centreLointain).toFixed(4)} m`);
  }
});

test('isba : la cheminée conserve sa brique aux deux niveaux', () => {
  const [proche, lointain] = modeles.map(pieces => famille(pieces, /cheminee-brique(?:-|$)/));
  for (const piece of proche) {
    assert.ok(lointain.some(p => p.mat === piece.mat &&
      p.couleur.every((v, i) => Math.abs(v - piece.couleur[i]) < 1e-6)),
    `${piece.nom} : teinte ou matière de brique perdue au niveau lointain`);
  }
});
