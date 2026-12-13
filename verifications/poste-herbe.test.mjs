import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/herbe.js', import.meta.url), 'utf8');
const interdit = () => { throw new Error('Ressource externe interdite au module herbe'); };
const temoin = Object.freeze({ present: true });
const contexte = vm.createContext({
  BITUME: { temoin, poste: { temoin } },
  Math: Object.assign(Object.create(Math), { random: interdit }),
  document: new Proxy({}, { get: interdit }), window: new Proxy({}, { get: interdit }),
  Image: interdit, ImageData: interdit, OffscreenCanvas: interdit,
  fetch: interdit, XMLHttpRequest: interdit, WebSocket: interdit, require: interdit,
  setTimeout: interdit, setInterval: interdit, requestAnimationFrame: interdit
});
vm.runInContext(source, contexte, { filename: 'src/poste/herbe.js', timeout: 5000 });
const H = contexte.BITUME.poste.herbe;
const budgets = { touffe: [420, 60], gazon: [2400, 320], feuilles: [360, 48] };
const vert = [0.072, 0.092, 0.020], sec = [0.20, 0.15, 0.048], feuille = [0.28, 0.12, 0.024];
const palettes = new Set([vert, sec, feuille].map(c => JSON.stringify(c)));
const propre = v => JSON.parse(JSON.stringify(v));
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const soustraire = (a, b) => a.map((v, k) => v - b[k]);
const croiser = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scalaire = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const proche = (a, b, epsilon = 1e-7) => assert.ok(Math.abs(a - b) <= epsilon, `${a} ≠ ${b}`);
const triangles = pieces => pieces.flatMap(p => p.tri);
const sommets = pieces => triangles(pieces).flatMap(t => t.slice(0, 3));
const compter = pieces => pieces.reduce((n, p) => n + p.tri.length, 0);
const cle = p => p.map(v => v.toFixed(9)).join(',');
let controles = 0;
function verifier(nom, fn) { fn(); controles++; console.log('ok ' + nom); }
function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of sommets(pieces)) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]);
  }
  return { min, max, taille: max.map((v, k) => v - min[k]) };
}
function composantes(pieces) {
  const parents = new Map(), positions = new Map();
  function racine(k) {
    if (parents.get(k) !== k) parents.set(k, racine(parents.get(k)));
    return parents.get(k);
  }
  for (const t of triangles(pieces)) {
    const ids = t.slice(0, 3).map(p => {
      const k = cle(p);
      if (!parents.has(k)) { parents.set(k, k); positions.set(k, p); }
      return k;
    });
    for (const k of ids.slice(1)) parents.set(racine(k), racine(ids[0]));
  }
  const groupes = new Map();
  for (const [k, p] of positions) {
    const r = racine(k);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(p);
  }
  return [...groupes.values()];
}

verifier('API autonome, chargement sans DOM, réseau, dépendance ni aléa global', () => {
  assert.equal(typeof H?.creer, 'function');
  assert.equal(contexte.BITUME.temoin, temoin);
  assert.equal(contexte.BITUME.poste.temoin, temoin);
  assert.doesNotMatch(source, /\bMath\s*\.\s*random\s*\(/);
});

for (const type of Object.keys(budgets)) for (const niveau of [0, 1]) {
  verifier(`${type}, niveau ${niveau} : contrat, budget, cotes, normales et faces`, () => {
    // 562 : régression du pli de la cinquième feuille L1, dont la normale
    // pondérée sortait de l'hémisphère d'une des deux faces.
    for (const graine of [0, 1, 562, 20261213, 0xdeadbeef]) {
      const options = Object.freeze({ type, niveau, graine });
      const pieces = H.creer(options), noms = new Set();
      assert.ok(Array.isArray(pieces) && pieces.length > 0);
      assert.ok(compter(pieces) > 0 && compter(pieces) <= budgets[type][niveau], `${type} : budget dépassé`);
      const couleurs = new Set();
      let lissees = 0;
      for (const piece of pieces) {
        assert.match(piece.nom, /^poste-herbe-/);
        assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`); noms.add(piece.nom);
        assert.equal(piece.groupe, 'herbe');
        assert.equal(piece.mat, 27.25);
        assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3);
        assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1));
        const couleur = JSON.stringify(piece.couleur);
        assert.ok(palettes.has(couleur), `${piece.nom} : palette linéaire`); couleurs.add(couleur);
        assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0);
        for (const t of piece.tri) {
          assert.ok(Array.isArray(t) && t.length === 6, `${piece.nom} : format triangle`);
          for (const v of t) assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), `${piece.nom} : vecteur fini`);
          const n = croiser(soustraire(t[1], t[0]), soustraire(t[2], t[0]));
          assert.ok(Math.hypot(...n) > 1e-14, `${piece.nom} : triangle non dégénéré`);
          const face = n.map(v => v / Math.hypot(...n));
          if (t.slice(3).some(normale => scalaire(face, normale) < .99999)) lissees++;
          for (const normale of t.slice(3)) {
            proche(Math.hypot(...normale), 1, 1e-6);
            assert.ok(scalaire(n, normale) > 0, `${piece.nom} : sens direct et normale extérieure`);
          }
        }
      }
      if (niveau === 0) assert.ok(lissees > 0, `${type} : normales lissées sur les courbures`);
      if (type === 'feuilles') assert.deepEqual([...couleurs], [JSON.stringify(feuille)]);
      else {
        assert.ok(couleurs.has(JSON.stringify(vert)), `${type} : brins verts présents`);
        assert.ok(couleurs.has(JSON.stringify(sec)), `${type} : brins secs mêlés`);
      }
      const b = bornes(pieces);
      assert.ok(b.min[1] >= -1e-8, `${type} : ancrage au-dessus du sol`);
      if (type === 'touffe') {
        assert.ok(Math.max(b.taille[0], b.taille[2]) >= .45 && Math.max(b.taille[0], b.taille[2]) <= .52, 'touffe : largeur voisine de 0,5 m');
        assert.ok(b.max[1] >= .06 && b.max[1] <= .24 + 1e-8, 'touffe : hauteur de 0,06 à 0,24 m');
      } else if (type === 'gazon') {
        for (const axe of [0, 2]) {
          proche(b.min[axe], -.75); proche(b.max[axe], .75); proche(b.taille[axe], 1.5);
        }
        assert.ok(b.max[1] >= .03 && b.max[1] <= .08 + 1e-8, 'gazon : hauteur de 0,03 à 0,08 m');
      } else {
        for (const axe of [0, 2]) assert.ok(b.min[axe] >= -.5 - 1e-8 && b.max[axe] <= .5 + 1e-8, 'feuilles : emprise de 1 m');
        assert.ok(b.max[1] < .15, 'feuilles couchées sur le bas-côté');
        assert.equal(composantes(pieces).length, 12, 'douze feuilles distinctes');
      }
    }
  });

  verifier(`${type}, niveau ${niveau} : déterminisme, graine utile et sorties indépendantes`, () => {
    const options = { type, niveau, graine: 731 }, copie = { ...options };
    const premier = H.creer(options), empreinte = hash(premier);
    assert.deepEqual(options, copie, 'options conservées');
    assert.equal(hash(H.creer(options)), empreinte, 'même graine, même résultat');
    assert.notEqual(hash(H.creer({ ...options, graine: 732 })), empreinte, 'la graine modifie réellement le maillage');
    const second = H.creer(options);
    second[0].tri[0][0][0] += 5;
    second[0].tri[0][3][0] += .2;
    second[0].couleur[0] = .999;
    assert.equal(hash(premier), empreinte, 'aucun sommet, normale ou couleur partagé entre appels');
    assert.equal(hash(H.creer(options)), empreinte, 'aucun cache mutable exposé');
    assert.deepEqual(propre(options), copie);
  });
}

for (const niveau of [0, 1]) verifier(`touffe, niveau ${niveau} : brins fins, cintrés et effilés`, () => {
  for (const graine of [0, 731, 0xdeadbeef]) {
    const brins = composantes(H.creer({ type: 'touffe', niveau, graine }));
    assert.ok(brins.length >= 8, 'plusieurs brins autonomes, sans croix de plans');
    for (const points of brins) {
      const bas = Math.min(...points.map(p => p[1])), haut = Math.max(...points.map(p => p[1]));
      assert.ok(haut - bas >= .06 - 1e-8 && haut - bas <= .24 + 1e-8, 'hauteur individuelle de 6 à 24 cm');
      const racines = points.filter(p => Math.abs(p[1] - bas) < 1e-8);
      assert.equal(racines.length, 2, 'une lamelle à la racine');
      const largeur = Math.hypot(...soustraire(racines[1], racines[0]));
      assert.ok(largeur >= .003 - 1e-8 && largeur <= .006 + 1e-8, 'largeur de 3 à 6 mm');
      const isoles = points.filter(p => !points.some(q => q !== p && Math.abs(q[1] - p[1]) < 1e-8));
      assert.equal(isoles.length, 1, 'la lamelle se termine par une pointe unique');
      const depart = racines[0].map((v, k) => (v + racines[1][k]) / 2), arrivee = isoles[0];
      const corde = soustraire(arrivee, depart);
      const sections = new Map();
      for (const p of points) {
        const altitude = p[1].toFixed(9);
        if (!sections.has(altitude)) sections.set(altitude, []);
        sections.get(altitude).push(p);
      }
      const cintre = Math.max(...[...sections.values()].map(section => {
        const milieu = section[0].map((_, k) => section.reduce((s, p) => s + p[k], 0) / section.length);
        return Math.hypot(...croiser(soustraire(milieu, depart), corde)) / Math.hypot(...corde);
      }));
      assert.ok(cintre > .001, 'courbure géométrique de la tige');
    }
  }
});

for (const niveau of [0, 1]) verifier(`gazon, niveau ${niveau} : raccord des positions, normales et couleurs entre graines et niveaux`, () => {
  for (const graine of [0, 731, 0xdeadbeef]) {
    const pieces = H.creer({ type: 'gazon', niveau, graine });
    const bord = (axe, cote, lot = pieces) => {
      const points = [], segments = [];
      for (const piece of lot) for (const t of piece.tri) {
        const presents = [];
        for (let i = 0; i < 3; i++) if (Math.abs(t[i][axe] - cote) < 1e-8) {
          const p = { p: t[i].filter((_, k) => k !== axe), n: t[i + 3], c: JSON.stringify(piece.couleur) };
          presents.push(p);
        }
        // Une racine qui touche le bord par un point n'y ouvre aucune surface.
        // Comparer les vraies sections du maillage, y compris leurs extrémités.
        if (presents.length >= 2) for (let i = 0; i < (presents.length === 3 ? 3 : 1); i++) {
          const a = presents[i], b = presents[(i + 1) % presents.length];
          if (Math.hypot(...a.p.map((v, k) => v - b.p[k])) > 1e-12) {
            points.push(a, b); segments.push([a, b]);
          }
        }
      }
      return { points, segments };
    };
    function raccorde(a, b) {
      const echantillons = [...a.points];
      for (const [p, q] of a.segments) {
        const n = p.n.map((v, k) => v + q.n[k]), longueur = Math.hypot(...n);
        echantillons.push({ p: p.p.map((v, k) => (v + q.p[k]) / 2), n: n.map(v => v / longueur), c: p.c });
      }
      for (const p of echantillons) {
        const identique = q => p.c === q.c && Math.hypot(...p.p.map((v, k) => v - q.p[k])) < 1e-7 && scalaire(p.n, q.n) > 1 - 1e-4;
        const trouve = b.points.some(identique) || b.segments.some(([q, r]) => {
          if (p.c !== q.c) return false;
          const d = r.p.map((v, k) => v - q.p[k]), l2 = scalaire(d, d);
          if (l2 < 1e-18) return false;
          const t = scalaire(p.p.map((v, k) => v - q.p[k]), d) / l2;
          if (t < -1e-7 || t > 1 + 1e-7) return false;
          const n = q.n.map((v, k) => v + t * (r.n[k] - v)), longueur = Math.hypot(...n);
          return identique({ p: q.p.map((v, k) => v + t * d[k]), n: n.map(v => v / longueur), c: q.c });
        });
        assert.ok(trouve, `raccord position/normale/couleur manquant : ${p.p}`);
      }
    }
    const voisin = H.creer({ type: 'gazon', niveau, graine: graine + 1 });
    const voisinSimplifie = H.creer({ type: 'gazon', niveau: 1 - niveau, graine: graine + 1 });
    for (const axe of [0, 2]) {
      const gauche = bord(axe, -.75), droite = bord(axe, .75);
      assert.ok(gauche.points.length >= 2 && droite.points.length >= 2, 'chaque bord rejoint les deux coins de la plaque');
      raccorde(gauche, droite); raccorde(droite, gauche);
      const bordVoisin = bord(axe, .75, voisin);
      raccorde(gauche, bordVoisin); raccorde(bordVoisin, gauche);
      const bordAutreNiveau = bord(axe, .75, voisinSimplifie);
      raccorde(gauche, bordAutreNiveau); raccorde(bordAutreNiveau, gauche);
    }
  }
});

console.log(`Herbe du poste : ${controles} contrôles — OK`);
