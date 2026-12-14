(function (B) {
  'use strict';

  // Bande autonome de 4 m selon x, 0,9 m selon z ; pieds au sol y = 0.
  // Brins de 0,23 à 0,60 m avant couchage : hauteur et longueur sont distinctes.
  // Sections triangulaires fermées, sans carte transparente ni face doublée.
  const GROUPE = 'herbes-seches';
  const PALETTE = [
    ['paille-claire', [142, 133, 103]],
    ['paille', [119, 111, 82]],
    ['paille-grise', [104, 103, 79]],
    ['olive', [82, 88, 58]],
    ['olive-sombre', [65, 71, 45]],
    ['brun', [86, 70, 48]],
    ['brun-sombre', [62, 52, 36]]
  ];
  const FIN = [0, 0.24, 0.52, 0.78];
  const SECONDAIRE = [0, 0.34, 0.70];
  const SIMPLE = [0, 0.52];

  function lineaire(v) {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }
  function alea(graine) {
    let etat = graine >>> 0;
    return function () {
      etat = (etat + 0x6d2b79f5) | 0;
      let n = Math.imul(etat ^ (etat >>> 15), etat | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  function moins(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function croix(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function unitaire(a) {
    const d = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / d, a[1] / d, a[2] / d];
  }

  // Bézier cubique : départ vertical, ventre incurvé et extrémité retombante.
  // Le plan de courbure varie par brin ; la section garde son orientation pour
  // éviter de vriller les faces très fines entre les deux anneaux du niveau 1.
  function courbe(p, t, derivee) {
    const s = 1 - t;
    const a = derivee ? 3 * s * (1 - 3 * t) : 3 * s * s * t;
    const b = derivee ? 3 * t * (2 - 3 * t) : 3 * s * t * t;
    const c = derivee ? 3 * t * t : t * t * t;
    const avance = b * p.coude + c * p.portee;
    const y = a * p.depart + b * p.sommet + c * p.retombee;
    return [avance * p.dx, y, avance * p.dz];
  }

  function preparer(r, x, z, direction, principal) {
    const releve = r() < (principal ? 0.12 : 0.07);
    // Éventail borné à 1,5 rad : même deux longs brins opposés tiennent dans
    // 0,9 m, en comptant l'écartement des pieds et la largeur du niveau 1.
    const angle = direction + (r() - 0.5) * 1.5;
    const p = {
      x: x + (r() - 0.5) * 0.075,
      z: z + (r() - 0.5) * 0.075,
      dx: Math.cos(angle), dz: Math.sin(angle),
      depart: releve ? 0.52 : 0.22 + r() * 0.13,
      sommet: releve ? 0.72 : 0.12 + r() * 0.13,
      retombee: releve ? 0.27 : 0.015 + r() * 0.055,
      coude: releve ? 0.28 : 0.55,
      portee: releve ? 0.55 : 0.88 + r() * 0.13,
      largeur: 0.006 + r() * 0.007,
      teinte: 0,
      echelle: 1
    };
    const couleur = r();
    p.teinte = couleur < 0.08 ? 0 : couleur < 0.38 ? 1 : couleur < 0.56 ? 2
      : couleur < 0.77 ? 3 : couleur < 0.88 ? 4 : couleur < 0.96 ? 5 : 6;
    const longueur = principal ? 0.39 + r() * 0.21 : 0.23 + r() * 0.34;
    let precedent = courbe(p, 0, false), total = 0;
    for (let i = 1; i <= 24; i++) {
      const suivant = courbe(p, i / 24, false);
      total += Math.hypot(...moins(suivant, precedent));
      precedent = suivant;
    }
    p.echelle = longueur / total;
    return p;
  }

  // Déplacement de toute la touffe, jamais écrasement des pointes sur une limite.
  // Calcul identique aux deux niveaux, avec la marge du brin simplifié plus large.
  function contenir(brins) {
    const min = [Infinity, Infinity], max = [-Infinity, -Infinity];
    for (const p of brins) {
      const marge = p.largeur * 0.8;
      for (let i = 0; i <= 24; i++) {
        const q = courbe(p, i / 24, false);
        const x = p.x + q[0] * p.echelle, z = p.z + q[2] * p.echelle;
        min[0] = Math.min(min[0], x - marge); max[0] = Math.max(max[0], x + marge);
        min[1] = Math.min(min[1], z - marge); max[1] = Math.max(max[1], z + marge);
      }
    }
    const x = Math.max(0, -2 - min[0]) - Math.max(0, max[0] - 2);
    const z = Math.max(0, -0.45 - min[1]) - Math.max(0, max[1] - 0.45);
    for (const p of brins) { p.x += x; p.z += z; }
  }

  function brin(piece, p, anneaux, largeurLOD) {
    const sommets = [], faces = [];
    const travers = [-p.dz, 0, p.dx];
    for (const t of anneaux) {
      const q = courbe(p, t, false), tangent = unitaire(courbe(p, t, true));
      const dessus = croix(tangent, travers);
      const largeur = p.largeur * largeurLOD * (0.36 + 0.9 * Math.sin(Math.PI * t)) * (1 - 0.9 * t);
      const epaisseur = largeur * 0.045;
      const centre = [p.x + q[0] * p.echelle, q[1] * p.echelle, p.z + q[2] * p.echelle];
      for (const [u, v] of [[-0.5, -1 / 3], [0.5, -1 / 3], [0, 2 / 3]]) {
        sommets.push(centre.map((valeur, k) => valeur + travers[k] * u * largeur + dessus[k] * v * epaisseur));
      }
    }
    const q = courbe(p, 1, false), pointe = sommets.length;
    sommets.push([p.x + q[0] * p.echelle, q[1] * p.echelle, p.z + q[2] * p.echelle]);
    faces.push([2, 1, 0, 'pied']);
    for (let i = 0; i < anneaux.length - 1; i++) {
      for (let j = 0; j < 3; j++) {
        const a = i * 3 + j, b = i * 3 + (j + 1) % 3;
        const c = b + 3, d = a + 3, cote = j === 0 ? 'dessous' : 'dessus';
        faces.push([a, b, c, cote], [a, c, d, cote]);
      }
    }
    const fin = (anneaux.length - 1) * 3;
    for (let j = 0; j < 3; j++) {
      faces.push([fin + j, fin + (j + 1) % 3, pointe, j === 0 ? 'dessous' : 'dessus']);
    }

    // Lisser longitudinalement et sur la nervure, conserver le pli des marges.
    // Dessus et dessous ne partagent pas leurs normales : ils ne s'annulent pas.
    const normales = Object.create(null);
    for (const f of faces) {
      const n = croix(moins(sommets[f[1]], sommets[f[0]]), moins(sommets[f[2]], sommets[f[0]]));
      for (let i = 0; i < 3; i++) {
        const cle = f[3] + f[i];
        if (!normales[cle]) normales[cle] = [0, 0, 0];
        for (let k = 0; k < 3; k++) normales[cle][k] += n[k];
      }
    }
    for (const cle of Object.keys(normales)) normales[cle] = unitaire(normales[cle]);
    for (const f of faces) {
      piece.tri.push([sommets[f[0]], sommets[f[1]], sommets[f[2]],
        normales[f[3] + f[0]], normales[f[3] + f[1]], normales[f[3] + f[2]]]);
    }
  }

  function creer(options) {
    options = options || {};
    const graine = Number.isFinite(options.graine) ? options.graine >>> 0 : 0x415e;
    const simple = options.niveau === 1;
    const pieces = PALETTE.map(([nom, couleur]) => ({
      nom: 'poste-herbes-seches-' + nom, tri: [], mat: 27,
      couleur: couleur.map(lineaire), groupe: GROUPE
    }));
    for (let i = 0; i < 60; i++) {
      const r = alea((graine ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0);
      // Une seule stratification longitudinale, largeur libre : pas de rangées.
      const x = -1.94 + (i + 0.5) * (3.88 / 60) + (r() - 0.5) * 0.12;
      const z = (r() - 0.5) * 0.84;
      const direction = -0.3 + Math.sin(x * 1.9) * 0.35 + (r() - 0.5) * 1.2
        + (r() < 0.12 ? Math.PI : 0);
      const brins = [];
      for (let j = 0; j < 4; j++) brins.push(preparer(r, x, z, direction, j === 0));
      contenir(brins);
      // Un quatrième tronçon pour le brin le plus courbé de chaque touffe.
      // Les trois autres gardent trois tronçons ; budget constant par touffe.
      let detail = 0;
      for (let j = 1; j < brins.length; j++) {
        if ((brins[j].depart + brins[j].sommet) / brins[j].portee
            > (brins[detail].depart + brins[detail].sommet) / brins[detail].portee) detail = j;
      }
      for (let j = 0; j < (simple ? 1 : brins.length); j++) {
        const p = brins[j];
        brin(pieces[p.teinte], p, simple ? SIMPLE : j === detail ? FIN : SECONDAIRE, simple ? 1.35 : 1);
      }
    }
    // 60 × (22 + 3 × 16) = 4 200 ; simplifié : 60 × 10 = 600 triangles.
    return pieces.filter(piece => piece.tri.length > 0);
  }

  B.poste = B.poste || {};
  B.poste[GROUPE] = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
