// Lettrage des deux essieux, au contact du profil de chaque flanc.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const chemin = fileURLToPath(new URL('../src/pneus-lettrage.js', import.meta.url));
const source = readFileSync(chemin, 'utf8');
assert.ok(!/\brequire\s*\(|\bimport\s|\bfetch\s*\(|XMLHttpRequest|\bnew\s+Image\b/.test(source), 'module procédural pur : aucune ressource chargée');
vm.runInThisContext(source, { filename: chemin });
const L = globalThis.BITUME && globalThis.BITUME.pneusLettrage;
assert.ok(L && typeof L.creer === 'function', 'API globalThis.BITUME.pneusLettrage.creer');

const JANTE = .205, BUDGET = 1800, TOL = 2e-5;
// Profil du flanc détaillé de pneu() dans voiture.js, recopié ici pour une mesure indépendante du module.
function profil(r, w) {
  const h = w / 2, q0 = JANTE + .009, dq = r - .074 - q0;
  return { q0, dq, p: [[h - .030, q0], [h - .027, q0 + .006], [h - .028, q0 + .009], [h - .013, q0 + dq * .38],
    [h - .0145, q0 + dq * .44], [h - .004, q0 + dq * .56], [h, q0 + dq * .70], [h - .003, q0 + dq * .78],
    [h - .001, q0 + dq * .87], [h - .006, r - .074], [h - .012, r - .046], [h - .024, r - .020]] };
}
// Hauteur signée d'un point au-dessus de la vraie surface (facettes du pneu comprises), son rayon et son angle.
function mesure(P, p, cote, segments) {
  const pas = 2 * Math.PI / segments, a = Math.atan2(P[2], P[0]);
  const k = Math.cos(pas / 2) / Math.cos(a - (Math.floor(a / pas) + .5) * pas);
  const q = Math.hypot(P[0], P[2]) / k, y = P[1] * cote;
  let d = Infinity;
  for (let i = 0; i + 1 < p.length; i++) {
    const ay = p[i][0], aq = p[i][1], by = p[i + 1][0] - ay, bq = p[i + 1][1] - aq;
    const t = Math.max(0, Math.min(1, ((y - ay) * by + (q - aq) * bq) / (by * by + bq * bq)));
    d = Math.min(d, Math.hypot(y - ay - by * t, q - aq - bq * t));
  }
  let i = 0;
  while (i < p.length - 2 && q >= p[i + 1][1]) i++;
  const ys = p[i][0] + (p[i + 1][0] - p[i][0]) * (q - p[i][1]) / (p[i + 1][1] - p[i][1]);
  return { h: y >= ys ? d : -d, q, a };
}
const cle = (P, pas = 1e6) => P.map(v => Math.round(v * pas)).join(',');
const croix = (a, b, c) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
};
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function controlerForme(tris, nom) {
  assert.ok(Array.isArray(tris) && tris.length > 0, nom + ' : des triangles');
  assert.ok(tris.length <= BUDGET, `${nom} : ${tris.length} triangles pour un budget de ${BUDGET}`);
  for (const t of tris) {
    assert.equal(t.length, 6, nom + ' : triangle [a, b, c, nA, nB, nC]');
    for (const v of t) { assert.equal(v.length, 3); for (const x of v) assert.ok(Number.isFinite(x), nom + ' : nombres finis'); }
    const g = croix(t[0], t[1], t[2]), l = Math.hypot(...g);
    assert.ok(l > 0, nom + ' : aucun triangle dégénéré');
    for (let i = 3; i < 6; i++) {
      assert.ok(Math.abs(Math.hypot(...t[i]) - 1) < 1e-9, nom + ' : normales unitaires');
      assert.ok(scal(g, t[i]) > 0, nom + ' : face orientée comme ses normales');
    }
  }
}

function controlerFlanc(r, w, cote, segments) {
  const nom = `r=${r} l=${w} côté=${cote} segments=${segments}`;
  const tris = L.creer({ rayon: r, largeur: w, cote, segments });
  controlerForme(tris, nom);
  const { p, q0, dq } = profil(r, w);

  // Chaque sommet est soit au sommet du relief (1 à 1,4 mm), soit ancré au ras de la gomme : rien ne flotte.
  let hauts = 0, pieds = 0, hMin = Infinity, hMax = -Infinity;
  const estHaut = new Map(), bases = [];
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const m = mesure(t[i], p, cote, segments);
    if (m.h > .0005) {
      assert.ok(m.h >= .001 - TOL && m.h <= .0014 + TOL, `${nom} : relief de ${(m.h * 1000).toFixed(3)} mm hors de 1 à 1,4 mm`);
      hauts++; hMin = Math.min(hMin, m.h); hMax = Math.max(hMax, m.h); estHaut.set(cle(t[i]), true);
    } else {
      assert.ok(m.h <= TOL && m.h >= -.0004, `${nom} : pied à ${(m.h * 1000).toFixed(3)} mm de la surface (plan flottant ou enfoui)`);
      pieds++; estHaut.set(cle(t[i]), false); bases.push(m);
    }
  }
  assert.ok(hauts > 0 && pieds > 0, nom + ' : un dessus et des pieds');

  // Les dessus regardent dehors ; le relief est fermé : toute arête qui touche un dessus est partagée par deux
  // faces de sens opposés (seules les arêtes de pied, noyées dans la gomme, sont libres).
  const aretes = new Map();
  for (const t of tris) {
    const k = [cle(t[0]), cle(t[1]), cle(t[2])];
    if (k.every(c => estHaut.get(c))) {
      assert.ok(croix(t[0], t[1], t[2])[1] * cote > 0, nom + ' : dessus tourné vers l\'extérieur');
      for (let i = 3; i < 6; i++) assert.ok(t[i][1] * cote > 0, nom + ' : normale du dessus vers l\'extérieur');
    }
    for (let i = 0; i < 3; i++) {
      const a = k[i], b = k[(i + 1) % 3];
      if (a === b || (!estHaut.get(a) && !estHaut.get(b))) continue;
      aretes.set(a + '>' + b, (aretes.get(a + '>' + b) || 0) + 1);
    }
  }
  for (const [ar, nb] of aretes) {
    const [a, b] = ar.split('>');
    assert.equal(nb, 1, nom + ' : arête du relief parcourue une seule fois dans chaque sens');
    assert.equal(aretes.get(b + '>' + a), 1, nom + ' : relief fermé jusqu\'à la gomme, sans bord libre');
  }

  // Deux inscriptions diamétralement opposées : le flanc est invariant par demi-tour autour de l'axe.
  const sommets = new Set(), tournes = new Set();
  for (const t of tris) for (let i = 0; i < 3; i++) { sommets.add(cle(t[i], 1e5)); tournes.add(cle([-t[i][0], t[i][1], -t[i][2]], 1e5)); }
  assert.equal(sommets.size, tournes.size);
  for (const s of sommets) assert.ok(tournes.has(s), nom + ' : deux inscriptions opposées');

  // Lisible de dehors : autour de l'inscription centrée sur π/2, le sens de lecture (croissant en angle côté +y,
  // décroissant côté −y) commence par le fût plein du B et finit par les barres ouvertes du E.
  const texte = bases.map(m => ({ q: m.q, x: cote * Math.atan2(Math.sin(m.a - Math.PI / 2), Math.cos(m.a - Math.PI / 2)) }))
    .filter(m => Math.abs(m.x) < .6 && m.q > q0 + .40 * dq && m.q < q0 + .88 * dq);
  assert.ok(texte.length > 50, nom + ' : inscription autour de π/2');
  const xs = texte.map(m => m.x), qs = texte.map(m => m.q);
  const xMin = Math.min(...xs), xMax = Math.max(...xs), qMin = Math.min(...qs), qMax = Math.max(...qs), marge = .045 * (xMax - xMin);
  assert.ok(qMax - qMin > .35 * dq, nom + ' : lettres hautes d\'au moins un tiers du flanc');
  const entreBarres = m => { const v = (m.q - qMin) / (qMax - qMin); return v > .23 && v < .37; };
  assert.ok(texte.some(m => m.x < xMin + marge && entreBarres(m)), nom + ' : le B ouvre l\'inscription (texte non inversé)');
  assert.ok(!texte.some(m => m.x > xMax - marge && entreBarres(m)), nom + ' : le E la ferme, ouvert à droite (texte non inversé)');
  return { tris, hMin, hMax };
}

const ROUES = [[.345, .34], [.369, .44]];
for (const [r, w] of ROUES) {
  const flancs = {};
  for (const cote of [1, -1]) {
    const { tris, hMin, hMax } = flancs[cote] = controlerFlanc(r, w, cote, 96);
    console.log(`ok  r=${r} l=${w} côté=${cote > 0 ? '+1' : '-1'} : ${tris.length} triangles, relief ${(hMin * 1000).toFixed(2)} à ${(hMax * 1000).toFixed(2)} mm`);
    assert.equal(JSON.stringify(L.creer({ rayon: r, largeur: w, cote, segments: 96 })), JSON.stringify(tris), 'résultat déterministe');
  }
  // Le côté −1 est le côté +1 retourné d'un demi-tour (rotation, pas miroir) : même texte, lisible des deux côtés.
  const a = new Set(), b = new Set();
  for (const t of flancs[1].tris) for (let i = 0; i < 3; i++) a.add(cle([t[i][0], -t[i][1], -t[i][2]], 1e5));
  for (const t of flancs[-1].tris) for (let i = 0; i < 3; i++) b.add(cle(t[i], 1e5));
  assert.equal(a.size, b.size, 'côtés superposables par rotation');
  for (const s of a) assert.ok(b.has(s), 'côtés superposables par rotation');
  controlerFlanc(r, w, 1, 64);
  // Niveau lointain (profil de flanc simplifié) : forme valide et dans le budget.
  controlerForme(L.creer({ rayon: r, largeur: w, cote: -1, segments: 32 }), `r=${r} segments=32`);
}
// Valeurs par défaut et entrées impossibles.
controlerForme(L.creer({ rayon: .345, largeur: .34 }), 'valeurs par défaut');
assert.deepEqual(L.creer({ rayon: .25, largeur: .3, cote: 1, segments: 96 }), [], 'flanc trop bas : aucun marquage');
assert.deepEqual(L.creer({}), [], 'sans cotes : aucun marquage');
// Le volume du lettrage doit être présent sur les deux côtés de toutes les montes du jeu.
for (const module of ['carene', 'main', 'voiture']) await import('../src/' + module + '.js');
const formes = globalThis.BITUME.voiture.FORMES;
for (const [essieu, largeur] of [['av', .34], ['ar', .44]]) {
  const base = 'pneu-' + essieu;
  for (const monte of ['slicks', 'inter', 'pluie', 'neige']) for (const niveau of [0, 1]) {
    const nom = monte === 'slicks' && niveau === 0 ? base : [base, monte, niveau].join('-');
    const f = formes[nom];
    for (const cote of [-1, 1]) {
      let haut = 0;
      for (const t of f.tri) for (let i = 0; i < 3; i++)
        haut = Math.max(haut, cote * (t[i][1] * f.taille[1] + f.centre[1]) - largeur / 2);
      assert.ok(haut > .0005 && haut <= .0014 + TOL, nom + ' : relief du flanc ' + cote);
    }
  }
  assert.equal(formes[base + '-2'].taille[1], largeur, 'pneu lointain sans lettrage');
}
console.log('pneus-lettrage : tous les contrôles passent');
