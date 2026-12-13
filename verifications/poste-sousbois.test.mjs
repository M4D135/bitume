// BITUME — sous-bois procédural : contrat des pièces, reproductibilité et implantation.
// Exécution autonome : node verifications/poste-sousbois.test.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/sousbois.js', import.meta.url), 'utf8');
const interdit = nom => () => { throw new Error(`Dépendance interdite : ${nom}`); };
const hasardInterdit = Object.create(Math);
Object.defineProperty(hasardInterdit, 'random', { value: interdit('Math.random') });
const temoin = Object.freeze({ intact: true });
const bac = { Math: hasardInterdit, BITUME: { autreModule: temoin, poste: { autrePiece: temoin } } };
for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket', 'OffscreenCanvas'])
  Object.defineProperty(bac, nom, { get: interdit(nom) });
vm.createContext(bac);
vm.runInContext(source, bac, { filename: fileURLToPath(new URL('../src/poste/sousbois.js', import.meta.url)) });
const creer = bac.BITUME.poste.sousbois.creer;

let compte = 0, attendus = 0;
function verifier(nom, action) {
  attendus++;
  try { action(); compte++; console.log(`ok  ${nom}`); }
  catch (erreur) { console.error(`FAIL ${nom}: ${erreur.stack || erreur.message}`); process.exitCode = 1; }
}
const options = Object.freeze({ graine: 40597, longueur: 5, largeur: 2, bord: 3.8, debut: -1, densite: 1, detail: 'moyen' });
const total = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const empreinte = pieces => {
  const h = createHash('sha256');
  for (const piece of pieces) h.update(JSON.stringify(piece));
  return h.digest('hex');
};
const soustraire = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const proche = (a, b, message, epsilon = 1e-8) => assert.ok(Math.abs(a - b) < epsilon, `${message} : ${a} / ${b}`);
function* sommets(pieces) { for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) yield t[i]; }
function verifierMaillage(pieces) {
  assert.ok(Array.isArray(pieces) && pieces.length > 0);
  const noms = new Set();
  for (const piece of pieces) {
    assert.equal(typeof piece.nom, 'string');
    assert.ok(piece.nom.length > 0 && !noms.has(piece.nom), `nom vide ou répété : ${piece.nom}`);
    noms.add(piece.nom);
    assert.ok(Array.isArray(piece.color) && piece.color.length === 3, `${piece.nom} : couleur RGB`);
    assert.ok(piece.color.every(c => Number.isFinite(c) && c >= 0 && c <= 1), `${piece.nom} : couleur bornée`);
    assert.ok(Number.isFinite(piece.mat), `${piece.nom} : matériau`);
    assert.ok(Number.isFinite(piece.rugosite) && piece.rugosite >= 0 && piece.rugosite <= 1, `${piece.nom} : rugosité`);
    assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : triangles`);
    for (const t of piece.tri) {
      assert.equal(t.length, 6, `${piece.nom} : trois sommets et trois normales`);
      for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), `${piece.nom} : vecteur fini`);
      const face = croix(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
      const aire2 = Math.hypot(...face);
      assert.ok(aire2 > 1e-14, `${piece.nom} : triangle dégénéré`);
      for (let i = 3; i < 6; i++) {
        proche(Math.hypot(...t[i]), 1, `${piece.nom} : normale unitaire`, 1e-6);
        assert.ok(scalaire(face, t[i]) / aire2 > 1e-6, `${piece.nom} : normale opposée à la face`);
      }
    }
  }
}

let base;
verifier('chargement et génération sans navigateur, réseau, carène ni hasard global', () => {
  assert.equal(typeof creer, 'function');
  assert.equal(bac.BITUME.autreModule, temoin);
  assert.equal(bac.BITUME.poste.autrePiece, temoin);
  assert.equal(bac.BITUME.carene, undefined);
  base = creer(options);
  assert.ok(total(base) > 0);
});

verifier('triangles non dégénérés, normales orientées et matériaux valides', () => verifierMaillage(base));

verifier('même graine reproductible ; une autre graine change la géométrie', () => {
  assert.equal(empreinte(creer(options)), empreinte(base));
  assert.notEqual(empreinte(creer({ ...options, graine: options.graine + 1 })), empreinte(base));
  const { graine, ...sansGraine } = options;
  assert.equal(empreinte(creer({ ...sansGraine, seed: graine })), empreinte(base));
  assert.notEqual(empreinte(creer({ ...options, graine: 0 })), empreinte(creer({ ...options, graine: 1 })));
});

verifier('options gelées conservées et aucune contamination entre deux appels', () => {
  const origine = Object.freeze([1, 2, 3]);
  const o = Object.freeze({ ...options, origine });
  const avant = JSON.stringify(o);
  creer(o);
  assert.equal(JSON.stringify(o), avant);
  const copie = creer(options);
  copie[0].tri[0][0][0] += 100;
  copie[0].color[0] = 1;
  copie[0].nom = 'modifié par appelant';
  assert.equal(empreinte(creer(options)), empreinte(base));
});

verifier('tous les sommets restent hors route et dans la bande demandée', () => {
  for (const v of sommets(base)) {
    assert.ok(Math.abs(v[0]) >= options.bord - 1e-8, `empiètement route : x=${v[0]}`);
    assert.ok(Math.abs(v[0]) <= options.bord + options.largeur + 1e-8, `largeur dépassée : x=${v[0]}`);
    assert.ok(v[2] >= options.debut - 1e-8 && v[2] <= options.debut + options.longueur + 1e-8, `longueur dépassée : z=${v[2]}`);
    assert.ok(v[1] >= -.10 && v[1] <= 2.0, `hauteur excessive : y=${v[1]}`);
  }
});

verifier('choix gauche et droite sans repeindre le côté opposé', () => {
  const gauche = creer({ ...options, cote: 'gauche' }), droite = creer({ ...options, cote: 'droite' });
  assert.ok(gauche.length > 0 && droite.length > 0);
  for (const v of sommets(gauche)) assert.ok(v[0] <= -options.bord + 1e-8);
  for (const v of sommets(droite)) assert.ok(v[0] >= options.bord - 1e-8);
  assert.equal(total(gauche) + total(droite), total(base), 'les deux côtés sont indépendants');
  const gaucheRefletee = [...sommets(gauche)].map(v => [-v[0], v[1], v[2]]);
  assert.notEqual(JSON.stringify(gaucheRefletee), JSON.stringify([...sommets(droite)]), 'éviter une plantation en miroir');
});

verifier('densité nulle : humus seul ; densité réduite : moins de végétation', () => {
  const vide = creer({ ...options, densite: 0 });
  assert.ok(vide.length > 0 && vide.every(p => /humus/.test(p.nom)));
  assert.ok(total(vide) < total(base));
  const clair = creer({ ...options, densite: .45 });
  assert.ok(total(clair) > total(vide) && total(clair) < total(base));
});

verifier('dimensions nulles ou négatives : aucun triangle', () => {
  for (const variation of [{ longueur: 0 }, { largeur: 0 }, { longueur: -1 }, { largeur: -1 }])
    assert.equal(creer({ ...options, ...variation }).length, 0);
});

verifier('bandes étroites : humus et feuilles contenus, sans plantes démesurées', () => {
  for (const dimensions of [{ largeur: .005, longueur: 5 }, { largeur: 2, longueur: .005 }]) {
    const o = { ...options, ...dimensions, detail: 'leger' };
    const pieces = creer(o);
    assert.ok(pieces.length > 0);
    assert.ok(pieces.every(p => /humus|feuilles/.test(p.nom)), 'plante ou branche trop large pour la bande');
    verifierMaillage(pieces);
    for (const v of sommets(pieces)) {
      assert.ok(Math.abs(v[0]) >= o.bord - 1e-8 && Math.abs(v[0]) <= o.bord + o.largeur + 1e-8,
        `bande étroite : x=${v[0]}, largeur=${o.largeur}`);
      assert.ok(v[2] >= o.debut - 1e-8 && v[2] <= o.debut + o.longueur + 1e-8,
        `bande courte : z=${v[2]}, longueur=${o.longueur}`);
    }
  }
});

verifier('valeurs numériques non finies : repli documenté, sans NaN dans les pièces', () => {
  const repli = creer({ ...options, bord: NaN, densite: Infinity, cap: NaN });
  assert.equal(empreinte(repli), empreinte(base));
});

verifier('translation et rotation rigides des positions et des normales', () => {
  const origine = [7, 1.25, -4], cap = .73, c = Math.cos(cap), s = Math.sin(cap);
  const place = creer({ ...options, origine, cap });
  assert.equal(place.length, base.length);
  for (let p = 0; p < base.length; p++) {
    assert.equal(place[p].tri.length, base[p].tri.length);
    for (let t = 0; t < base[p].tri.length; t += 13) {
      for (let j = 0; j < 6; j++) {
        const a = base[p].tri[t][j], b = place[p].tri[t][j], o = j < 3 ? origine : [0, 0, 0];
        proche(b[0], c * a[0] + s * a[2] + o[0], 'rotation x');
        proche(b[1], a[1] + o[1], 'translation y');
        proche(b[2], -s * a[0] + c * a[2] + o[2], 'rotation z');
      }
    }
  }
});

verifier('terrain constant : toute la végétation et le sol suivent la même altitude', () => {
  const haut = creer({ ...options, terrain: () => 1.7 });
  assert.equal(haut.length, base.length);
  for (let p = 0; p < base.length; p++) {
    assert.equal(haut[p].tri.length, base[p].tri.length);
    for (let t = 0; t < base[p].tri.length; t += 11) for (let j = 0; j < 6; j++) {
      const a = base[p].tri[t][j], b = haut[p].tri[t][j];
      proche(b[0], a[0], 'terrain constant x');
      proche(b[1], a[1] + (j < 3 ? 1.7 : 0), 'terrain constant y');
      proche(b[2], a[2], 'terrain constant z');
    }
  }
});

verifier('nappe de sol sur pente affine, sans flottement ni normale invalide', () => {
  const terrain = (x, z) => .08 * x - .04 * z + .3;
  const plat = creer({ ...options, densite: 0 }), pente = creer({ ...options, densite: 0, terrain });
  assert.equal(pente.length, plat.length);
  for (let p = 0; p < plat.length; p++) {
    assert.equal(pente[p].tri.length, plat[p].tri.length);
    for (let t = 0; t < plat[p].tri.length; t++) for (let j = 0; j < 3; j++) {
      const a = plat[p].tri[t][j], b = pente[p].tri[t][j];
      proche(b[1] - a[1], terrain(a[0], a[2]), 'sol sur terrain affine');
    }
  }
  verifierMaillage(pente);
});

verifier('bois mort couché sur pente : écorce proche du terrain sur toute sa longueur', () => {
  const terrain = (x, z) => .15 * x + .075 * z;
  const pieces = creer({ graine: 7, longueur: 5, largeur: 2, detail: 'moyen', terrain });
  const branches = pieces.filter(p => p.nom.includes('branches'));
  assert.ok(branches.length > 0, 'bois mort présent sur cette graine');
  for (const v of sommets(branches)) {
    const hauteur = v[1] - terrain(v[0], v[2]);
    // Marge basse pour le relief d'humus ; marge haute pour diamètre et fourches.
    assert.ok(hauteur >= -.025 && hauteur < .14, `bois enterré ou suspendu : ${hauteur} m au-dessus du terrain`);
  }
  verifierMaillage(branches);
});

verifier('terrain invalide refusé explicitement', () => {
  for (const valeur of [NaN, Infinity, -Infinity, undefined])
    assert.throws(() => creer({ ...options, terrain: () => valeur }), /terrain|hauteur|fini/i);
});

verifier('niveaux de détail : coût croissant et géométrie valide en mode léger', () => {
  const leger = creer({ ...options, detail: 'leger' }), fin = creer({ ...options, detail: 'fin' });
  assert.ok(total(leger) < total(base) && total(base) < total(fin), `coûts ${total(leger)}, ${total(base)}, ${total(fin)}`);
  verifierMaillage(leger);
});

verifier('feuilles mortes réellement visibles des deux côtés', () => {
  const feuilles = base.filter(p => /feuilles/.test(p.nom));
  assert.ok(feuilles.length > 0);
  const faces = new Map();
  const cle = v => v.map(x => x.toFixed(8)).join(',');
  for (const piece of feuilles) for (const t of piece.tri) {
    const k = [cle(t[0]), cle(t[1]), cle(t[2])].sort().join('|');
    const normales = faces.get(k) || [];
    normales.push(t[3]); faces.set(k, normales);
  }
  let doubles = 0;
  for (const normales of faces.values())
    if (normales.some((a, i) => normales.some((b, j) => i !== j && scalaire(a, b) < -.95))) doubles++;
  assert.ok(doubles / faces.size > .95, `${doubles}/${faces.size} faces ont un envers`);
});

verifier('configuration par défaut : six familles présentes et coût borné', () => {
  const pieces = creer();
  for (const famille of ['humus', 'feuilles', 'fougeres', 'buissons', 'tiges', 'branches'])
    assert.ok(pieces.some(p => p.nom.includes(famille) && p.tri.length), `famille absente : ${famille}`);
  // Marge pour les contours irréguliers ajoutés après la deuxième comparaison visuelle.
  assert.ok(total(pieces) < 450000, `budget inattendu : ${total(pieces)} triangles`);
  verifierMaillage(pieces);
  console.log(`    Défaut : ${pieces.length} pièces, ${total(pieces)} triangles.`);
});

if (process.exitCode) console.error(`${compte}/${attendus} contrôles sous-bois réussis.`);
else console.log(`${compte} contrôles sous-bois réussis.`);
