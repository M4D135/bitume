// Contrat de livraison de l'habitacle : mètres, palette linéaire et deux niveaux.
// Aucun moteur ni module du jeu n'est nécessaire pour construire ces maillages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('../src/poste/habitacle.js', import.meta.url), 'utf8');
let controles = 0;
function verifier(nom, action) {
  try { action(); controles++; console.log(`ok  ${nom}`); }
  catch (erreur) { console.error(`FAIL ${nom}: ${erreur.message}`); process.exit(1); }
}
function charger() {
  const interdit = nom => () => { throw new Error(`${nom} interdit dans un générateur pur`); };
  const maths = Object.create(Math);
  Object.defineProperty(maths, 'random', { value: interdit('Math.random') });
  const temoin = Object.freeze({ intact: true });
  const contexte = { Math: Object.freeze(maths), BITUME: { temoin, poste: { temoin } } };
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket',
    'require', 'Date', 'performance']) {
    Object.defineProperty(contexte, nom, { get: interdit(nom) });
  }
  createContext(contexte, { codeGeneration: { strings: false, wasm: false } });
  runInContext(source, contexte, { filename: 'src/poste/habitacle.js', timeout: 5000 });
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.equal(typeof contexte.BITUME.poste.habitacle?.creer, 'function');
  return contexte.BITUME.poste.habitacle;
}

const modele = charger();
const niveaux = [0, 1].map(niveau => modele.creer(Object.freeze({ niveau })));
const palettes = new Map([
  [29.25, [0.030, 0.028, 0.026]],
  [7, [0.42, 0.035, 0.022]],
  [7.375, [0.028, 0.027, 0.026]],
  [1.125, [0.36, 0.35, 0.34]],
]);
const total = pieces => pieces.reduce((n, piece) => n + piece.tri.length, 0);
const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function boite(pieces) {
  assert.ok(pieces.length, 'sous-ensemble absent');
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (const p of tri.slice(0, 3)) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  }
  return { min, max };
}
function pres(obtenu, attendu, tolerance, nom) {
  assert.ok(Math.abs(obtenu - attendu) <= tolerance,
    `${nom} : ${obtenu} m, attendu ${attendu} ± ${tolerance} m`);
}
function choisir(pieces, motif) {
  return pieces.filter(p => motif.test(p.nom) && !/couture|passepoil/.test(p.nom));
}

verifier('chargement autonome et absence de dépendances au contexte du jeu', () => {
  const vide = { Math: Object.freeze(Object.assign(Object.create(Math), {
    random() { throw new Error('Math.random interdit'); },
  })) };
  createContext(vide);
  runInContext(source, vide, { timeout: 5000 });
  assert.ok(total(vide.BITUME.poste.habitacle.creer({ niveau: 1 })) > 0);
});

for (const niveau of [0, 1]) {
  const pieces = niveaux[niveau];
  verifier(`niveau ${niveau} : format, noms uniques, groupe, matières et couleurs linéaires`, () => {
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    const noms = new Set();
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-habitacle-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`); noms.add(piece.nom);
      assert.equal(piece.groupe, 'habitacle');
      assert.ok(palettes.has(piece.mat), `${piece.nom} : matière inattendue ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
      assert.deepEqual(Array.from(piece.couleur), palettes.get(piece.mat), `${piece.nom} : palette`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} vide`);
      for (const tri of piece.tri) {
        assert.ok(Array.isArray(tri) && tri.length === 6, `${piece.nom} : triangle mal formé`);
        for (const vecteur of tri) {
          assert.ok(Array.isArray(vecteur) && vecteur.length === 3);
          assert.ok(vecteur.every(Number.isFinite), `${piece.nom} : NaN/Infinity`);
        }
      }
    }
    assert.deepEqual([...new Set(pieces.map(p => p.mat))].sort(), [...palettes.keys()].sort());
  });

  verifier(`niveau ${niveau} : normales unitaires, faces non dégénérées et sens direct`, () => {
    for (const piece of pieces) for (const tri of piece.tri) {
      const face = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-14, `${piece.nom} : face dégénérée`);
      for (const normale of tri.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) < 1e-6,
          `${piece.nom} : normale non unitaire`);
        const orientation = scal(face, normale) / aireDouble;
        assert.ok(orientation > 1e-8, `${piece.nom} : normale individuelle à l'envers`);
      }
    }
  });

  verifier(`niveau ${niveau} : budget de triangles`, () => {
    const budget = niveau === 0 ? 9000 : 1500;
    assert.ok(total(pieces) <= budget, `${total(pieces)} triangles > ${budget}`);
  });

  verifier(`niveau ${niveau} : volumes fermés orientés vers l'extérieur`, () => {
    for (const piece of pieces) {
      const aretes = new Map(), cle = p => p.map(v => Math.round(v * 1e8)).join(',');
      for (const tri of piece.tri) for (let i = 0; i < 3; i++) {
        const a = cle(tri[i]), b = cle(tri[(i + 1) % 3]);
        assert.notEqual(a, b, `${piece.nom} : arête écrasée à 10 nm`);
        const identifiant = a < b ? a + '|' + b : b + '|' + a;
        const compte = aretes.get(identifiant) || { nombre: 0, sens: 0 };
        compte.nombre++; compte.sens += a < b ? 1 : -1;
        aretes.set(identifiant, compte);
      }
      for (const [arete, compte] of aretes) {
        assert.equal(compte.nombre, 2, `${piece.nom} : arête ouverte ou non-manifold ${arete}`);
        assert.equal(compte.sens, 0, `${piece.nom} : faces adjacentes incohérentes ${arete}`);
      }
      // Une coque entièrement retournée pourrait garder normales et faces d'accord.
      // Le volume signé distingue ce cas ; les coutures sont aussi des tubes capés.
      const volume = piece.tri.reduce((somme, tri) =>
        somme + scal(tri[0], croix(tri[1], tri[2])) / 6, 0);
      assert.ok(volume > 1e-14, `${piece.nom} : volume signé ${volume}`);
    }
  });

  verifier(`niveau ${niveau} : dossier, appuie-tête et joues à l'échelle`, () => {
    const dossier = boite(choisir(pieces, /-dossier(?:-|$)/));
    pres(dossier.min[0], 0.02, 0.001, 'arrière du dossier');
    pres(dossier.max[0], 0.14, 0.001, 'avant du dossier');
    pres(dossier.max[1], 0.86, 0.001, 'sommet du dossier');
    const tete = boite(choisir(pieces, /-appuie-tete(?:-|$)/));
    assert.ok(tete.min[1] > 0.6 && tete.max[1] <= 0.861, 'appuie-tête hors du haut du siège');
    assert.ok(tete.max[1] - tete.min[1] > 0.06, 'appuie-tête sans épaisseur verticale');
    assert.ok(tete.max[0] - tete.min[0] > 0.02, 'appuie-tête non rembourré');
    const joues = choisir(pieces, /-joue(?:-|$)/);
    assert.ok(joues.length >= 2, 'deux joues latérales attendues');
    assert.ok(joues.some(p => boite([p]).max[2] < 0), 'joue gauche absente');
    assert.ok(joues.some(p => boite([p]).min[2] > 0), 'joue droite absente');
  });

  verifier(`niveau ${niveau} : ouverture et bourrelet de 26 mm`, () => {
    const bord = boite(choisir(pieces, /-bourrelet(?:-|$)/));
    // Les cotes d'ouverture désignent l'axe du bourrelet rond (rayon 13 mm).
    pres(bord.min[0], 0.10 - 0.013, 0.001, 'bord arrière');
    pres(bord.max[0], 1.20 + 0.013, 0.001, 'bord avant');
    pres(bord.min[2], -0.27 - 0.013, 0.001, 'demi-largeur gauche');
    pres(bord.max[2], 0.27 + 0.013, 0.001, 'demi-largeur droite');
    pres((bord.min[1] + bord.max[1]) / 2, 0.62, 0.0001, 'hauteur du bord');
    pres(bord.max[1] - bord.min[1], 0.026, 0.001, 'diamètre du cuir');
  });

  verifier(`niveau ${niveau} : arceau de 38 mm, sommet à 1,08 m et deux jambes arrière`, () => {
    const arceau = boite(choisir(pieces, /-arceau(?:-|$)/));
    pres(arceau.max[1], 1.08, 0.001, 'sommet arceau');
    pres((arceau.min[0] + arceau.max[0]) / 2, -0.18, 0.0001, 'axe arceau');
    pres(arceau.max[0] - arceau.min[0], 0.038, 0.001, 'diamètre tube');
    const jambes = choisir(pieces, /-jambe-force(?:-|$)/);
    assert.equal(jambes.length, 2, 'deux jambes de force attendues');
    for (const jambe of jambes) {
      const b = boite([jambe]);
      assert.equal(jambe.mat, 7.375);
      assert.ok(b.min[0] < -0.5 && b.max[0] > -0.22, `${jambe.nom} : inclinaison arrière`);
      assert.ok(b.max[1] > 0.85 && b.min[1] < 0.7, `${jambe.nom} : appui arrière`);
    }
    assert.ok(jambes.some(p => boite([p]).max[2] < 0), 'jambe gauche absente');
    assert.ok(jambes.some(p => boite([p]).min[2] > 0), 'jambe droite absente');
  });

  verifier(`niveau ${niveau} : quatre brins rouges, assise et boucles métalliques`, () => {
    const brins = choisir(pieces, /-harnais(?:-|$)/).filter(p => p.mat === 7);
    assert.equal(brins.length, 4, 'harnais à quatre brins attendu');
    const assise = boite(choisir(pieces, /-assise(?:-|$)/));
    for (const brin of brins) {
      const b = boite([brin]);
      assert.ok(b.min[1] <= assise.max[1] + 0.04, `${brin.nom} : ne rejoint pas l'assise`);
      assert.ok(b.min[2] >= -0.283 && b.max[2] <= 0.283, `${brin.nom} : hors ouverture`);
    }
    const boucles = choisir(pieces, /-boucle(?:-|$)/);
    assert.ok(boucles.length > 0, 'boucles absentes');
    assert.ok(boucles.every(p => p.mat === 1.125), 'boucle non métallique');
  });

  verifier(`niveau ${niveau} : déterminisme et sorties indépendantes`, () => {
    const attendu = JSON.stringify(pieces);
    assert.equal(JSON.stringify(modele.creer({ niveau })), attendu);
    assert.equal(JSON.stringify(charger().creer({ niveau })), attendu);
    const copie = modele.creer({ niveau });
    copie[0].tri[0][0][0] = 12345;
    copie[0].couleur[0] = 1;
    assert.equal(JSON.stringify(modele.creer({ niveau })), attendu, 'état partagé entre appels');
    assert.equal(JSON.stringify(pieces), attendu, 'une sortie antérieure a été modifiée');
  });
}

verifier('le niveau 1 allège les triangles sans déplacer la silhouette', () => {
  assert.ok(total(niveaux[1]) < total(niveaux[0]));
  const a = boite(niveaux[0]), b = boite(niveaux[1]);
  for (let k = 0; k < 3; k++) {
    pres(a.min[k], b.min[k], 0.002, `minimum axe ${k}`);
    pres(a.max[k], b.max[k], 0.002, `maximum axe ${k}`);
  }
});

console.log(`Habitacle : ${controles} contrôles réussis ; niveau 0 ${total(niveaux[0])} triangles, niveau 1 ${total(niveaux[1])}.`);
