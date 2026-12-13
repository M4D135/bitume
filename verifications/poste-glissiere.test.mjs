/* Qualification autonome de la glissière : contrat, géométrie et trois budgets. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const interdit = () => { throw new Error('Ressource extérieure interdite à la glissière'); };
const math = Object.assign(Object.create(Math), { random: interdit });
const inaccessible = new Proxy({}, { get: interdit, set: interdit });
const contexte = vm.createContext({
  Math: math,
  document: inaccessible,
  window: inaccessible,
  fetch: interdit,
  Image: interdit,
  Audio: interdit,
  XMLHttpRequest: interdit,
  WebSocket: interdit,
  setTimeout: interdit,
  setInterval: interdit,
  requestAnimationFrame: interdit,
  BITUME: { poste: { temoin: 37 } },
});
const source = readFileSync(new URL('../src/poste/glissiere.js', import.meta.url), 'utf8');
vm.runInContext(source, contexte, { filename: 'src/poste/glissiere.js', timeout: 5000 });
const G = contexte.BITUME.poste.glissiere;
const budgets = [900, 160, 40];
const couleurs = [[.30, .31, .31], [.19, .19, .185], [.36, .35, .34]];
const hash = objet => createHash('sha256').update(JSON.stringify(objet)).digest('hex');
const sub = (a, b) => a.map((v, k) => v - b[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const compte = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const droite = longueur => Array.from({ length: longueur / 2 + 1 }, (_, i) => [i * 2, 0, 0]);
const longueur = points => points.slice(1).reduce((s, p, i) => s + Math.hypot(...sub(p, points[i])), 0);
const pointsDe = pieces => pieces.flatMap(p => p.tri.flatMap(t => t.slice(0, 3)));
const bornes = pieces => pointsDe(pieces).reduce((b, p) => {
  for (let k = 0; k < 3; k++) { b.min[k] = Math.min(b.min[k], p[k]); b.max[k] = Math.max(b.max[k], p[k]); }
  return b;
}, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }

function valider(pieces, libelle) {
  assert.ok(Array.isArray(pieces) && pieces.length, libelle + ' : pièces présentes');
  const noms = new Set();
  for (const p of pieces) {
    assert.ok(typeof p.nom === 'string' && p.nom.startsWith('poste-glissiere-'), libelle + ' : nom');
    assert.ok(!noms.has(p.nom), libelle + ' : noms uniques');
    noms.add(p.nom);
    assert.equal(p.groupe, 'glissiere');
    assert.ok(Array.isArray(p.couleur) && p.couleur.length === 3 && p.couleur.every(Number.isFinite));
    const teinte = couleurs.findIndex(c => c.every((v, i) => v === p.couleur[i]));
    assert.ok(teinte >= 0, p.nom + ' : couleur linéaire du contrat');
    assert.equal(p.mat, teinte === 2 ? 1.125 : .25, p.nom + ' : matière');
    assert.ok(Array.isArray(p.tri) && p.tri.length, p.nom + ' : triangles présents');
    for (const t of p.tri) {
      assert.equal(t.length, 6, p.nom + ' : trois positions puis trois normales');
      for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), p.nom + ' : aucun NaN ni infini');
      const face = cross(sub(t[1], t[0]), sub(t[2], t[0]));
      const aireDouble = Math.hypot(...face);
      assert.ok(aireDouble > 1e-13, p.nom + ' : aucun triangle dégénéré');
      for (const n of t.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-8, p.nom + ' : normale unitaire');
        assert.ok(dot(face, n) > aireDouble * 1e-7, p.nom + ' : sens direct et normale extérieure cohérents');
      }
    }
  }
  return compte(pieces);
}

function composantes(triangles) {
  const parents = triangles.map((_, i) => i), sommets = new Map();
  const racine = i => { while (parents[i] !== i) { parents[i] = parents[parents[i]]; i = parents[i]; } return i; };
  for (let i = 0; i < triangles.length; i++) for (const p of triangles[i].slice(0, 3)) {
    const cle = p.map(v => Math.round(v * 1e9)).join(',');
    if (sommets.has(cle)) parents[racine(i)] = racine(sommets.get(cle));
    else sommets.set(cle, i);
  }
  const groupes = new Map();
  for (let i = 0; i < triangles.length; i++) {
    const r = racine(i);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(triangles[i]);
  }
  return [...groupes.values()];
}

function distanceTriangle(p, t) {
  const [a, b, c] = t, ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const n = cross(ab, ac), n2 = dot(n, n), hauteur = dot(ap, n) / n2;
  const q = ap.map((v, k) => v - n[k] * hauteur);
  const aa = dot(ab, ab), bb = dot(ab, ac), cc = dot(ac, ac), denominateur = aa * cc - bb * bb;
  const u = (cc * dot(q, ab) - bb * dot(q, ac)) / denominateur;
  const v = (aa * dot(q, ac) - bb * dot(q, ab)) / denominateur;
  if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) return Math.abs(hauteur) * Math.sqrt(n2);
  let d2 = Infinity;
  for (const [x, y] of [[a, b], [b, c], [c, a]]) {
    const xy = sub(y, x), px = sub(p, x), f = Math.max(0, Math.min(1, dot(px, xy) / dot(xy, xy)));
    d2 = Math.min(d2, dot(px.map((v, k) => v - xy[k] * f), px.map((v, k) => v - xy[k] * f)));
  }
  return Math.sqrt(d2);
}

verifier('chargement autonome, registre existant préservé et API disponible', () => {
  assert.equal(contexte.BITUME.poste.temoin, 37);
  assert.equal(typeof G.creer, 'function');
  assert.equal(G.creer().length, 0);
  assert.equal(G.creer({ points: [] }).length, 0);
  assert.equal(G.creer({ points: [[0, 0, 0]] }).length, 0);
  assert.equal(G.creer({ points: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }).length, 0);
});

verifier('les entrées invalides sont refusées avant la génération', () => {
  const base = { points: droite(4), cote: 1, graine: 42, niveau: 0 };
  for (const cote of [0, 2, -2, NaN, Infinity]) assert.throws(() => G.creer({ ...base, cote }));
  for (const niveau of [-1, 3, .5, NaN, Infinity]) assert.throws(() => G.creer({ ...base, niveau }));
  for (const graine of [NaN, Infinity, -Infinity, {}]) assert.throws(() => G.creer({ ...base, graine }));
  for (const points of [42, [[0, 0, 0], [2, NaN, 0]], [[0, 0, 0], [Infinity, 0, 0]], [[0, 0, 0], [2, 0]], [[0, 0, 0], null]]) {
    assert.throws(() => G.creer({ ...base, points }));
  }
});

const mesures = [];
verifier('les budgets incluent supports, fixations et extrémités sur 2, 4, 8 et 12 mètres', () => {
  for (const metres of [2, 4, 8, 12]) {
    const ligne = [];
    for (let niveau = 0; niveau <= 2; niveau++) {
      for (const cote of [1, -1]) {
        const pieces = G.creer({ points: droite(metres), cote, graine: 5729, niveau });
        const n = valider(pieces, `${metres} m, niveau ${niveau}, côté ${cote}`);
        assert.ok(n <= Math.ceil(metres / 4) * budgets[niveau], `${n} triangles pour ${metres} m au niveau ${niveau}`);
        if (cote === 1) ligne.push(n);
      }
    }
    assert.ok(ligne[0] > ligne[1] && ligne[1] > ligne[2], 'les trois niveaux réduisent réellement la géométrie');
    mesures.push({ metres, triangles: ligne });
  }
});

verifier('trois lames aux cotes demandées, hauteur totale 95 cm et implantation extérieure des deux côtés', () => {
  for (let niveau = 0; niveau <= 2; niveau++) for (const cote of [1, -1]) {
    const pieces = G.creer({ points: droite(8), cote, graine: 31, niveau });
    const b = bornes(pieces);
    assert.ok(b.min[1] >= -.005 && b.min[1] <= .005, 'pieds au niveau du bord de piste');
    assert.ok(b.max[1] >= .94 && b.max[1] <= .955, 'sommet à 95 cm, défauts millimétriques compris');
    assert.ok(b.min[0] >= -.21 && b.max[0] <= 8.21, 'extrémités au voisinage des points de bord');
    for (const p of pointsDe(pieces)) assert.ok(p[2] * cote >= -.025 && p[2] * cote <= .55, 'la glissière reste du côté extérieur');
    const lames = pieces.filter(p => p.couleur.every((v, i) => v === couleurs[0][i]));
    const sommets = pointsDe(lames);
    for (const y of [.05, .33, .36, .64, .67, .95]) {
      assert.ok(sommets.some(p => Math.abs(p[1] - y) < .007), 'bord de lame à ' + y + ' m');
    }
  }
});

verifier('courbe et pente restent finies, correctement orientées et dans les budgets', () => {
  const points = Array.from({ length: 8 }, (_, i) => [i * 2, .08 * i + .03 * Math.sin(i), .065 * i * i]);
  const tranches = Math.ceil(longueur(points) / 4);
  for (let niveau = 0; niveau <= 2; niveau++) for (const cote of [1, -1]) {
    const pieces = G.creer({ points, cote, graine: 'automne-01', niveau });
    const n = valider(pieces, 'courbe en pente');
    assert.ok(n <= budgets[niveau] * tranches, 'budget de la courbe');
    const b = bornes(pieces);
    assert.ok(b.min[1] >= -.02 && b.max[1] <= points.at(-1)[1] + .97, 'relief suivi');
  }
});

verifier('les volumes fermés des lames et poteaux N0 sont orientés vers l’extérieur', () => {
  const chemins = [droite(8), [[0, 0, 0], [2, .1, .1], [4, .3, .2], [6, .4, .5], [8, .5, 1]]];
  for (const points of chemins) for (const cote of [1, -1]) {
    const pieces = G.creer({ points, cote, graine: 19, niveau: 0 });
    const fermes = pieces.filter(p => /-(lame|poteau)-/.test(p.nom));
    assert.ok(fermes.length > 0);
    for (const p of fermes) {
      // Origine locale : éviter les pertes de précision loin de l’origine du circuit.
      const origine = p.tri[0][0];
      const volume = p.tri.reduce((s, t) => s + dot(sub(t[0], origine), cross(sub(t[1], origine), sub(t[2], origine))) / 6, 0);
      assert.ok(volume > 1e-10, p.nom + ' : volume signé positif, côté ' + cote);
    }
  }
});

verifier('poteaux tous les deux mètres et huit boulons par lame à chaque joint de quatre mètres', () => {
  for (const metres of [4, 8, 12]) for (let niveau = 0; niveau <= 2; niveau++) {
    const pieces = G.creer({ points: droite(metres), cote: 1, graine: 101, niveau });
    const poteaux = pieces.filter(p => p.nom.includes('-poteau-'));
    assert.equal(poteaux.length, metres / 2, 'deux poteaux par tranche de quatre mètres');
    for (let i = 0; i < poteaux.length; i++) {
      const b = bornes([poteaux[i]]);
      assert.ok(Math.abs((b.min[0] + b.max[0]) / 2 - (1 + 2 * i)) < 1e-8, 'poteau à ' + (1 + 2 * i) + ' m');
    }
    const boulons = pieces.filter(p => p.mat === 1.125);
    if (niveau === 0) {
      const joints = metres / 4 - 1;
      assert.equal(boulons.length, joints * 3, 'trois assemblages boulonnés par joint');
      assert.equal(compte(boulons), joints * 144, '24 têtes de six triangles par joint');
      for (const p of boulons) {
        const tetes = composantes(p.tri);
        assert.equal(tetes.length, 8, 'huit têtes distinctes par lame');
        for (const tete of tetes) assert.equal(tete.length, 6, 'six faces extérieures par tête');
      }
    } else assert.equal(boulons.length, 0, 'fixations retirées aux niveaux simplifiés');
  }
});

verifier('sur une courbe de rayon 20 m, chaque écarteur rejoint le dos réellement dessiné de sa lame', () => {
  const rayon = 20;
  const points = Array.from({ length: 7 }, (_, i) => [rayon * Math.sin(i * 2 / rayon), 0, rayon * (1 - Math.cos(i * 2 / rayon))]);
  for (const niveau of [0, 1]) for (const cote of [1, -1]) {
    const pieces = G.creer({ points, cote, graine: 19, niveau });
    const lames = pieces.filter(p => p.nom.includes('-lame-')).flatMap(p => p.tri);
    const supports = pieces.filter(p => p.nom.includes('-ecarteurs-'));
    for (let i = 0; i < supports.length; i++) {
      const angle = (1 + 2 * i) / rayon, dehors = [-Math.sin(angle) * cote, 0, Math.cos(angle) * cote];
      const blocs = composantes(supports[i].tri);
      assert.equal(blocs.length, 3, 'un écarteur par lame');
      for (const bloc of blocs) {
        const uniques = new Map();
        for (const t of bloc) for (const p of t.slice(0, 3)) uniques.set(p.map(v => Math.round(v * 1e9)).join(','), p);
        const sommets = [...uniques.values()].sort((a, b) => dot(a, dehors) - dot(b, dehors));
        const front = sommets.slice(0, niveau === 0 ? 4 : 2);
        const centre = [0, 1, 2].map(k => front.reduce((s, p) => s + p[k], 0) / front.length);
        const distance = lames.reduce((d, t) => Math.min(d, distanceTriangle(centre, t)), Infinity);
        assert.ok(distance < .002, `contact N${niveau}, côté ${cote}, poteau ${i} : ${distance} m`);
      }
    }
  }
});

verifier('déterminisme, indépendance des appels et absence de mutation des options', () => {
  const points = droite(8).map(p => Object.freeze(p));
  const options = Object.freeze({ points: Object.freeze(points), cote: 1, graine: 41, niveau: 0 });
  const avant = hash(options), a = G.creer(options), empreinte = hash(a);
  assert.equal(hash(G.creer(options)), empreinte, 'deux générations identiques');
  G.creer({ points: droite(12), cote: -1, graine: 992, niveau: 2 });
  assert.equal(hash(G.creer(options)), empreinte, 'aucun état partagé entre graines ou niveaux');
  assert.equal(hash(options), avant, 'aucune mutation des entrées');
  a[0].tri[0][0][0] += 100;
  a[0].couleur[0] = 0;
  assert.equal(hash(G.creer(options)), empreinte, 'les résultats successifs ne partagent pas de tableaux mutables');
  assert.equal(hash(G.creer({ points: droite(4), cote: 1 })), hash(G.creer({ points: droite(4), cote: 1, graine: 1, niveau: 0 })), 'valeurs par défaut stables');
});

verifier('les graines changent seulement les défauts de quelques millimètres', () => {
  for (let niveau = 0; niveau <= 2; niveau++) {
    const a = G.creer({ points: droite(8), cote: 1, graine: 17, niveau });
    const b = G.creer({ points: droite(8), cote: 1, graine: 73, niveau });
    assert.notEqual(hash(a), hash(b), 'la graine influence le résultat');
    const pa = pointsDe(a), pb = pointsDe(b);
    assert.equal(pa.length, pb.length, 'topologie indépendante de la graine');
    let deplacement = 0;
    for (let i = 0; i < pa.length; i++) deplacement = Math.max(deplacement, Math.hypot(...sub(pa[i], pb[i])));
    assert.ok(deplacement > 1e-6 && deplacement <= .0061, 'déplacement maximal de ' + deplacement + ' m');
  }
});

verifier('les doublons consécutifs de points ne changent pas le rail', () => {
  const sans = droite(8), avec = sans.flatMap((p, i) => i % 2 ? [p, p.slice()] : [p]);
  for (let niveau = 0; niveau <= 2; niveau++) {
    assert.equal(hash(G.creer({ points: sans, cote: -1, graine: 9, niveau })), hash(G.creer({ points: avec, cote: -1, graine: 9, niveau })));
  }
});

console.log(JSON.stringify({ controles, mesures }));
console.log(`${controles} contrôles glissière réussis.`);
