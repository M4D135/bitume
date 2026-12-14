import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const fichier = new URL('../src/poste/pilote.js', import.meta.url);
const source = readFileSync(fichier, 'utf8');
const prefixe = 'poste-pilote-';
const rouge = [0.48, 0.035, 0.022];
const beige = [0.42, 0.34, 0.24];
const cuir = [0.035, 0.032, 0.030];
const soustraire = (a, b) => a.map((v, i) => v - b[i]);
const produit = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const longueur = a => Math.hypot(...a);
const distance = (a, b) => longueur(soustraire(a, b));
const total = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const serialiser = objet => JSON.stringify(objet);

function charger(conserver = false) {
  const contexte = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext(`
    Object.defineProperty(Math, 'random', { value() { throw new Error('Math.random interdit'); } });
    for (const nom of ['window', 'document', 'navigator', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'require']) {
      Object.defineProperty(globalThis, nom, { get() { throw new Error(nom + ' interdit'); } });
    }
  `, contexte);
  if (conserver) vm.runInContext(`
    globalThis.BITUME = { temoin: Object.freeze({ valeur: 17 }), poste: { dejaPresent: 'conserve' } };
  `, contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/pilote.js', timeout: 5000 });
  return {
    B: contexte.BITUME,
    creer(options) {
      contexte.optionsPilote = options;
      return vm.runInContext('BITUME.poste.pilote.creer(optionsPilote)', contexte, { timeout: 15000 });
    }
  };
}

function sommets(piece) {
  return piece.tri.flatMap(triangle => triangle.slice(0, 3));
}

function boite(piece) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const v of sommets(piece)) for (let i = 0; i < 3; i++) {
    min[i] = Math.min(min[i], v[i]); max[i] = Math.max(max[i], v[i]);
  }
  return { min, max, taille: max.map((v, i) => v - min[i]), centre: max.map((v, i) => (v + min[i]) / 2) };
}

function prendre(pieces, nom) {
  const piece = pieces.find(p => p.nom === prefixe + nom);
  assert.ok(piece, `pièce anatomique absente : ${nom}`);
  return piece;
}

function entre(valeur, min, max, message) {
  assert.ok(valeur >= min && valeur <= max, `${message} : ${valeur}, attendu entre ${min} et ${max}`);
}

function proche(valeur, attendu, tolerance, message) {
  assert.ok(Math.abs(valeur - attendu) <= tolerance, `${message} : ${valeur}, attendu ${attendu} ± ${tolerance}`);
}

function fermetureEtVolume(piece) {
  const b = boite(piece), origine = b.centre, aretes = new Map();
  // La quantification ne sert qu'à réunir la couture 0 / 2π à l'erreur flottante près.
  const cle = v => v.map(x => Math.round(x * 1e9)).join(',');
  let volume = 0;
  for (const t of piece.tri) {
    const p = t.slice(0, 3), k = p.map(cle);
    volume += produit(soustraire(p[0], origine), croix(soustraire(p[1], origine), soustraire(p[2], origine))) / 6;
    for (let i = 0; i < 3; i++) {
      const a = k[i], c = k[(i + 1) % 3], directe = a < c;
      const id = directe ? a + '|' + c : c + '|' + a;
      const e = aretes.get(id) || { nombre: 0, sens: 0 };
      e.nombre++; e.sens += directe ? 1 : -1; aretes.set(id, e);
    }
  }
  const ferme = Array.from(aretes.values()).every(e => e.nombre === 2 && e.sens === 0);
  return { ferme, volume };
}

const banc = charger();
const niveaux = [banc.creer({ niveau: 0 }), banc.creer({ niveau: 1 })];
const anatomie = ['bassin', 'torse', 'col'];
for (const cote of ['g', 'd']) for (const nom of ['bras', 'avant-bras', 'cuisse', 'jambe', 'bottine', 'gant']) {
  anatomie.push(nom + '-' + cote);
}

test('pilote autonome : une fabrique seule, sans dépendance, DOM, réseau ni hasard global', () => {
  assert.deepEqual(Object.keys(banc.B.poste), ['pilote']);
  assert.deepEqual(Object.keys(banc.B.poste.pilote), ['creer']);
  assert.equal(typeof banc.B.poste.pilote.creer, 'function');
  const existant = charger(true);
  assert.equal(existant.B.temoin.valeur, 17);
  assert.equal(existant.B.poste.dejaPresent, 'conserve');
  assert.ok(existant.creer({ niveau: 0 }).length > 0);
});

for (const niveau of [0, 1]) {
  test(`niveau ${niveau} : contrat exact, pièces anatomiques et matières linéaires`, () => {
    const pieces = niveaux[niveau];
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.deepEqual(Object.keys(piece).sort(), ['couleur', 'groupe', 'mat', 'nom', 'tri']);
      assert.equal(typeof piece.nom, 'string');
      assert.ok(piece.nom.startsWith(prefixe) && piece.nom.length > prefixe.length);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`); noms.add(piece.nom);
      assert.equal(piece.groupe, 'pilote');
      assert.ok(Number.isFinite(piece.mat) && piece.mat >= 0, `matière ${piece.nom}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      for (const canal of piece.couleur) assert.ok(Number.isFinite(canal) && canal >= 0 && canal <= 1);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `maillage vide : ${piece.nom}`);
    }
    for (const nom of anatomie) prendre(pieces, nom);
    for (const nom of ['bassin', 'torse', 'bras-g', 'bras-d', 'avant-bras-g', 'avant-bras-d', 'cuisse-g', 'cuisse-d', 'jambe-g', 'jambe-d']) {
      const p = prendre(pieces, nom);
      assert.equal(p.mat, 7); assert.deepEqual(Array.from(p.couleur), rouge);
    }
    for (const cote of ['g', 'd']) {
      const gant = prendre(pieces, 'gant-' + cote), bottine = prendre(pieces, 'bottine-' + cote);
      assert.equal(gant.mat, 29.25); assert.deepEqual(Array.from(gant.couleur), beige);
      assert.equal(bottine.mat, 29.25); assert.deepEqual(Array.from(bottine.couleur), cuir);
    }
  });

  test(`niveau ${niveau} : triangles finis, sans dégénérescence, normales unitaires et cohérentes`, () => {
    let lisses = 0, compte = 0;
    for (const piece of niveaux[niveau]) for (let i = 0; i < piece.tri.length; i++) {
      const t = piece.tri[i], contexte = `${piece.nom}, triangle ${i}`;
      assert.ok(Array.isArray(t) && t.length === 6, contexte);
      for (const v of t) {
        assert.ok(Array.isArray(v) && v.length === 3, contexte);
        assert.ok(v.every(Number.isFinite), contexte + ' : composante non finie');
      }
      const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aireDouble = longueur(face);
      assert.ok(aireDouble > 1e-14, contexte + ' : triangle dégénéré');
      for (const normale of t.slice(3)) {
        proche(longueur(normale), 1, 1e-8, contexte + ' : normale unitaire');
        assert.ok(produit(face, normale) / aireDouble >= -1e-9, contexte + ' : normale retournée');
      }
      if (distance(t[3], t[4]) > 1e-6 || distance(t[4], t[5]) > 1e-6) lisses++;
      compte++;
    }
    assert.ok(lisses > compte * 0.25, 'les surfaces courbes doivent porter des normales lissées');
  });

  test(`niveau ${niveau} : volumes anatomiques fermés et orientés vers l'extérieur`, () => {
    const obligatoires = new Set(anatomie.map(nom => prefixe + nom));
    for (const piece of niveaux[niveau]) {
      const controle = fermetureEtVolume(piece);
      if (obligatoires.has(piece.nom)) assert.ok(controle.ferme, piece.nom + ' : enveloppe anatomique ouverte');
      if (controle.ferme) assert.ok(controle.volume > 1e-14, piece.nom + ' : volume signé nul ou négatif');
    }
  });

  test(`niveau ${niveau} : bras et jambes conservent leurs longueurs réelles et leurs pivots`, () => {
    // Pivots calculés indépendamment de la fabrique : les deux chaînes osseuses
    // font 0.31 + 0.26 m et 0.43 + 0.42 m, jamais une mise à l'échelle vers la cible.
    for (const [cote, signe] of [['g', -1], ['d', 1]]) {
      const S = [0.12, 0.62, signe * 0.175];
      const E = [0.4132246178450511, 0.5206672720348795, signe * 0.19088498173216223];
      const W = [0.655, 0.605, signe * 0.1458];
      const H = [0.32, 0.20, signe * 0.102];
      const K = [0.7294516045331945, 0.3313125865821444, signe * 0.09947252095967164];
      const A = [1.13, 0.205, signe * 0.097];
      const segments = [
        ['bras', S, E, 0.31, 0.095], ['avant-bras', E, W, 0.26, 0.080],
        ['cuisse', H, K, 0.43, 0.140], ['jambe', K, A, 0.42, 0.100]
      ];
      for (const [nom, debut, fin, attendu, rayonMax] of segments) {
        const piece = prendre(niveaux[niveau], nom + '-' + cote), points = sommets(piece);
        const axe = soustraire(fin, debut).map(v => v / attendu);
        proche(distance(debut, fin), attendu, 1e-12, nom + ' : longueur de référence');
        let min = Infinity, max = -Infinity, distanceDebut = Infinity, distanceFin = Infinity;
        for (const p of points) {
          const relatif = soustraire(p, debut), abscisse = produit(relatif, axe);
          min = Math.min(min, abscisse); max = Math.max(max, abscisse);
          distanceDebut = Math.min(distanceDebut, distance(p, debut));
          distanceFin = Math.min(distanceFin, distance(p, fin));
          const rayon = longueur(relatif.map((v, i) => v - abscisse * axe[i]));
          assert.ok(rayon <= rayonMax, piece.nom + ' : membre disproportionné');
        }
        proche(min, 0, 5e-8, piece.nom + ' : début de segment');
        proche(max, attendu, 5e-8, piece.nom + ' : fin de segment');
        assert.ok(distanceDebut < 1e-8 && distanceFin < 1e-8, piece.nom + ' : pivots absents des bouchons');
      }
      entre(K[1] - H[1], 0.12, 0.15, 'genou effectivement relevé');
      entre(S[1] - E[1], 0.09, 0.11, 'coude effectivement fléchi');
    }
  });

  test(`niveau ${niveau} : bassin, torse, col, mains et bottines restent à l'échelle du pilote`, () => {
    const pieces = niveaux[niveau];
    const bassin = boite(prendre(pieces, 'bassin')), torse = boite(prendre(pieces, 'torse'));
    proche(bassin.centre[0], 0.32, 0.04, 'bassin x');
    proche(bassin.centre[1], 0.20, 0.04, 'bassin y');
    proche(bassin.centre[2], 0, 0.01, 'bassin centré');
    entre(bassin.taille[2], 0.24, 0.40, 'largeur du bassin');
    entre(torse.min[1], 0.20, 0.36, 'bas du torse');
    entre(torse.max[1], 0.615, 0.72, 'haut du torse');
    entre(torse.taille[2], 0.28, 0.46, 'largeur du torse');
    const col = boite(prendre(pieces, 'col'));
    proche(col.centre[0], 0.10, 0.045, 'cou x');
    entre(col.max[1], 0.72, 0.75, 'base du cou sans tête');
    for (const [cote, signe] of [['g', -1], ['d', 1]]) {
      const gant = boite(prendre(pieces, 'gant-' + cote));
      const prise = [0.74, 0.62, signe * 0.135];
      for (let i = 0; i < 3; i++) entre(prise[i], gant.min[i] - 0.025, gant.max[i] + 0.025, 'prise du volant ' + cote);
      const botte = boite(prendre(pieces, 'bottine-' + cote));
      entre(botte.taille[0], 0.23, 0.30, 'longueur de la bottine');
      entre(botte.taille[2], 0.07, 0.15, 'largeur de la bottine');
      entre(botte.max[0], 1.32, 1.38, 'avant de la bottine');
      // Le pédalier x=1.52 est hors de portée avec le bassin et les os demandés.
      // Ce manque explicite est préférable à une jambe artificiellement étirée.
      entre(1.52 - botte.max[0], 0.14, 0.20, 'écart assumé au pédalier');
    }
    const enveloppe = boite({ tri: pieces.flatMap(p => p.tri) });
    entre(enveloppe.min[0], -0.15, 0.15, 'arrière du torse');
    entre(enveloppe.max[0], 1.32, 1.38, 'longueur assise');
    entre(enveloppe.min[1], 0, 0.20, 'aucune pièce sous le sol');
    entre(enveloppe.max[1], 0.72, 0.75, 'pas de tête ni de casque dupliqué');
    entre(enveloppe.taille[2], 0.34, 0.60, 'largeur totale humaine');
  });
}

test('budgets : au plus 16000 / 2500 triangles et véritable réduction du niveau 1', () => {
  const [detail, loin] = niveaux.map(total);
  assert.ok(detail > 0 && detail <= 16000, `niveau 0 : ${detail} triangles`);
  assert.ok(loin > 0 && loin <= 2500, `niveau 1 : ${loin} triangles`);
  assert.ok(loin < detail * 0.5, 'le niveau 1 doit réellement alléger le maillage');
  for (const nom of anatomie) assert.ok(prendre(niveaux[1], nom).tri.length < prendre(niveaux[0], nom).tri.length, nom + ' : niveau inchangé');
});

test('déterminisme : appels répétés, contexte neuf et options non modifiées', () => {
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ niveau });
    const attendu = serialiser(niveaux[niveau]);
    assert.equal(serialiser(banc.creer(options)), attendu);
    assert.equal(serialiser(charger().creer(options)), attendu);
    assert.deepEqual(options, { niveau });
  }
  assert.equal(serialiser(banc.creer()), serialiser(niveaux[0]), 'niveau détaillé par défaut');
  assert.equal(serialiser(banc.creer(null)), serialiser(niveaux[0]), 'options nulles : niveau détaillé');
  assert.equal(serialiser(banc.creer({})), serialiser(niveaux[0]), 'options vides : niveau détaillé');
});

test('isolation : modifier une sortie ne contamine aucun appel ni aucun niveau', () => {
  const iso = charger(), debut = iso.creer({ niveau: 0 }), second = iso.creer({ niveau: 0 });
  const intact = serialiser(second), loin = serialiser(iso.creer({ niveau: 1 }));
  debut[0].tri[0][0][0] = 900;
  debut[0].tri[0][3][1] = 800;
  debut[0].couleur[0] = 700;
  debut[0].nom = 'modifie';
  debut[0].tri.pop();
  debut.pop();
  assert.equal(serialiser(second), intact, 'deux sorties ne partagent pas leurs tableaux');
  assert.equal(serialiser(iso.creer({ niveau: 0 })), intact, 'la fabrique ne réemploie pas une sortie modifiée');
  assert.equal(serialiser(iso.creer({ niveau: 1 })), loin, 'la sortie détaillée ne contamine pas le niveau 1');
});
