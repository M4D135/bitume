// Mission 10 — érables tombés : mètres, couleurs linéaires, dessus orientés +Y.
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TEINTES = [
    [0.235, 0.098, 0.025], // ocre humide
    [0.180, 0.047, 0.018], // rouille
    [0.066, 0.029, 0.015], // brun
    [0.310, 0.185, 0.049]  // or
  ];
  // Alternance sinus / pointe : les deux petits lobes basilaires restent distincts.
  const CONTOUR = [[-0.30, 0], [-0.34, -0.43], [-0.04, -0.30],
    [0.38, -0.78], [0.40, -0.27], [1, 0], [0.42, 0.26],
    [0.37, 0.73], [-0.03, 0.29], [-0.36, 0.41]];

  function graineEntiere(graine) {
    if (typeof graine === 'number' && Number.isFinite(graine)) return graine >>> 0;
    if (typeof graine === 'string') {
      let h = 2166136261;
      for (let i = 0; i < graine.length; i++) h = Math.imul(h ^ graine.charCodeAt(i), 16777619);
      return h >>> 0;
    }
    return 20261214;
  }

  function hasard(graine) {
    let etat = graine >>> 0;
    return function () {
      etat = (etat + 0x6d2b79f5) | 0;
      let h = Math.imul(etat ^ (etat >>> 15), 1 | etat);
      h ^= h + Math.imul(h ^ (h >>> 7), 61 | h);
      return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
    };
  }

  function normale(a, b, c) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0]];
  }

  function feuille(r, indice, niveau, teinte) {
    const longueur = 0.06 + 0.05 * r();
    const angle = r() * Math.PI * 2;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const largeur = 0.88 + 0.18 * r();
    const recroquevillee = indice % 5 === 0;
    const courbure = recroquevillee ? 0.003 + 0.0045 * r() : 0.00015 + 0.00065 * r();
    const sens = r() * Math.PI * 2;
    const cs = Math.cos(sens), ss = Math.sin(sens);
    const phase = r() * Math.PI * 2;
    const pli = 0.0012 + 0.00065 * r();

    // Tirages identiques aux deux niveaux : aucun déplacement lors de la bascule.
    const principaux = CONTOUR.map(([x, z], j) => {
      const variation = j === 0 ? 1 : 0.94 + 0.12 * r();
      return [x * variation, z * variation * largeur];
    });
    const bord = [];
    for (let j = 0; j < 10; j++) {
      const a = principaux[j], b = principaux[(j + 1) % 10];
      bord.push(a);
      for (let k = 1; k < 4; k++) {
        const t = [0, 0.28, 0.46, 0.74][k];
        const dent = k === 2 ? 1.13 + 0.06 * r() : 0.98;
        const dx = b[0] - a[0], dz = b[1] - a[1];
        // Déplacement radial : les dents gardent l'ordre angulaire du contour.
        bord.push([(a[0] + dx * t) * dent, (a[1] + dz * t) * dent]);
      }
    }
    const courbeTige = 0.015 + r() * 0.025;
    const milieuTige = courbeTige * (0.16 / 0.35);
    // Les deux rives encadrent la diagonale attache/pointe, même avec une tige courbe.
    const petiole = [[-0.46, milieuTige - 0.012], [-0.65, courbeTige],
      [-0.46, milieuTige + 0.012]];
    // La cote de 6–11 cm est le diamètre projeté, pétiole compris, indépendant du cap.
    const enveloppe = bord.concat(petiole);
    let diametre = 0;
    for (let i = 0; i < enveloppe.length; i++) for (let j = i + 1; j < enveloppe.length; j++) {
      diametre = Math.max(diametre, Math.hypot(enveloppe[i][0] - enveloppe[j][0],
        enveloppe[i][1] - enveloppe[j][1]));
    }
    const echelle = longueur / diametre;
    // Densité p(x) croissante vers +2 ; tirage libre en z pour casser les alignements.
    const q = (indice + r()) / 60;
    const x0 = -1.91 + 3.82 * Math.sqrt(q);
    const z0 = -1.91 + 3.82 * r();
    const points = [], indices = [];
    function ajouter(x, z, nervure, hauteurFixe) {
      const bout = Math.max(0, x * cs + z * ss - 0.08);
      const h = hauteurFixe === undefined
        ? courbure * bout * bout + nervure + 0.00012 * (1 + Math.sin(phase + x * 7 + z * 5))
        : hauteurFixe;
      points.push([x0 + echelle * (x * ca - z * sa), 0.002 + h,
        z0 + echelle * (x * sa + z * ca)]);
      return points.length - 1;
    }
    function face(a, b, c) {
      // Une feuille est une membrane ouverte : seul son dessus est exposé au-dessus du sol.
      if (normale(points[a], points[b], points[c])[1] < 0) indices.push([a, c, b]);
      else indices.push([a, b, c]);
    }

    const contour = niveau === 0 ? bord : principaux;
    const perimetre = contour.map(([x, z]) => ajouter(x, z, 0));
    const centre = ajouter(0, 0, pli * 0.38);
    const nervures = new Map();
    if (niveau === 0) for (let j = 1; j < 10; j += 2) {
      const p = principaux[j];
      // Cinq arêtes palmées, chacune courbée et légèrement différente.
      nervures.set(j * 4, ajouter(p[0] * 0.54, p[1] * 0.54,
        pli * (1 + 0.12 * Math.sin(phase + j))));
    }
    for (let j = 0; j < contour.length; j++) {
      const k = (j + 1) % contour.length;
      if (nervures.has(j)) {
        const n = nervures.get(j);
        face(centre, perimetre[k], n);
        face(n, perimetre[k], perimetre[j]);
      } else if (nervures.has(k)) {
        const n = nervures.get(k);
        face(centre, n, perimetre[j]);
        face(n, perimetre[k], perimetre[j]);
      } else face(centre, perimetre[k], perimetre[j]);
    }
    const tige = petiole.map(([x, z], j) => ajouter(x, z, 0, j === 1 ? 0 : 0.0001));
    face(perimetre[0], tige[0], tige[1]);
    if (niveau === 0) face(perimetre[0], tige[1], tige[2]);

    // Moyenne pondérée par l'aire sur les sommets communs, puis normalisation unitaire.
    const normales = points.map(() => [0, 0, 0]);
    for (const [a, b, c] of indices) {
      const n = normale(points[a], points[b], points[c]);
      for (const id of [a, b, c]) for (let j = 0; j < 3; j++) normales[id][j] += n[j];
    }
    for (const n of normales) {
      const d = Math.hypot(n[0], n[1], n[2]);
      if (d > 0) for (let j = 0; j < 3; j++) n[j] /= d;
      else n[1] = 1;
    }
    return { nom: 'poste-feuilles-' + String(indice).padStart(2, '0'),
      tri: indices.map(([a, b, c]) => [points[a], points[b], points[c], normales[a], normales[b], normales[c]]),
      mat: 27, couleur: TEINTES[teinte].slice(), groupe: 'feuilles' };
  }

  B.poste['feuilles'] = {
    creer(options) {
      options = options || {};
      const graine = graineEntiere(options.graine);
      const niveau = Number.isFinite(options.niveau) && options.niveau >= 1 ? 1 : 0;
      const pieces = [];
      for (let i = 0; i < 60; i++) {
        const r = hasard((graine ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0);
        pieces.push(feuille(r, i, niveau, (i + (graine & 3)) % 4));
      }
      // N0 : 60 × (50 limbe + 2 pétiole) = 3120. N1 : 60 × (10 + 1) = 660.
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});

