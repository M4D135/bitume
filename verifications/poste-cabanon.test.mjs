import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/poste/cabanon.js', import.meta.url), 'utf8');
const matieres = new Set([16, 17, 1.125, 1.25, 7, 7.125, 7.25, 7.375, 18.125, 23, 27, 28, 29.125]);
const empreinte = valeur => createHash('sha256').update(JSON.stringify(valeur)).digest('hex');
const difference = (a, b) => a.map((v, k) => v - b[k]);
const produit = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const compter = pieces => pieces.reduce((n, piece) => n + piece.tri.length, 0);

function charger(BITUME) {
  const interdit = () => { throw new Error('Dépendance externe ou source non déterministe'); };
  const contexte = {
    Math: Object.assign(Object.create(Math), { random: interdit }),
    Date: class { constructor() { interdit(); } static now() { interdit(); } },
    setTimeout: interdit, setInterval: interdit, requestAnimationFrame: interdit,
    fetch: interdit, XMLHttpRequest: interdit, WebSocket: interdit, Image: interdit,
  };
  for (const nom of ['document', 'window', 'navigator']) {
    Object.defineProperty(contexte, nom, { get: interdit, configurable: true });
  }
  if (BITUME !== undefined) contexte.BITUME = BITUME;
  vm.createContext(contexte);
  vm.runInContext(source, contexte, { filename: 'src/poste/cabanon.js', timeout: 1000 });
  return contexte;
}

function bornes(pieces) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const piece of pieces) for (const tri of piece.tri) for (const p of tri.slice(0, 3)) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  }
  return { min, max };
}

const contexte = charger();
const cabanon = contexte.BITUME.poste.cabanon;
const niveaux = [0, 1].map(niveau => cabanon.creer(Object.freeze({ niveau })));

test('cabanon : chargement autonome et conservation des modules déjà présents', () => {
  assert.equal(typeof cabanon.creer, 'function');
  const voisin = Object.freeze({ creer: 'inchangé' }), temoin = Object.freeze({ valeur: 36 });
  const poste = { voisin }, B = { poste, temoin };
  const autre = charger(B);
  assert.equal(autre.BITUME, B);
  assert.equal(B.poste, poste);
  assert.equal(B.poste.voisin, voisin);
  assert.equal(B.temoin, temoin);
  assert.deepEqual(Object.keys(B).sort(), ['poste', 'temoin']);
  assert.deepEqual(Object.keys(B.poste).sort(), ['cabanon', 'voisin']);
  assert.doesNotMatch(source, /\bMath\s*\.\s*random\s*\(/);
  assert.doesNotMatch(source, /\b(?:require|import)\s*\(/);
});

for (const niveau of [0, 1]) {
  test(`cabanon niveau ${niveau} : pièces, matières et couleurs linéaires finies`, () => {
    const pieces = niveaux[niveau], noms = new Set();
    assert.ok(Array.isArray(pieces) && pieces.length > 0);
    for (const piece of pieces) {
      assert.match(piece.nom, /^poste-cabanon-[a-z0-9-]+$/);
      assert.ok(!noms.has(piece.nom), `nom dupliqué : ${piece.nom}`);
      noms.add(piece.nom);
      assert.equal(piece.groupe, 'cabanon');
      assert.ok(matieres.has(piece.mat), `${piece.nom} : matière inconnue ${piece.mat}`);
      assert.ok(Array.isArray(piece.couleur) && piece.couleur.length === 3, piece.nom);
      assert.ok(piece.couleur.every(v => Number.isFinite(v) && v >= 0 && v <= 1), `${piece.nom} : réflectance hors [0,1]`);
      assert.ok(Array.isArray(piece.tri) && piece.tri.length > 0, `${piece.nom} : pièce vide`);
    }
    for (const famille of ['murs', 'tuiles', 'treille', 'barque', 'filets']) {
      assert.ok(pieces.some(p => p.nom.includes(famille)), `${famille} absent au niveau ${niveau}`);
    }
  });

  test(`cabanon niveau ${niveau} : aucun NaN, triangles non dégénérés et normales unitaires cohérentes`, () => {
    let lisses = 0;
    for (const piece of niveaux[niveau]) for (let i = 0; i < piece.tri.length; i++) {
      const tri = piece.tri[i], nom = `${piece.nom}, triangle ${i}`;
      assert.ok(Array.isArray(tri) && tri.length === 6, nom);
      for (const vecteur of tri) {
        assert.ok(Array.isArray(vecteur) && vecteur.length === 3, nom);
        assert.ok(vecteur.every(Number.isFinite), `${nom} : coordonnées ou normale non finies`);
      }
      const face = croix(difference(tri[1], tri[0]), difference(tri[2], tri[0]));
      const longueur = Math.hypot(...face);
      assert.ok(longueur > 1e-12, `${nom} : aire nulle`);
      for (const normale of tri.slice(3)) {
        assert.ok(Math.abs(Math.hypot(...normale) - 1) <= 1e-6, `${nom} : normale non unitaire`);
        assert.ok(produit(face, normale) / longueur > 1e-7, `${nom} : normale opposée ou tangente à la face`);
      }
      if (Math.hypot(...difference(tri[3], tri[4])) > 1e-6 || Math.hypot(...difference(tri[3], tri[5])) > 1e-6) lisses++;
    }
    assert.ok(lisses > 0, 'les surfaces courbes doivent porter des normales lissées');
  });

  test(`cabanon niveau ${niveau} : budget et emprise de six mètres sur cinq, posé au sol`, () => {
    const total = compter(niveaux[niveau]), budget = niveau === 0 ? 9000 : 900;
    assert.ok(total > 0 && total <= budget, `${total} triangles pour un budget de ${budget}`);
    const { min, max } = bornes(niveaux[niveau]);
    for (const [axe, demi] of [[0, 3], [2, 2.5]]) {
      assert.ok(min[axe] >= -demi - .01 && max[axe] <= demi + .01, `débordement sur l'axe ${axe}`);
      assert.ok(Math.abs(max[axe] - min[axe] - 2 * demi) <= .02, `emprise incorrecte sur l'axe ${axe}`);
    }
    assert.ok(min[1] >= -1e-8 && min[1] <= .01, `contact au sol incorrect : y=${min[1]}`);
    assert.ok(max[1] >= 2.4 && max[1] <= 4.5, `hauteur incohérente : ${max[1]} m`);
  });
}

test('cabanon : le niveau simplifié garde les cotes et réduit réellement les triangles', () => {
  assert.ok(compter(niveaux[1]) < compter(niveaux[0]));
  const detail = bornes(niveaux[0]), simple = bornes(niveaux[1]);
  for (const extremite of ['min', 'max']) for (let axe = 0; axe < 3; axe++) {
    assert.ok(Math.abs(detail[extremite][axe] - simple[extremite][axe]) <= .12, `rupture d'emprise ${extremite}, axe ${axe}`);
  }
});

test('cabanon : les murs ne superposent aucune face coplanaire de même orientation', () => {
  const epsilon = 1e-10;
  const aireDouble = polygone => polygone.reduce((s, p, i) => {
    const q = polygone[(i + 1) % polygone.length];
    return s + p[0] * q[1] - p[1] * q[0];
  }, 0);
  const cote = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  function aireIntersection(a, b) {
    let resultat = a;
    const contour = aireDouble(b) < 0 ? b.slice().reverse() : b;
    // Découpage convexe 2D : une arête commune seule conserve une aire nulle.
    for (let i = 0; i < contour.length && resultat.length; i++) {
      const debut = contour[i], fin = contour[(i + 1) % contour.length], entree = resultat;
      resultat = [];
      let precedent = entree[entree.length - 1], dp = cote(debut, fin, precedent);
      for (const courant of entree) {
        const dc = cote(debut, fin, courant);
        if ((dp >= 0) !== (dc >= 0)) {
          const t = dp / (dp - dc);
          resultat.push(precedent.map((v, k) => v + t * (courant[k] - v)));
        }
        if (dc >= 0) resultat.push(courant);
        precedent = courant; dp = dc;
      }
    }
    return resultat.length < 3 ? 0 : Math.abs(aireDouble(resultat)) / 2;
  }
  for (const niveau of [0, 1]) {
    const murs = niveaux[niveau].find(p => p.nom === 'poste-cabanon-murs-chaux');
    assert.ok(murs, 'maillage des murs absent');
    const plans = [];
    for (let index = 0; index < murs.tri.length; index++) {
      const tri = murs.tri[index], face = croix(difference(tri[1], tri[0]), difference(tri[2], tri[0]));
      const norme = Math.hypot(...face), normale = face.map(v => v / norme);
      const axe = normale.findIndex(v => Math.abs(Math.abs(v) - 1) <= epsilon);
      if (axe < 0 || normale.some((v, k) => k !== axe && Math.abs(v) > epsilon)) continue;
      const signe = Math.sign(normale[axe]), distance = tri[0][axe];
      if (tri.slice(0, 3).some(p => Math.abs(p[axe] - distance) > epsilon)) continue;
      let plan = plans.find(p => p.axe === axe && p.signe === signe && Math.abs(p.distance - distance) <= epsilon);
      if (!plan) { plan = { axe, signe, distance, triangles: [] }; plans.push(plan); }
      const axes = [0, 1, 2].filter(k => k !== axe);
      plan.triangles.push({ index, points: tri.slice(0, 3).map(p => axes.map(k => p[k])) });
    }
    assert.ok(plans.length > 0, 'aucune face plane des murs contrôlée');
    for (const plan of plans) for (let i = 0; i < plan.triangles.length; i++) {
      for (let j = i + 1; j < plan.triangles.length; j++) {
        const a = plan.triangles[i], b = plan.triangles[j], aire = aireIntersection(a.points, b.points);
        assert.ok(aire <= epsilon,
          `niveau ${niveau} : murs ${a.index}/${b.index}, axe ${plan.axe}, plan ${plan.distance}, chevauchement ${aire} m²`);
      }
    }
  }
});

test('cabanon : déterminisme entre appels, niveaux intercalés et contextes indépendants', () => {
  const independant = charger().BITUME.poste.cabanon;
  for (const niveau of [0, 1]) {
    const attendu = empreinte(niveaux[niveau]);
    cabanon.creer({ niveau: 1 - niveau });
    assert.equal(empreinte(cabanon.creer({ niveau })), attendu);
    assert.equal(empreinte(independant.creer({ niveau })), attendu);
  }
  assert.equal(empreinte(cabanon.creer()), empreinte(niveaux[0]));
  assert.equal(empreinte(cabanon.creer({})), empreinte(niveaux[0]));
});

test('cabanon : options immuables et aucun tableau partagé entre deux constructions', () => {
  for (const niveau of [0, 1]) {
    const options = Object.freeze({ niveau }), attendu = empreinte(niveaux[niveau]);
    const neuf = cabanon.creer(options), references = new Set();
    for (const p of niveaux[niveau]) {
      references.add(p); references.add(p.couleur); references.add(p.tri);
      for (const tri of p.tri) { references.add(tri); for (const v of tri) references.add(v); }
    }
    for (const p of neuf) {
      assert.ok(!references.has(p) && !references.has(p.couleur) && !references.has(p.tri));
      for (const tri of p.tri) {
        assert.ok(!references.has(tri));
        for (const v of tri) assert.ok(!references.has(v), `${p.nom} : vecteur partagé entre appels`);
      }
    }
    neuf[0].couleur[0] = .12345;
    neuf[0].tri[0][0][0] += 10;
    neuf[0].tri[0][3][1] += 2;
    assert.deepEqual(options, { niveau });
    assert.equal(empreinte(niveaux[niveau]), attendu);
    assert.equal(empreinte(cabanon.creer(options)), attendu);
  }
});
