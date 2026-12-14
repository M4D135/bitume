import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/chalet.js', import.meta.url), 'utf8');
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);

function charger(bitume) {
  const contexte = vm.createContext(bitume ? { BITUME: bitume } : {});
  // Ni environnement de navigateur, ni horloge, ni hasard implicite.
  vm.runInContext(`
    Math.random = function () { throw new Error('Hasard non déterministe interdit'); };
    Date = class {
      constructor() { throw new Error('Horloge interdite'); }
      static now() { throw new Error('Horloge interdite'); }
    };
  `, contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/chalet.js', timeout: 2000 });
  return {
    contexte,
    creer(options) {
      contexte.optionsTest = options;
      // Garde contre une boucle infinie, pas un budget de performances machine.
      return vm.runInContext('BITUME.poste.chalet.creer(optionsTest)', contexte, { timeout: 30000 });
    }
  };
}

function empreinte(pieces) {
  return createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
}

function compter(pieces) {
  return pieces.reduce((n, piece) => n + piece.tri.length, 0);
}

function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) {
    for (const triangle of piece.tri) {
      for (let sommet = 0; sommet < 3; sommet++) {
        for (let axe = 0; axe < 3; axe++) {
          min[axe] = Math.min(min[axe], triangle[sommet][axe]);
          max[axe] = Math.max(max[axe], triangle[sommet][axe]);
        }
      }
    }
  }
  return { min, max };
}

function proche(observe, attendu, tolerance, message) {
  assert.ok(Math.abs(observe - attendu) <= tolerance, `${message} : ${observe} au lieu de ${attendu}`);
}

function parcourirObjets(valeur, action, visites = new WeakSet()) {
  if (valeur === null || typeof valeur !== 'object' || visites.has(valeur)) return;
  visites.add(valeur);
  action(valeur);
  for (const enfant of Object.values(valeur)) parcourirObjets(enfant, action, visites);
}

const module = charger();
const niveaux = [module.creer({ niveau: 0 }), module.creer({ niveau: 1 })];

test('enregistrement autonome et conservation du registre BITUME existant', () => {
  assert.equal(typeof module.contexte.BITUME.poste.chalet.creer, 'function');
  const voisin = Object.freeze({ temoin: 41 });
  const registre = { temoin: voisin, poste: { existant: voisin } };
  const ancienPoste = registre.poste;
  const second = charger(registre);
  assert.equal(second.contexte.BITUME, registre);
  assert.equal(registre.temoin, voisin);
  assert.equal(registre.poste, ancienPoste);
  assert.equal(registre.poste.existant, voisin);
  assert.deepEqual(Object.keys(registre.poste).sort(), ['chalet', 'existant']);
  assert.equal(empreinte(second.creer({ niveau: 0 })), empreinte(niveaux[0]));
});

for (const niveau of [0, 1]) {
  test(`niveau ${niveau} : contrat des pièces, couleurs et budget`, (t) => {
    const pieces = niveaux[niveau];
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-chalet-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `Nom réutilisé : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'chalet');
      assert.ok(matieres.has(piece.mat), `${piece.nom} : matière ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, `${piece.nom} : couleur RGB unique`);
      for (const canal of piece.couleur) {
        assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1, `${piece.nom} : couleur linéaire hors bornes`);
      }
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : pièce vide`);
    }
    const triangles = compter(pieces);
    assert.ok(triangles <= (niveau === 0 ? 10000 : 1000), `Budget dépassé : ${triangles}`);
    t.diagnostic(`${pieces.length} pièces ; ${triangles} triangles`);
  });

  test(`niveau ${niveau} : sommets finis, triangles valides, normales unitaires et orientation`, () => {
    for (const piece of niveaux[niveau]) {
      for (let index = 0; index < piece.tri.length; index++) {
        const triangle = piece.tri[index];
        const lieu = `${piece.nom}, triangle ${index}`;
        assert.ok(Array.isArray(triangle) && triangle.length === 6, lieu);
        for (const vecteur of triangle) {
          assert.ok(Array.isArray(vecteur) && vecteur.length === 3, `${lieu} : vecteur XYZ`);
          assert.ok(vecteur.every(Number.isFinite), `${lieu} : NaN ou infini`);
        }
        const [a, b, c] = triangle;
        const ab = b.map((v, i) => v - a[i]);
        const ac = c.map((v, i) => v - a[i]);
        const croix = [
          ab[1] * ac[2] - ab[2] * ac[1],
          ab[2] * ac[0] - ab[0] * ac[2],
          ab[0] * ac[1] - ab[1] * ac[0]
        ];
        const aireDouble = Math.hypot(...croix);
        assert.ok(aireDouble > 1e-12, `${lieu} : triangle dégénéré`);
        for (const normale of triangle.slice(3)) {
          proche(Math.hypot(...normale), 1, 1e-6, `${lieu} : normale non unitaire`);
          const alignement = croix.reduce((somme, v, i) => somme + v * normale[i], 0) / aireDouble;
          assert.ok(alignement > 1e-8, `${lieu} : normale inversée ou tangente (${alignement})`);
        }
      }
    }
  });

  test(`niveau ${niveau} : dimensions en mètres et caractères du chalet conservés`, () => {
    const pieces = niveaux[niveau];
    const b = bornes(pieces);
    proche(b.min[0], -5, 0.01, 'Extrémité arrière');
    proche(b.max[0], 5, 0.01, 'Extrémité avant');
    proche(b.min[2], -4, 0.01, 'Extrémité gauche');
    proche(b.max[2], 4, 0.01, 'Extrémité droite');
    proche(b.min[1], 0, 1e-8, 'Appui au sol');
    assert.ok(b.max[1] >= 6.2 && b.max[1] <= 7.5, `Hauteur incohérente : ${b.max[1]} m`);

    const pierre = pieces.filter(p => p.nom.includes('soubassement'));
    // Les joints sombres sont aussi employes dans les portes du rez-de-chaussee.
    const bois = pieces.filter(p => p.nom.startsWith('poste-chalet-meleze-patine-'));
    const balcon = pieces.filter(p => p.nom.includes('balcon'));
    const toit = pieces.filter(p => /lauzes|toiture/.test(p.nom));
    const fleurs = pieces.filter(p => p.nom.includes('geraniums'));
    for (const [nom, elements] of [['pierre', pierre], ['mélèze', bois], ['balcon', balcon], ['toit', toit], ['géraniums', fleurs]]) {
      assert.ok(elements.length > 0 && compter(elements) > 0, `${nom} absent au niveau ${niveau}`);
    }
    assert.ok(pierre.some(p => p.mat === 23), 'Soubassement de pierre');
    proche(bornes(pierre).min[1], 0, 1e-8, 'Soubassement posé au sol');
    assert.ok(bornes(pierre).max[1] >= 2.3 && bornes(pierre).max[1] < 2.7, 'Hauteur du soubassement');
    assert.ok(bornes(bois).min[1] >= 2.3 && bornes(bois).max[1] > 4.5, 'Étage en mélèze au-dessus de la pierre');
    assert.ok(bornes(balcon).max[0] > 4, 'Balcon sur la façade avant +x');
    assert.ok(toit.some(p => p.mat === 23) && bornes(toit).max[1] > 6, 'Couverture de lauzes');
    assert.ok(fleurs.some(p => p.mat === 27), 'Feuillage des géraniums');
  });
}

test('simplification et conservation de la silhouette entre les deux niveaux', () => {
  assert.ok(compter(niveaux[1]) < compter(niveaux[0]), 'Le niveau 1 doit réduire la géométrie');
  const detail = bornes(niveaux[0]);
  const distant = bornes(niveaux[1]);
  for (let axe = 0; axe < 3; axe++) {
    proche(distant.min[axe], detail.min[axe], 0.08, `Minimum axe ${axe}`);
    proche(distant.max[axe], detail.max[axe], 0.08, `Maximum axe ${axe}`);
  }
});

test('lissage continu des fleurs et du feuillage sur les sommets communs', () => {
  for (const pieces of niveaux) {
    let trianglesCourbes = 0;
    for (const piece of pieces.filter(p => /geraniums-(feuilles|fleurs)-/.test(p.nom))) {
      const normales = new Map();
      for (const triangle of piece.tri) {
        if (Math.hypot(...triangle[3].map((v, i) => v - triangle[4][i])) > 1e-4) trianglesCourbes++;
        for (let i = 0; i < 3; i++) {
          const cle = triangle[i].join(',');
          const precedente = normales.get(cle);
          if (precedente) {
            for (let axe = 0; axe < 3; axe++) proche(triangle[i + 3][axe], precedente[axe], 1e-6, 'Rupture du lissage');
          } else normales.set(cle, triangle[i + 3]);
        }
      }
    }
    assert.ok(trianglesCourbes > 0, 'Normales lissées absentes de la végétation');
  }
});

test('déterminisme, appels alternés, VM neuve et traitement des options', () => {
  const reference = niveaux.map(empreinte);
  const autre = charger();
  for (const niveau of [1, 0, 1, 0]) {
    assert.equal(empreinte(module.creer({ niveau })), reference[niveau]);
    assert.equal(empreinte(autre.creer({ niveau })), reference[niveau]);
  }
  for (const options of [undefined, null, {}, { niveau: -1 }, { niveau: 2 }, { niveau: '1' }, { niveau: NaN }]) {
    assert.equal(empreinte(module.creer(options)), reference[0], `Niveau de repli : ${String(options?.niveau)}`);
  }
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ niveau, temoin: Object.freeze({ valeur: 41 }) });
    const avant = JSON.stringify(options);
    assert.equal(empreinte(module.creer(options)), reference[niveau]);
    assert.equal(JSON.stringify(options), avant, 'Options modifiées');
  }
});

test('aucun objet, tableau, sommet, normale ou couleur partagé entre créations', () => {
  for (const niveau of [0, 1]) {
    const premier = module.creer({ niveau });
    const second = module.creer({ niveau });
    const objets = new WeakSet();
    parcourirObjets(premier, objet => objets.add(objet));
    parcourirObjets(second, objet => assert.ok(!objets.has(objet), 'Objet partagé entre créations'));
    const avant = empreinte(second);
    premier[0].tri[0][0][0] += 100;
    premier[0].couleur[0] = -1;
    premier[0].nom = 'modification-par-appelant';
    assert.equal(empreinte(second), avant, 'Une instance altère une autre');
    assert.equal(empreinte(module.creer({ niveau })), empreinte(niveaux[niveau]), 'État interne modifié');
  }
});
