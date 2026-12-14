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
const budgets = [2600, 260, 40];
const couleurs = [[.30, .29, .27], [.13, .11, .09]];
const hash = objet => createHash('sha256').update(JSON.stringify(objet)).digest('hex');
const sub = (a, b) => a.map((v, k) => v - b[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const compte = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const estLame = p => /^poste-glissiere-(lame|patine)-/.test(p.nom);
const nomLame = p => p.nom.replace('-patine-', '-lame-');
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
    assert.equal(p.mat, /-(boulons|fixations)-/.test(p.nom) ? 1.125 : .25, p.nom + ' : matière');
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

// Une tête et sa rondelle peuvent être deux surfaces disjointes. Les réunir
// par proximité sans confondre deux vis voisines (entraxe vertical minimal de 44,8 mm).
function assemblages(triangles) {
  const morceaux = composantes(triangles);
  const centres = morceaux.map(tri => {
    const b = bornes([{ tri }]);
    return b.min.map((v, k) => (v + b.max[k]) / 2);
  });
  const groupes = [];
  for (let i = 0; i < morceaux.length; i++) {
    const j = groupes.findIndex(g => Math.hypot(...sub(g.centre, centres[i])) < .025);
    if (j < 0) groupes.push({ centre: centres[i], tri: morceaux[i].slice() });
    else groupes[j].tri.push(...morceaux[i]);
  }
  return groupes;
}

// Intersection géométrique : ne dépend ni du nombre de sections ni de leur
// triangulation. Seule la face orientée vers la chaussée est retenue.
function sectionRoutiere(triangles, x, cote) {
  const points = new Map();
  const ajouter = p => points.set(p.map(v => Math.round(v * 1e9)).join(','), p);
  for (const t of triangles) {
    if (t.slice(3).reduce((s, n) => s + n[2] * cote, 0) >= -.05) continue;
    for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const da = a[0] - x, db = b[0] - x;
      if (Math.abs(da) < 1e-9) ajouter(a);
      if (da * db < 0) {
        const f = -da / (db - da);
        ajouter(a.map((v, k) => v + f * (b[k] - v)));
      }
    }
  }
  return [...points.values()].sort((a, b) => a[1] - b[1]);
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
    const lames = pieces.filter(estLame);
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
    const fermes = new Map();
    for (const p of pieces.filter(p => estLame(p) || p.nom.includes('-poteau-'))) {
      const nom = nomLame(p);
      if (!fermes.has(nom)) fermes.set(nom, { nom, tri: [] });
      fermes.get(nom).tri.push(...p.tri);
    }
    assert.ok(fermes.size > 0);
    for (const p of fermes.values()) {
      // Origine locale : éviter les pertes de précision loin de l’origine du circuit.
      const origine = p.tri[0][0];
      const volume = p.tri.reduce((s, t) => s + dot(sub(t[0], origine), cross(sub(t[1], origine), sub(t[2], origine))) / 6, 0);
      assert.ok(volume > 1e-10, p.nom + ' : volume signé positif, côté ' + cote);
      if (p.nom.includes('-lame-')) {
        const aretes = new Map();
        for (const t of p.tri) for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
          const cle = [a, b].map(v => v.map(x => Math.round(x * 1e9)).join(',')).sort().join('|');
          aretes.set(cle, (aretes.get(cle) || 0) + 1);
        }
        for (const n of aretes.values()) assert.equal(n, 2, p.nom + ' : tôle fermée malgré la séparation des teintes');
      }
    }
  }
});

verifier('trois ondes tournées vers la chaussée, sans double creux ni changement de silhouette entre niveaux', () => {
  for (let niveau = 0; niveau <= 2; niveau++) for (const cote of [1, -1]) {
    const pieces = G.creer({ points: droite(4), cote, graine: 31, niveau });
    for (let lame = 0; lame < 3; lame++) {
      const nom = 'poste-glissiere-lame-' + lame + '-0';
      const tri = pieces.filter(p => estLame(p) && nomLame(p) === nom).flatMap(p => p.tri);
      const section = sectionRoutiere(tri, 2, cote);
      assert.ok(section.length >= 5, nom + ' : section ondulée mesurable');
      const bas = section[0][1], haut = section.at(-1)[1];
      assert.ok(Math.abs((haut - bas) - .28) < .006, nom + ' : hauteur de lame conservée');
      const front = section.reduce((a, b) => a[2] * cote < b[2] * cote ? a : b);
      const fraction = (front[1] - bas) / (haut - bas);
      assert.ok(fraction > .42 && fraction < .58, nom + ' : crête unique au milieu de la lame');
      for (const bord of [section[0], section.at(-1)]) {
        const profondeur = (bord[2] - front[2]) * cote;
        assert.ok(profondeur > .060 && profondeur < .076, nom + ' : onde de 68 mm');
      }
      for (let i = 1; i < section.length; i++) {
        const a = section[i - 1], b = section[i], variation = (b[2] - a[2]) * cote;
        if (b[1] < bas + .42 * (haut - bas)) assert.ok(variation <= .003, nom + ' : descente continue vers la crête');
        if (a[1] > bas + .58 * (haut - bas)) assert.ok(variation >= -.003, nom + ' : remontée continue vers le bord');
      }
    }
  }
});

verifier('les poteaux en I ont une âme centrée et deux ailes, y compris au niveau 1', () => {
  for (const niveau of [0, 1]) for (const cote of [1, -1]) {
    const pieces = G.creer({ points: droite(4), cote, graine: 19, niveau });
    for (const poteau of pieces.filter(p => p.nom.includes('-poteau-'))) {
      const b = bornes([poteau]), x = (b.min[0] + b.max[0]) / 2, z = (b.min[2] + b.max[2]) / 2;
      const y = (b.min[1] + b.max[1]) / 2;
      const distance = p => poteau.tri.reduce((d, t) => Math.min(d, distanceTriangle(p, t)), Infinity);
      assert.ok(Math.abs(b.max[0] - b.min[0] - .11) < 1e-8, 'largeur de poteau 11 cm');
      assert.ok(Math.abs(b.max[2] - b.min[2] - .12) < 1e-8, 'profondeur de poteau 12 cm');
      assert.ok(distance([x, y, z]) <= .00301, 'âme de 6 mm centrée');
      for (const t of [-.04, .04]) {
        assert.ok(distance([x + t, y, z]) > .025, 'section ouverte de part et d’autre de l’âme, sans retour en C');
        for (const d of [b.min[2] + .003, b.max[2] - .003]) {
          assert.ok(distance([x + t, y, d]) <= .00301, 'ailes présentes aux deux profondeurs');
        }
      }
    }
  }
});

verifier('les lames de quatre mètres se recouvrent sur 14 cm sans inverser l’empilement', () => {
  for (const niveau of [0, 1]) for (const cote of [1, -1]) {
    const pieces = G.creer({ points: droite(12), cote, graine: 53, niveau });
    for (let lame = 0; lame < 3; lame++) for (let module = 1; module < 3; module++) {
      const groupe = indice => pieces.filter(p => estLame(p) && nomLame(p) === 'poste-glissiere-lame-' + lame + '-' + indice);
      const avant = groupe(module - 1), apres = groupe(module);
      const a = bornes(avant), b = bornes(apres), joint = module * 4;
      assert.ok(Math.abs(a.max[0] - joint) < 1e-8, 'joint au pas de quatre mètres');
      assert.ok(Math.abs(a.max[0] - b.min[0] - .14) < 1e-8, 'recouvrement de 14 cm');
      if (niveau === 0) {
        const front = ps => Math.min(...sectionRoutiere(ps.flatMap(p => p.tri), joint, cote).map(p => p[2] * cote));
        const avance = front(avant) - front(apres);
        assert.ok(avance > .0032 && avance < .005, 'la nouvelle tôle passe devant l’ancienne sans intersection');
      }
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
    const boulons = pieces.filter(p => p.nom.includes('-boulons-'));
    const fixations = pieces.filter(p => p.nom.includes('-fixations-'));
    if (niveau === 0) {
      const joints = metres / 4 - 1;
      assert.equal(boulons.length, joints * 3, 'trois assemblages boulonnés par joint');
      assert.equal(compte(boulons), joints * 720, '24 têtes avec rondelle par joint');
      for (const p of boulons) {
        const tetes = assemblages(p.tri);
        assert.equal(tetes.length, 8, 'huit têtes distinctes par lame');
        for (const tete of tetes) assert.equal(tete.tri.length, 30, 'tête hexagonale et rondelle');
      }
      assert.equal(fixations.length, poteaux.length, 'fixations présentes aussi sur un module sans recouvrement');
      for (let i = 0; i < fixations.length; i++) {
        const tetes = assemblages(fixations[i].tri).sort((a, b) => a.centre[1] - b.centre[1]);
        assert.equal(tetes.length, 3, 'une fixation de support par lame');
        for (let lame = 0; lame < 3; lame++) {
          assert.equal(tetes[lame].tri.length, 30, 'fixation de support complète');
          assert.ok(Math.abs(tetes[lame].centre[0] - (1 + 2 * i)) < .025, 'fixation au droit du poteau');
          assert.ok(Math.abs(tetes[lame].centre[1] - (.19 + .31 * lame)) < .018, 'fixation au milieu de sa lame');
        }
      }
    } else {
      assert.equal(boulons.length + fixations.length, 0, 'fixations retirées aux niveaux simplifiés');
      assert.ok(pieces.every(p => p.mat !== 1.125));
    }
  }
});

verifier('les rondelles reposent sur le maillage réel et les têtes sortent de la tôle en courbe', () => {
  const rayon = 20;
  const points = Array.from({ length: 5 }, (_, i) =>
    [rayon * Math.sin(i * 2 / rayon), .04 * i, rayon * (1 - Math.cos(i * 2 / rayon))]);
  const unitaire = n => n.map(v => v / Math.hypot(...n));
  for (const cote of [1, -1]) {
    const pieces = G.creer({ points, cote, graine: 19, niveau: 0 });
    const lames = pieces.filter(estLame).flatMap(p => p.tri)
      .filter(tri => tri.slice(3).reduce((s, n) => s + n[2] * cote, 0) < -.05);
    for (const p of pieces.filter(p => p.mat === 1.125)) for (const vis of assemblages(p.tri)) {
      // La moyenne des normales élimine les six composantes radiales de la tête.
      const axe = unitaire(vis.tri.flatMap(tri => tri.slice(3))
        .reduce((a, n) => a.map((v, k) => v + n[k]), [0, 0, 0]));
      const uniques = new Map();
      for (const tri of vis.tri) for (const v of tri.slice(0, 3))
        uniques.set(v.map(x => Math.round(x * 1e9)).join(','), v);
      const sommets = [...uniques.values()], distances = sommets.map(v => dot(v, axe));
      const bas = Math.min(...distances), haut = Math.max(...distances);
      const centrePlan = plan => {
        const face = sommets.filter(v => Math.abs(dot(v, axe) - plan) < 1e-8);
        assert.ok(face.length >= 6, 'un plan de rondelle et un plan de tête mesurables');
        return [0, 1, 2].map(k => face.reduce((s, v) => s + v[k], 0) / face.length);
      };
      const pied = centrePlan(bas), tete = centrePlan(haut);
      const distancePied = lames.reduce((d, tri) => Math.min(d, distanceTriangle(pied, tri)), Infinity);
      assert.ok(distancePied >= .0001 && distancePied <= .0004,
        p.nom + ' : rondelle à 0,25 mm de la peau réelle, obtenu ' + distancePied);
      assert.ok(haut - bas > .005 && haut - bas < .006, 'tête haute de 5,5 mm');
      let proche, minimum = Infinity;
      for (const tri of lames) {
        const d = distanceTriangle(tete, tri);
        if (d < minimum) { minimum = d; proche = tri; }
      }
      const normale = unitaire(cross(sub(proche[1], proche[0]), sub(proche[2], proche[0])));
      assert.ok(dot(sub(tete, proche[0]), normale) > .004, p.nom + ' : tête devant la tôle');
    }
  }
});

verifier('sur une courbe de rayon 20 m, chaque écarteur rejoint le dos réellement dessiné de sa lame', () => {
  const rayon = 20;
  const points = Array.from({ length: 7 }, (_, i) => [rayon * Math.sin(i * 2 / rayon), 0, rayon * (1 - Math.cos(i * 2 / rayon))]);
  for (const niveau of [0, 1]) for (const cote of [1, -1]) {
    const pieces = G.creer({ points, cote, graine: 19, niveau });
    const lames = pieces.filter(estLame).flatMap(p => p.tri);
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
    assert.ok(deplacement > 1e-6 && deplacement <= .0081, 'petites bosses : écart entre graines limité à 8 mm, mesuré ' + deplacement + ' m');
  }
});

verifier('les doublons consécutifs de points ne changent pas le rail', () => {
  const sans = droite(8), avec = sans.flatMap((p, i) => i % 2 ? [p, p.slice()] : [p]);
  for (let niveau = 0; niveau <= 2; niveau++) {
    assert.equal(hash(G.creer({ points: sans, cote: -1, graine: 9, niveau })), hash(G.creer({ points: avec, cote: -1, graine: 9, niveau })));
  }
});


// Relevé manuel de 05-pause.png (1672 × 941), contours extérieurs seulement.
// Incertitude de lecture : environ 2 px ; bas gauche environ 3 px à cause du flou.
// Trois ancrages (indices 0/2/4) par côté ont fixé cette implantation de BANC.
// Les indices 1/3 sont huit repères réservés hors ancrages. Les extrémités ont
// été prolongées de 1,5 m pour ne pas confondre cadrage et terminaison du rail.
// Ce contrôle ne qualifie ni les points du circuit réel ni l'image complète.
const implantationReference = {
  "gauche": {
    "points": [
      [
        30.0634746,
        -0.0832526,
        -6.5550391
      ],
      [
        31.3372193,
        -0.1222187,
        -5.7638021
      ],
      [
        38.8151962,
        -0.3509829,
        -1.118561
      ],
      [
        55.735965,
        -0.685393,
        6.9466878
      ],
      [
        57.0897998,
        -0.7121492,
        7.5919903
      ]
    ],
    "cote": -1
  },
  "droite": {
    "points": [
      [
        13.3320042,
        -0.1578161,
        8.9557165
      ],
      [
        14.7972276,
        -0.1943583,
        9.2747545
      ],
      [
        18.5201142,
        -0.287206,
        10.0853766
      ],
      [
        25.1638999,
        -0.4059318,
        11.6632371
      ],
      [
        26.6230861,
        -0.4320078,
        12.0097853
      ]
    ],
    "cote": 1
  }
};
const reperesReference = {
  gauche: [[600, 498, 535], [700, 502, 537], [800, 506, 536], [900, 509, 535], [1000, 512, 533]],
  droite: [[1440, 512, 558], [1490, 511, 564], [1540, 508, 570], [1590, 505, 575], [1640, 502, 579]]
};
const mesuresProjection = [];
verifier('vingt repères du contour à moins de 2 pixels dans l’implantation témoin, huit hors ancrages', () => {
  const cp = Math.cos(.02245), sp = Math.sin(.02245);
  const projection = ([x, y, z]) => {
    const X = x + .61, Y = y - .779, d = X * cp + Y * sp, u = -X * sp + Y * cp;
    assert.ok(d > 0, 'géométrie devant la caméra fournie');
    return [840 + 1314 * z / d, 470.5 - 1314 * u / d];
  };
  for (const niveau of [0, 1]) {
    const ecarts = [], reserves = [];
    for (const cote of ['gauche', 'droite']) {
      const pieces = G.creer({ ...implantationReference[cote], graine: 5729, niveau });
      const triangles = pieces.filter(estLame).flatMap(p => p.tri.map(tri => tri.slice(0, 3).map(projection)));
      for (let i = 0; i < reperesReference[cote].length; i++) {
        const [x, haut, bas] = reperesReference[cote][i], coupe = [];
        for (const tri of triangles) for (let k = 0; k < 3; k++) {
          const a = tri[k], b = tri[(k + 1) % 3], dx = b[0] - a[0];
          if (Math.abs(dx) < 1e-12 || x < Math.min(a[0], b[0]) - 1e-9 || x > Math.max(a[0], b[0]) + 1e-9) continue;
          coupe.push(a[1] + (x - a[0]) / dx * (b[1] - a[1]));
        }
        assert.ok(coupe.length, 'colonne de référence couverte par le vrai maillage');
        const erreurs = [Math.abs(Math.min(...coupe) - haut), Math.abs(Math.max(...coupe) - bas)];
        for (const erreur of erreurs) {
          assert.ok(erreur <= 2, 'N' + niveau + ', ' + cote + ', x=' + x + ' : ' + erreur + ' px');
          ecarts.push(erreur);
          if (i === 1 || i === 3) reserves.push(erreur);
        }
      }
    }
    assert.equal(ecarts.length, 20);
    assert.equal(reserves.length, 8);
    mesuresProjection.push({ niveau, reperes: ecarts.length, maximumPixels: Math.max(...ecarts),
      maximumHorsAncragesPixels: Math.max(...reserves) });
  }
});

console.log(JSON.stringify({ controles, mesures, projection: mesuresProjection }));
console.log(`${controles} contrôles glissière réussis.`);

