// Module autonome : aucune dépendance au moteur, au DOM ou au hasard global.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/talus.js', import.meta.url), 'utf8');
const couleurs = new Map([
  [25.125, [0.095, 0.066, 0.040]],
  [26.25, [0.060, 0.045, 0.033]],
  [27.25, [0.28, 0.12, 0.024]],
  [23, [0.20, 0.175, 0.145]]
]);
const EPS = 1e-8;
const proche = (a, b, message) => assert.ok(Math.abs(a - b) <= EPS, `${message} : ${a} / ${b}`);
const sous = (a, b) => a.map((v, k) => v - b[k]);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const empreinte = pieces => createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
const compter = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

function charger() {
  const temoin = Object.freeze({ intact: true });
  const contexte = vm.createContext({ BITUME: { poste: { temoin } } }, { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext("Math.random = function () { throw new Error('Math.random interdit'); }; Object.freeze(Math);", contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/talus.js', timeout: 2000 });
  assert.equal(contexte.BITUME.poste.temoin, temoin, 'les autres modules sont conservés');
  assert.deepEqual(Object.keys(contexte), ['BITUME'], 'aucune autre globale créée');
  assert.equal(typeof contexte.BITUME.poste.talus.creer, 'function');
  return contexte.BITUME.poste.talus;
}

const T = charger();
const cas = [];
for (const graine of [0, 1, 20261214, 0xffffffff]) {
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ graine, niveau });
    const pieces = T.creer(options);
    cas.push({ options, pieces, nom: `graine ${graine}, niveau ${niveau}` });
  }
}

verifier('chargement et génération autonomes, options en lecture seule', () => {
  assert.ok(cas.every(c => Array.isArray(c.pieces) && c.pieces.length >= 4));
  assert.ok(Array.isArray(T.creer()), 'les options omises utilisent les valeurs par défaut');
});

verifier('pièces nommées, groupe talus, quatre matières et couleurs linéaires exactes', () => {
  for (const { pieces, nom } of cas) {
    const noms = new Set(), matieres = new Set();
    for (const p of pieces) {
      assert.equal(typeof p.nom, 'string', nom);
      assert.ok(p.nom.startsWith('poste-talus-'), p.nom);
      assert.ok(!noms.has(p.nom), `nom dupliqué : ${p.nom}`); noms.add(p.nom);
      assert.equal(p.groupe, 'talus', p.nom);
      assert.ok(couleurs.has(p.mat), `matière ${p.mat} dans ${p.nom}`);
      assert.deepEqual(Array.from(p.couleur), couleurs.get(p.mat), `couleur ${p.nom}`);
      assert.ok(Array.isArray(p.tri) && p.tri.length > 0, `géométrie vide ${p.nom}`);
      matieres.add(p.mat);
    }
    assert.equal(matieres.size, 4, `${nom} : terre, racines, feuilles et cailloux`);
  }
});

verifier('triangles finis, non dégénérés, normales unitaires et sens direct', () => {
  for (const { pieces, nom } of cas) for (const p of pieces) for (const t of p.tri) {
    assert.ok(Array.isArray(t) && t.length === 6, `${nom} / ${p.nom} : six vecteurs`);
    for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), `${nom} / ${p.nom} : vecteur fini`);
    const nf = croix(sous(t[1], t[0]), sous(t[2], t[0]));
    const aireDouble = Math.hypot(...nf);
    assert.ok(aireDouble > 1e-12, `${nom} / ${p.nom} : triangle dégénéré`);
    for (let k = 3; k < 6; k++) {
      proche(Math.hypot(...t[k]), 1, `${nom} / ${p.nom} : normale unitaire`);
      assert.ok(scalaire(nf, t[k]) > 0, `${nom} / ${p.nom} : normale opposée à la face`);
    }
  }
});

verifier('surface de terre orientée vers le haut et normales lissées aux sommets partagés', () => {
  for (const { pieces, nom } of cas) {
    const sol = pieces.find(p => p.nom === 'poste-talus-terre');
    assert.ok(sol, `${nom} : surface de terre identifiable`);
    const sommets = new Map();
    let hauteur = 0;
    for (const t of sol.tri) {
      const face = croix(sous(t[1], t[0]), sous(t[2], t[0]));
      const longueur = Math.hypot(...face), nf = face.map(v => v / longueur);
      assert.ok(nf[1] > 0, `${nom} : face du sol inversée`);
      for (let k = 0; k < 3; k++) {
        hauteur = Math.max(hauteur, t[k][1]);
        const cle = t[k].map(a => Math.round(a / EPS)).join(',');
        if (!sommets.has(cle)) sommets.set(cle, []);
        sommets.get(cle).push({ normal: t[k + 3], face: nf });
      }
    }
    assert.ok(hauteur >= 0.86 && hauteur <= 0.9 + EPS, `${nom} : relief de terre ${hauteur}`);
    let courbesLisses = 0;
    for (const entrees of sommets.values()) {
      for (const e of entrees) assert.ok(scalaire(e.normal, entrees[0].normal) > 1 - EPS, `${nom} : normale brisée sur la terre`);
      if (entrees.some(e => scalaire(e.face, entrees[0].face) < 1 - 1e-7)) courbesLisses++;
    }
    assert.ok(courbesLisses > 8, `${nom} : le sol doit courber avec des normales partagées`);
  }
});

verifier('budgets de 7 000 et 900 triangles, simplification effective', () => {
  for (const { options, pieces, nom } of cas) {
    const total = compter(pieces);
    assert.ok(total > 0 && total <= (options.niveau === 0 ? 7000 : 900), `${nom} : ${total} triangles`);
  }
  for (let i = 0; i < cas.length; i += 2) assert.ok(compter(cas[i + 1].pieces) < compter(cas[i].pieces), 'le niveau 1 réduit réellement la géométrie');
});

verifier('bande de 8 × 5 m, pied à zéro, relief de 0,9 m et détails contenus', () => {
  for (const { pieces, nom } of cas) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let hauteurTerre = 0, pieds = 0;
    for (const p of pieces) for (const t of p.tri) for (let i = 0; i < 3; i++) {
      const v = t[i];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
      if (p.mat === 25.125) hauteurTerre = Math.max(hauteurTerre, v[1]);
      if (Math.abs(v[2]) <= EPS) { proche(v[1], 0, `${nom} : pied z=0`); pieds++; }
    }
    proche(min[0], -4, `${nom} : début`); proche(max[0], 4, `${nom} : fin`);
    proche(min[2], 0, `${nom} : pied`); proche(max[2], 5, `${nom} : fond`);
    assert.ok(min[1] >= -EPS && max[1] <= 1.15 + EPS, `${nom} : y dans [0, 1.15], reçu [${min[1]}, ${max[1]}]`);
    assert.ok(hauteurTerre >= 0.86 && hauteurTerre <= 1.05, `${nom} : crête de terre ${hauteurTerre}`);
    assert.ok(pieds > 2, `${nom} : raccord à la chaussée présent`);
  }
});

function extremite(pieces, x) {
  const points = new Map();
  for (const p of pieces) for (const t of p.tri) for (let k = 0; k < 3; k++) {
    const v = t[k];
    if (Math.abs(v[0] - x) > EPS) continue;
    const normal = t[k + 3];
    // On compare position, matériau et normale : les deux faces d'une éventuelle
    // arête vive restent distinctes, contrairement à un simple ensemble de positions.
    const cle = [p.mat, ...v.slice(1), ...normal].map(a => Math.round(a / EPS)).join(',');
    points.set(cle, { mat: p.mat, y: v[1], z: v[2], normal });
  }
  return points;
}

verifier('raccord des deux bouts : mêmes profils, matières et normales', () => {
  for (const { pieces, nom } of cas) {
    const gauche = extremite(pieces, -4), droite = extremite(pieces, 4);
    assert.ok(gauche.size >= 3, `${nom} : profil de raccord insuffisant`);
    assert.deepEqual([...gauche.keys()].sort(), [...droite.keys()].sort(), `${nom} : couture visible après translation de 8 m`);
    const profil = [...gauche.values()].filter(p => p.mat === 25.125).sort((a, b) => a.z - b.z);
    assert.ok(profil.length >= 3, `${nom} : surface du talus au raccord`);
    proche(profil[0].z, 0, `${nom} : raccord du pied`);
    proche(profil.at(-1).z, 5, `${nom} : raccord du fond`);
  }
});

verifier('raccord commun aux niveaux 0 et 1 pour chaque graine', () => {
  for (let i = 0; i < cas.length; i += 2) {
    const fin = cas[i], loin = cas[i + 1];
    for (const x of [-4, 4]) {
      assert.deepEqual([...extremite(fin.pieces, x).keys()].sort(), [...extremite(loin.pieces, x).keys()].sort(),
        `graine ${fin.options.graine}, x=${x} : changement de niveau au raccord`);
    }
  }
});

// Reconstitution des composantes par position : les caps des racines et les
// deux faces d'une feuille partagent leur bord, mais pas les objets de normale.
function composantes(triangles) {
  const parents = triangles.map((_, i) => i), visites = new Map();
  function racine(i) {
    while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; }
    return i;
  }
  const cle = p => p.map(v => Math.round(v * 1e10)).join(',');
  for (let i = 0; i < triangles.length; i++) for (let k = 0; k < 3; k++) {
    const c = cle(triangles[i][k]);
    if (visites.has(c)) parents[racine(i)] = racine(visites.get(c));
    else visites.set(c, i);
  }
  const groupes = new Map();
  for (let i = 0; i < triangles.length; i++) {
    const r = racine(i);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(triangles[i]);
  }
  return [...groupes.values()];
}

verifier('volumes fermés hors terre : chaque composante est orientée vers l’extérieur', () => {
  const cle = p => p.map(v => Math.round(v * 1e10)).join(',');
  for (const { pieces, nom } of cas) for (const p of pieces) {
    if (p.nom === 'poste-talus-terre') continue;
    for (const [index, tris] of composantes(p.tri).entries()) {
      const aretes = new Map(), origine = tris[0][0];
      let volume = 0;
      for (const t of tris) {
        // Origine locale pour éviter l'annulation numérique des très petits
        // volumes de feuilles, de brins et de radicelles loin de (0,0,0).
        volume += scalaire(sous(t[0], origine), croix(sous(t[1], origine), sous(t[2], origine))) / 6;
        for (let k = 0; k < 3; k++) {
          const a = cle(t[k]), b = cle(t[(k + 1) % 3]);
          const ordre = a < b, identifiant = ordre ? a + '>' + b : b + '>' + a;
          if (!aretes.has(identifiant)) aretes.set(identifiant, { nombre: 0, sens: 0 });
          const e = aretes.get(identifiant); e.nombre++; e.sens += ordre ? 1 : -1;
        }
      }
      const label = `${nom} / ${p.nom}, composante ${index}`;
      for (const e of aretes.values()) assert.ok(e.nombre === 2 && e.sens === 0, `${label} : volume ouvert ou couture inversée`);
      assert.ok(volume > 0, `${label} : volume signé ${volume}, faces vers l’intérieur`);
    }
  }
});

verifier('même graine : résultat identique, quel que soit l’ordre des appels ou le contexte', () => {
  const autre = charger();
  for (const { options, pieces, nom } of cas.slice().reverse()) {
    assert.equal(empreinte(T.creer(options)), empreinte(pieces), `${nom} : répétition`);
    assert.equal(empreinte(autre.creer(options)), empreinte(pieces), `${nom} : contexte neuf`);
  }
  for (const niveau of [0, 1]) {
    const hashes = new Set(cas.filter(c => c.options.niveau === niveau).map(c => empreinte(c.pieces)));
    assert.equal(hashes.size, 4, `niveau ${niveau} : la graine varie réellement le talus`);
  }
});

verifier('les résultats sont indépendants : modifier une sortie ne contamine pas les suivantes', () => {
  const options = { graine: 73, niveau: 1 }, original = T.creer(options), attendu = empreinte(original);
  original[0].tri[0][0][0] += 100;
  original[0].couleur[0] = 0.99;
  assert.equal(empreinte(T.creer(options)), attendu);
});

console.log(`${controles} contrôles talus réussis — niveau 0 : ${compter(cas[0].pieces)} triangles ; niveau 1 : ${compter(cas[1].pieces)} triangles.`);
