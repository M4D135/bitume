// BITUME — accotement pur : géométrie, raccords et budgets des tronçons de 20 m.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
require('../src/carene.js');
require('../src/poste/accotement.js');
const creer = globalThis.BITUME.poste.accotement.creer;
const source = readFileSync(new URL('../src/poste/accotement.js', import.meta.url), 'utf8');
const points = Object.freeze(Array.from({ length: 22 }, (_, i) => Object.freeze([i * 2, 0, 0])));
const options = Object.freeze({ points, largeur: 10, cote: 'droite', graine: 12345, saison: 'automne' });
const detail = creer(options), leger = creer({ ...options, niveau: 'leger' });
let controles = 0;
const verifier = (nom, fn) => { fn(); controles++; console.log('ok ' + nom); };
const proche = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const sous = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const empreinte = a => createHash('sha256').update(JSON.stringify(a)).digest('hex');
const pieces = troncons => troncons.flatMap(t => t.pieces);
const compte = troncon => troncon.pieces.reduce((n, p) => n + p.tri.length, 0);
const libelle = p => `${p.groupe} ${p.nom}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const choisir = (troncon, motif, sauf = /$^/) => troncon.pieces.filter(p => motif.test(libelle(p)) && !sauf.test(libelle(p)));
const sommets = ps => ps.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const cle = a => a.map(v => Math.round(v * 1e7)).join(',');

function verifierGeometrie(troncons, budget) {
  for (const [i, t] of troncons.entries()) {
    assert.ok(Number.isFinite(t.debut) && Number.isFinite(t.fin) && t.fin > t.debut);
    assert.ok(t.fin - t.debut <= 20 + 1e-8);
    if (i) proche(t.debut, troncons[i - 1].fin);
    assert.ok(compte(t) > 0 && compte(t) <= budget, `${compte(t)} triangles, budget ${budget}`);
    const noms = new Set();
    for (const p of t.pieces) {
      assert.equal(typeof p.nom, 'string'); assert.ok(p.nom.length);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`); noms.add(p.nom);
      assert.equal(typeof p.groupe, 'string'); assert.ok(p.groupe.length);
      assert.ok([1.125, 7.25, 7, 27.25].includes(p.mat), `matière ${p.mat}`);
      assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3);
      assert.ok(p.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `pièce vide : ${p.nom}`);
      for (const tri of p.tri) {
        assert.equal(tri.length, 6);
        for (const v of tri) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), p.nom);
        const face = croix(sous(tri[1], tri[0]), sous(tri[2], tri[0]));
        const aire = Math.hypot(...face);
        assert.ok(aire > 1e-13, `triangle dégénéré : ${p.nom}`);
        for (const n of tri.slice(3)) {
          proche(Math.hypot(...n), 1, 1e-7);
          assert.ok(scal(n, face) > aire * 1e-7, `normale retournée : ${p.nom}`);
        }
      }
    }
  }
}

verifier('contrat, normales unitaires et faces orientées ; détail ≤ 22 000 triangles par tronçon', () => {
  verifierGeometrie(detail, 22000);
  assert.deepEqual(detail.map(t => [t.debut, t.fin]), [[0, 20], [20, 40], [40, 42]]);
});

verifier('version légère ≤ 2 500 triangles par tronçon, avec toutes les familles visibles', () => {
  verifierGeometrie(leger, 2500);
  assert.deepEqual(leger.map(t => [t.debut, t.fin]), detail.map(t => [t.debut, t.fin]));
  for (const motif of [/vibreur/, /ligne/, /herbe/, /feuille/, /glissiere/, /poteau/, /boulon/]) {
    assert.ok(choisir(leger[0], motif).length, `famille absente : ${motif}`);
  }
  assert.ok(compte(leger[0]) < compte(detail[0]));
  assert.equal(empreinte(creer({ ...options, niveau: 0 })), empreinte(leger));
  assert.equal(empreinte(creer({ ...options, niveau: 1 })), empreinte(detail));
});

verifier('résultat déterministe, graine effective et options laissées intactes', () => {
  assert.equal(empreinte(creer(options)), empreinte(detail));
  assert.notEqual(empreinte(creer({ ...options, graine: 54321 })), empreinte(detail));
  const texte = { ...options, points: [[0, 0, 0], [2, 0, 0]], graine: 'foret-automne' };
  assert.equal(empreinte(creer(texte)), empreinte(creer(texte)));
  assert.deepEqual(points, Array.from({ length: 22 }, (_, i) => [i * 2, 0, 0]));
});

verifier('module exécutable sans DOM, image, réseau ni hasard global', () => {
  const math = Object.create(Math);
  math.random = () => { throw new Error('Math.random interdit'); };
  const contexte = { Math: math };
  for (const nom of ['window', 'document', 'Image', 'fetch', 'XMLHttpRequest', 'WebSocket']) {
    Object.defineProperty(contexte, nom, { get() { throw new Error(`${nom} interdit`); } });
  }
  vm.runInNewContext(readFileSync(new URL('../src/carene.js', import.meta.url), 'utf8'), contexte);
  vm.runInNewContext(source, contexte);
  const a = contexte.BITUME.poste.accotement.creer({ ...options, points: [[0, 0, 0], [2, 0, 0]], niveau: 0 });
  assert.ok(a.length === 1 && a[0].pieces.length > 0);
});

verifier('raccords des bandes à 20 et 40 m : positions et normales identiques aux deux niveaux', () => {
  for (const troncons of [detail, leger]) for (let i = 1; i < troncons.length; i++) {
    const s = troncons[i].debut;
    for (const motif of [/ligne/, /vibreur/, /glissiere/]) {
      const bord = troncon => {
        const res = new Set();
        for (const p of choisir(troncon, motif, /eclat|usure|joint|poteau|boulon|rouille/)) {
          for (const t of p.tri) for (let k = 0; k < 3; k++) {
            // Une éventuelle fermeture de volume a une normale longitudinale propre.
            if (Math.abs(t[k][0] - s) < 1e-7 && Math.abs(t[k + 3][0]) < .8) {
              res.add(cle(t[k]) + '/' + cle(t[k + 3]));
            }
          }
        }
        return [...res].sort();
      };
      const a = bord(troncons[i - 1]), b = bord(troncons[i]);
      assert.ok(a.length > 0 && b.length > 0, `aucun raccord ${motif} à ${s} m`);
      assert.deepEqual(a, b, `raccord ${motif} à ${s} m`);
    }
  }
});

verifier('raccord en courbe à 20 m : toutes les positions communes gardent leurs normales', () => {
  const courbe = Array.from({ length: 14 }, (_, i) => {
    const a = i * 2 / 30;
    return [30 * Math.sin(a), .15 * Math.sin(a), 30 * (1 - Math.cos(a))];
  });
  for (const niveau of [0, 1]) for (const cote of ['gauche', 'droite']) {
    const a = creer({ ...options, points: courbe, cote, niveau });
    proche(a[0].fin, 20); proche(a[1].debut, 20);
    const ligneDroite = niveau ? detail : leger;
    for (const motif of [/ligne/, /vibreur/, /glissiere/]) {
      const sauf = /eclat|usure|joint|poteau|boulon|rouille/;
      const sommetsNormales = troncon => {
        const m = new Map();
        for (const p of choisir(troncon, motif, sauf)) for (const t of p.tri) for (let k = 0; k < 3; k++) {
          const position = cle(t[k]);
          if (!m.has(position)) m.set(position, new Set());
          m.get(position).add(cle(t[k + 3]));
        }
        return m;
      };
      const avant = sommetsNormales(a[0]), apres = sommetsNormales(a[1]);
      const communs = [...avant.keys()].filter(p => apres.has(p));
      const sectionDroite = new Set(sommets(choisir(ligneDroite[0], motif, sauf))
        .filter(p => Math.abs(p[0] - 20) < 1e-7).map(cle));
      assert.ok(sectionDroite.size > 0);
      assert.equal(communs.length, sectionDroite.size, `section complète de ${motif}, ${cote}, niveau ${niveau}`);
      for (const p of communs) assert.deepEqual([...avant.get(p)].sort(), [...apres.get(p)].sort(), `normales ${motif} au raccord courbe`);
    }
  }
});

verifier('ligne de 12 cm et vibreur de 1 m bombé de 4 cm, en mètres', () => {
  const ligne = sommets(choisir(detail[0], /ligne/, /usure|eclat/));
  assert.ok(ligne.length);
  proche(Math.max(...ligne.map(v => v[2])) - Math.min(...ligne.map(v => v[2])), .12, 1e-6);
  const vibreur = sommets(choisir(detail[0], /vibreur/, /usure|eclat|joint/));
  assert.ok(vibreur.length);
  const z = vibreur.map(v => v[2]), y = vibreur.map(v => v[1]);
  assert.ok(Math.max(...z) - Math.min(...z) <= 1.02 && Math.max(...z) - Math.min(...z) >= .95);
  proche(Math.max(...y), .04, .005);
});

verifier('alternance rouge et blanc ancrée tous les 1,5 m, sans redémarrage aux tronçons', () => {
  const rouge = [.42, .035, .02], blanc = [.58, .54, .47];
  const couleurEst = (a, b) => a.every((v, k) => Math.abs(v - b[k]) < 1e-9);
  const teintes = new Map();
  for (const p of pieces(detail)) {
    const indice = couleurEst(p.couleur, rouge) ? 0 : couleurEst(p.couleur, blanc) ? 1 : -1;
    if (indice < 0 || !/vibreur/.test(libelle(p))) continue;
    for (const t of p.tri) {
      const s = (t[0][0] + t[1][0] + t[2][0]) / 3;
      // Les faces des joints sont à une frontière, sans surface peinte à attribuer.
      if (Math.abs(s / 1.5 - Math.round(s / 1.5)) < 1e-6) continue;
      const bloc = Math.floor(s / 1.5);
      if (teintes.has(bloc)) assert.equal(teintes.get(bloc), indice, `bloc ${bloc} bicolore`);
      teintes.set(bloc, indice);
    }
  }
  assert.ok(teintes.size >= 27, 'blocs de toute la longueur');
  const premiere = teintes.get(0); assert.ok(premiere === 0 || premiere === 1);
  for (const [bloc, couleur] of teintes) assert.equal(couleur, (premiere + bloc) % 2, `alternance au bloc ${bloc}`);
});

verifier('poteaux espacés de 2 m, sans doublons à la jonction des tronçons', () => {
  const ps = detail.flatMap(t => choisir(t, /poteau/));
  const xs = [...new Set(sommets(ps).map(p => Math.round(p[0] * 1e6) / 1e6))].sort((a, b) => a - b);
  const groupes = [];
  for (const x of xs) {
    if (!groupes.length || x - groupes.at(-1).at(-1) > .5) groupes.push([]);
    groupes.at(-1).push(x);
  }
  const centres = groupes.map(g => (g[0] + g.at(-1)) / 2);
  assert.equal(centres.length, 21); proche(centres[0], 0, 1e-5);
  for (let i = 1; i < centres.length; i++) proche(centres[i] - centres[i - 1], 2, 1e-5);
  const faces = ps.flatMap(p => p.tri.map(t => t.slice(0, 3).map(cle).sort().join('/')));
  assert.equal(new Set(faces).size, faces.length, 'poteau émis deux fois à un raccord');
});

verifier('les deux côtés et leurs alias numériques respectent le repère du circuit', () => {
  for (const [cote, nombre, signe] of [['gauche', -1, -1], ['droite', 1, 1]]) {
    const a = creer({ ...options, points: [[0, 0, 0], [4, 0, 0]], cote, niveau: 0 });
    const b = creer({ ...options, points: [[0, 0, 0], [4, 0, 0]], cote: nombre, niveau: 0 });
    assert.equal(empreinte(a), empreinte(b));
    const bord = sommets(choisir(a[0], /ligne|vibreur/, /eclat|usure|joint/));
    assert.ok(bord.length && bord.every(p => p[2] * signe > 4));
    verifierGeometrie(a, 2500);
  }
});

verifier('virage serré, virage à angle droit et relief : pas de NaN ni normales retournées', () => {
  const courbe = Array.from({ length: 25 }, (_, i) => {
    const a = i * Math.PI / 24;
    return [12 * Math.sin(a), .15 * Math.sin(a), 12 * (1 - Math.cos(a))];
  });
  for (const cote of ['gauche', 'droite']) {
    for (const niveau of [0, 1]) verifierGeometrie(creer({ ...options, points: courbe, largeur: 8, cote, niveau }), niveau ? 22000 : 2500);
    verifierGeometrie(creer({ ...options, points: [[0, 0, 0], [2, 0, 0], [2, .2, 2], [2, .3, 4]], largeur: 4, cote, niveau: 0 }), 2500);
  }
  // Épingle de rayon 6 m, chaussée large de 10 m : le bord intérieur se pince.
  const epingle = Array.from({ length: 13 }, (_, i) => {
    const a = i * Math.PI / 12;
    return [6 * Math.sin(a), 0, 6 * (1 - Math.cos(a))];
  });
  for (const niveau of [0, 1]) verifierGeometrie(creer({ ...options, points: epingle, largeur: 10, cote: 'droite', niveau }), niveau ? 22000 : 2500);
});

verifier('les saisons modifient la végétation tout en conservant les raccords et les dimensions', () => {
  const signatures = new Set();
  for (const saison of ['printemps', 'ete', 'automne', 'hiver']) {
    const a = creer({ ...options, points: [[0, 0, 0], [4, 0, 0]], saison, niveau: 0 });
    verifierGeometrie(a, 2500);
    signatures.add(empreinte(pieces(a).filter(p => /herbe|feuille/.test(libelle(p)))));
  }
  assert.ok(signatures.size >= 3, 'variation saisonnière effective');
});

verifier('doublons nettoyés, petites entrées vides et entrées non finies refusées', () => {
  for (const points of [[], [[0, 0, 0]], [[0, 0, 0], [0, 0, 0]]]) assert.deepEqual(creer({ points }), []);
  const propre = [[0, 0, 0], [2, 0, 0], [4, 0, 0]];
  assert.equal(empreinte(creer({ ...options, points: propre })), empreinte(creer({ ...options, points: [propre[0], propre[0], propre[1], propre[1], propre[2]] })));
  for (const valeur of [NaN, Infinity, -Infinity]) {
    assert.throws(() => creer({ ...options, points: [[0, 0, 0], [2, valeur, 0]] }));
    assert.throws(() => creer({ ...options, largeur: valeur }));
  }
  for (const largeur of [0, -1]) assert.throws(() => creer({ ...options, largeur }));
});

console.log(`${controles} contrôles accotement réussis ; détail ${detail.map(compte).join('/')} triangles, léger ${leger.map(compte).join('/')} triangles.`);
