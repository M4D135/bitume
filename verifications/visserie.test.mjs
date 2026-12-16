// Fixations sur la géométrie réelle du poste.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/poste/coque.js';
const { creer } = globalThis.BITUME.poste.coque;

const sous = (a, b) => a.map((v, k) => v - b[k]);
const plus = (a, b) => a.map((v, k) => v + b[k]);
const fois = (a, s) => a.map(v => v * s);
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norme = a => Math.hypot(a[0], a[1], a[2]);
const unite = a => fois(a, 1 / norme(a));
const milieu = t => fois(plus(plus(t[0], t[1]), t[2]), 1 / 3);
const normale = t => croix(sous(t[1], t[0]), sous(t[2], t[0]));

// Référence avant refonte : 7 vis de 132 triangles et 4 rivets de 84.
const AVANT = 7 * 132 + 4 * 84, BUDGET = 4000;
const QUART = { metal: 340, sombre: 136 }, RIVET = { metal: 98, sombre: 28 };
const NB_QUARTS = 7, NB_RIVETS = 10;

const pieces = creer();
const parNom = nom => pieces.find(p => p.nom === nom);
const vis = parNom('coque-vis-creuses'), rivets = parNom('coque-rivets'), fonds = parNom('coque-fonds-vis');
const contacts = parNom('coque-joints-vis'), sombres = [...fonds.tri, ...contacts.tri];

// Distance d'un point à un triangle (point le plus proche, Ericson).
function distance(p, a, b, c) {
  const ab = sous(b, a), ac = sous(c, a), ap = sous(p, a);
  const d1 = scal(ab, ap), d2 = scal(ac, ap);
  if (d1 <= 0 && d2 <= 0) return norme(ap);
  const bp = sous(p, b), d3 = scal(ab, bp), d4 = scal(ac, bp);
  if (d3 >= 0 && d4 <= d3) return norme(bp);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return norme(sous(ap, fois(ab, d1 / (d1 - d3))));
  const cp = sous(p, c), d5 = scal(ab, cp), d6 = scal(ac, cp);
  if (d6 >= 0 && d5 <= d6) return norme(cp);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return norme(sous(ap, fois(ac, d2 / (d2 - d6))));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return norme(sous(bp, fois(sous(c, b), (d4 - d3) / (d4 - d3 + d5 - d6))));
  const k = 1 / (va + vb + vc);
  return norme(sous(ap, plus(fois(ab, vb * k), fois(ac, vc * k))));
}

// Regroupe les triangles d'une pièce métallique par fixation, puis rattache
// à chacune ses triangles sombres. Repère local : centre sur l'axe, axe sortant.
function amas(piece) {
  const liste = [];
  for (const t of piece.tri) {
    const m = milieu(t);
    let a = liste.find(x => norme(sous(x.graine, m)) < .02);
    if (!a) liste.push(a = { graine: m, metal: [], sombre: [] });
    a.metal.push(t);
  }
  for (const a of liste) {
    a.centre = fois(a.metal.reduce((s, t) => plus(s, milieu(t)), [0, 0, 0]), 1 / a.metal.length);
    a.axe = unite(a.metal.reduce((s, t) => plus(s, normale(t)), [0, 0, 0]));
    a.haut = p => scal(sous(p, a.centre), a.axe);
    a.rayon = p => { const d = sous(p, a.centre); return norme(sous(d, fois(a.axe, scal(d, a.axe)))); };
    a.sommets = cle => a[cle].flatMap(t => t.slice(0, 3));
  }
  return liste;
}
const quarts = amas(vis), tetes = amas(rivets);
const toutes = [...quarts, ...tetes];
const orphelins = [];
for (const t of sombres) {
  const m = milieu(t), a = toutes.find(x => norme(sous(x.centre, m)) < .015);
  if (a) a.sombre.push(t); else orphelins.push(t);
}
const etendue = (valeurs) => Math.max(...valeurs) - Math.min(...valeurs);
const mm = v => (v * 1000).toFixed(2) + ' mm';

test('pièces, noms, matières et couleurs conservés', () => {
  const noms = pieces.map(p => p.nom);
  assert.equal(new Set(noms).size, noms.length, 'nom de pièce en double');
  const connus = /^coque-(retour-laque|capot-rouge|bande-(gauche|droite)|flanc-(gauche|droit)-rouge|interieur-mat|jonc-aluminium|plaque-grise|rivets|vis-creuses|fonds-vis|joints-vis|joints-toles|patine-(gauche|droite)-[012])$/;
  for (const nom of noms) assert.match(nom, connus, 'pièce inconnue : ' + nom);
  assert.equal(parNom('coque-retour-laque').mat, 17.125);
  for (const nom of ['coque-retour-laque', 'coque-capot-rouge', 'coque-bande-gauche', 'coque-bande-droite', 'coque-flanc-gauche-rouge',
    'coque-flanc-droit-rouge', 'coque-interieur-mat', 'coque-jonc-aluminium', 'coque-plaque-grise', 'coque-joints-toles']) {
    assert.ok(parNom(nom) && parNom(nom).tri.length, 'pièce manquante : ' + nom);
  }
  for (const [p, mat, couleur] of [[rivets, 1.25, [.64, .61, .56]], [vis, 1.125, [.40, .38, .34]], [fonds, 7, [.018, .016, .014]]]) {
    assert.ok(p, 'pièce de visserie manquante');
    assert.equal(p.mat, mat);
    assert.deepEqual(p.couleur, couleur);
  }
  for (const p of pieces) assert.equal(p.groupe, 'caisse', p.nom);
});

test('budget : au plus 4000 triangles ajoutés', () => {
  const total = vis.tri.length + rivets.tri.length + sombres.length;
  assert.ok(total > AVANT, 'aucune géométrie ajoutée');
  assert.ok(total - AVANT <= BUDGET, `${total - AVANT} triangles ajoutés pour ${BUDGET}`);
  assert.equal(vis.tri.length, NB_QUARTS * QUART.metal);
  assert.equal(rivets.tri.length, NB_RIVETS * RIVET.metal);
  assert.equal(sombres.length, NB_QUARTS * QUART.sombre + NB_RIVETS * RIVET.sombre);
});

test('triangles sains : finis, non dégénérés, normales unitaires et sortantes', () => {
  for (const p of [vis, rivets, fonds, contacts]) for (const t of p.tri) {
    assert.equal(t.length, 6, p.nom);
    for (const v of t) assert.ok(v.length === 3 && v.every(Number.isFinite), p.nom + ' : valeur non finie');
    const n = normale(t);
    assert.ok(norme(n) > 1e-12, p.nom + ' : triangle dégénéré');
    for (const nv of t.slice(3)) {
      assert.ok(Math.abs(norme(nv) - 1) < 1e-6, p.nom + ' : normale non unitaire');
      assert.ok(scal(nv, n) > 0, p.nom + ' : normale opposée à la face');
    }
  }
});

test('inventaire : 7 quarts de tour, 10 rivets, sans doublon, symétriques', () => {
  assert.equal(quarts.length, NB_QUARTS);
  assert.equal(tetes.length, NB_RIVETS);
  assert.equal(orphelins.length, 0, 'triangles sombres sans fixation');
  for (const a of quarts) { assert.equal(a.metal.length, QUART.metal); assert.equal(a.sombre.length, QUART.sombre); }
  for (const a of tetes) { assert.equal(a.metal.length, RIVET.metal); assert.equal(a.sombre.length, RIVET.sombre); }
  for (let i = 0; i < toutes.length; i++) for (let j = 0; j < i; j++) {
    assert.ok(norme(sous(toutes[i].centre, toutes[j].centre)) > .03, 'deux fixations superposées');
  }
  for (const cote of [-1, 1]) {
    assert.equal(quarts.filter(a => a.centre[2] * cote > .2).length, 3, 'trois quarts de tour par flanc');
    const bord = tetes.filter(a => a.centre[2] * cote > .2);
    assert.equal(bord.length, 5, 'cinq rivets par bord');
    assert.ok(bord.filter(a => a.centre[0] > .15 && a.centre[0] < .62).length >= 3, 'rivets hors du cadrage cockpit');
  }
  assert.equal(quarts.filter(a => Math.abs(a.centre[2]) < .01 && a.centre[0] > .82 && a.centre[0] < .90).length, 1, 'attache de plaque');
  const xs = cote => tetes.filter(a => a.centre[2] * cote > 0).map(a => Math.round(a.centre[0] * 1e4)).sort((a, b) => a - b);
  assert.deepEqual(xs(-1), xs(1), 'rivets gauche et droite décalés');
});

test('quart de tour : relief, coupelle, chanfreins, fente et joint sombre', () => {
  for (const a of quarts) {
    const sm = a.sommets('metal'), ss = a.sommets('sombre');
    const haut = Math.max(...sm.map(a.haut)), relief = etendue(sm.map(a.haut));
    assert.ok(relief > .0015 && relief < .004, 'relief ' + mm(relief));
    const coupe = Math.max(...sm.map(a.rayon));
    assert.ok(coupe > .005 && coupe < .008, 'rayon de coupelle ' + mm(coupe));

    // Chanfreins à 35–55° de l'axe, tournés vers l'extérieur : lèvre de coupelle et tête.
    const chanfreins = a.metal.filter(t => {
      const n = unite(normale(t)), c = scal(n, a.axe);
      return c > .55 && c < .9 && scal(n, sous(milieu(t), a.centre)) > 0;
    });
    const dans = (r0, r1) => chanfreins.filter(t => { const r = a.rayon(milieu(t)); return r > r0 && r < r1; }).length;
    assert.ok(dans(.0057, .0064) >= 30, 'chanfrein de coupelle absent');
    assert.ok(dans(.0032, .0038) >= 24, 'chanfrein de tête absent');
    // La cuvette redescend vers la tête : faces tournées vers l'axe.
    assert.ok(a.metal.filter(t => { const n = unite(normale(t)); return scal(n, a.axe) > .3 && scal(n, sous(milieu(t), a.centre)) < 0 && a.rayon(milieu(t)) > .004; }).length >= 30, 'cuvette absente');

    // Fente : deux parois opposées en métal, un fond sombre long et étroit sous le sommet.
    const parois = a.metal.filter(t => Math.abs(scal(unite(normale(t)), a.axe)) < .15 && a.rayon(milieu(t)) < .0028);
    assert.ok(parois.length >= 8, 'parois de fente absentes');
    const somme = parois.reduce((s, t) => plus(s, unite(normale(t))), [0, 0, 0]);
    assert.ok(norme(somme) < .2 * parois.length, 'parois de fente non opposées');
    const fond = a.sombre.filter(t => fonds.tri.includes(t));
    assert.equal(fond.length, 16, 'fond de fente');
    const creux = haut - Math.max(...fond.flatMap(t => t.slice(0, 3)).map(a.haut));
    assert.ok(creux >= .0016 && creux <= .0021, 'profondeur de fente ' + mm(creux));
    const pts = fond.flatMap(t => t.slice(0, 3));
    let longueur = 0;
    for (const p of pts) for (const q of pts) longueur = Math.max(longueur, norme(sous(p, q)));
    const aire = fond.reduce((s, t) => s + norme(normale(t)) / 2, 0);
    assert.ok(longueur > .0065 && longueur < .0085, 'longueur de fente ' + mm(longueur));
    assert.ok(aire / longueur > .0007 && aire / longueur < .0016, 'largeur de fente ' + mm(aire / longueur));

    // Anneau de contact : déborde légèrement de la coupelle, au ras de la tôle.
    const debord = Math.max(...ss.map(a.rayon)) - coupe;
    assert.ok(debord > .0003 && debord < .0012, 'débord du joint ' + mm(debord));
    assert.ok(Math.min(...ss.map(a.haut)) < Math.min(...sm.map(a.haut)), 'joint sombre au-dessus de la coupelle');
    // Anneau d'ombre au pied de la tête, au fond de la cuvette.
    assert.ok(a.sombre.filter(t => { const r = a.rayon(milieu(t)); return r > .0036 && r < .0043 && haut - a.haut(milieu(t)) > .0013; }).length >= 30, 'ombre de cuvette absente');
  }
});

test('rivet : tête en relief, chanfrein, dôme et anneau sombre', () => {
  for (const a of tetes) {
    const sm = a.sommets('metal'), ss = a.sommets('sombre');
    const relief = etendue(sm.map(a.haut)), rayon = Math.max(...sm.map(a.rayon));
    assert.ok(relief > .001 && relief < .0025, 'relief ' + mm(relief));
    assert.ok(rayon > .0025 && rayon < .0045, 'rayon ' + mm(rayon));
    const chanfrein = a.metal.filter(t => { const c = scal(unite(normale(t)), a.axe); return c > .55 && c < .9; });
    assert.ok(chanfrein.length >= 24, 'chanfrein absent');
    const dome = a.metal.filter(t => scal(unite(normale(t)), a.axe) >= .9);
    assert.ok(dome.length >= 32, 'dôme absent');
    const debord = Math.max(...ss.map(a.rayon)) - rayon;
    assert.ok(debord > .0003 && debord < .0012, 'débord du joint ' + mm(debord));
  }
});

test('pose : chaque empreinte repose entièrement sur une vraie surface', () => {
  const support = pieces.filter(p => p !== vis && p !== rivets && p !== fonds && p !== contacts).flatMap(p => p.tri);
  for (const a of toutes) {
    const ss = a.sommets('sombre');
    const loin = Math.max(...ss.map(p => norme(sous(p, a.centre))));
    const bord = ss.filter(p => norme(sous(p, a.centre)) > .96 * loin);
    assert.ok(bord.length >= 16, 'bord de joint introuvable');
    for (const p of bord) {
      let d = Infinity;
      for (const t of support) { d = Math.min(d, distance(p, t[0], t[1], t[2])); if (d < .0002) break; }
      assert.ok(d < .0008, `joint à ${mm(d)} de la coque en x=${p[0].toFixed(3)} z=${p[2].toFixed(3)}`);
    }
  }
});

test('géométrie fixe : deux constructions identiques', () => {
  const autre = creer();
  for (const p of [vis, rivets, fonds, contacts]) {
    assert.equal(JSON.stringify(autre.find(q => q.nom === p.nom).tri), JSON.stringify(p.tri), p.nom);
  }
});
