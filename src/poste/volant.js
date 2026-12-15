/* BITUME — volant original, en mètres, braquage nul.
   Repère local : droite, haut du volant, vers le pilote ; D × U = N.
   Caméra 05-pause : pivot (840, 883.44), contour relevé sur vingt repères.
   Les trous et les empreintes des vis sont de la géométrie, sans disque noir.
   Couleurs linéaires ; grain FERRO, brossage du bouchon en facettes annulaires.
   creer({ usure: 0..1 }) : usure géométrique, 1 par défaut ; aucune ressource externe. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI, C = [0.308, 0.513, 0];
  const longueur = Math.hypot(-0.9605, 0.2783);
  const N = [-0.9605 / longueur, 0.2783 / longueur, 0];
  const U = [N[1], -N[0], 0];
  const ajouter = (a, b) => a.map((v, i) => v + b[i]);
  const soustraire = (a, b) => a.map((v, i) => v - b[i]);
  const fois = (a, s) => a.map(v => v * s);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unitaire = a => fois(a, 1 / Math.hypot(...a));
  const direction = p => [U[0] * p[1] + N[0] * p[2], U[1] * p[1] + N[1] * p[2], p[0]];
  const monde = p => ajouter(C, direction(p));

  // Le sens direct est déterminé par les normales sortantes, jamais par le centre
  // global : ce dernier donnerait un mauvais sens sur l'intérieur du tore / des trous.
  function triangle(tri, a, b, c, na, nb, nc) {
    const normale = croix(soustraire(b, a), soustraire(c, a));
    if (Math.hypot(...normale) < 1e-14) return;
    if (produit(normale, ajouter(ajouter(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    tri.push([a, b, c, na, nb, nc]);
  }
  function quad(tri, a, b, c, d, na, nb, nc, nd) {
    triangle(tri, a, b, c, na, nb, nc);
    triangle(tri, a, c, d, na, nc, nd);
  }
  function bande(tri, a, b, na, nb) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      quad(tri, a[i], a[j], b[j], b[i], na[i], na[j], nb[j], nb[i]);
    }
  }
  function piece(pieces, nom, tri, mat, couleur) {
    pieces.push({ nom: 'poste-volant-' + nom,
      tri: tri.map(t => [monde(t[0]), monde(t[1]), monde(t[2]), direction(t[3]), direction(t[4]), direction(t[5])]),
      mat, couleur: couleur.slice(), groupe: 'volant' });
  }

  // Surface tournée autour de N. Le profil va du dos à la face, puis à l'axe.
  // Normales par tangentes centrées : les bagues et le bombé restent lisses.
  function tourner(profil, segments, cx = 0, cy = 0, facettes = false) {
    const tri = [], anneaux = [], normales = [];
    for (let k = 0; k < profil.length; k++) {
      const p = profil[k], avant = profil[Math.max(0, k - 1)], apres = profil[Math.min(profil.length - 1, k + 1)];
      const dr = apres[0] - avant[0], dw = apres[1] - avant[1];
      anneaux.push(Array.from({ length: segments }, (_, i) => {
        const a = i * TAU / segments; return [cx + p[0] * Math.cos(a), cy + p[0] * Math.sin(a), p[1]];
      }));
      normales.push(Array.from({ length: segments }, (_, i) => {
        if (p[0] === 0) return [0, 0, k === 0 ? -1 : 1];
        const a = i * TAU / segments; return unitaire([dw * Math.cos(a), dw * Math.sin(a), -dr]);
      }));
      if (k) {
        // Chaque anneau de brossage garde sa pente réelle jusqu'à ses deux bords.
        // Les normales restent continues autour de l'axe, pas entre deux sillons.
        const precedent = profil[k - 1];
        const ns = facettes ? Array.from({ length: segments }, (_, i) => {
          const a = i * TAU / segments;
          return unitaire([(p[1] - precedent[1]) * Math.cos(a),
            (p[1] - precedent[1]) * Math.sin(a), precedent[0] - p[0]]);
        }) : null;
        bande(tri, anneaux[k - 1], anneaux[k], ns || normales[k - 1], ns || normales[k]);
      }
    }
    return tri;
  }

  function ovale(tri, sx, sy, dy) {
    return tri.map(t => [
      ...t.slice(0, 3).map(p => [p[0] * sx, p[1] * sy + dy, p[2]]),
      ...t.slice(3).map(n => unitaire([n[0] / sx, n[1] / sy, n[2]]))
    ]);
  }

  // Petite fibre fermée, quatre côtés : sous-pixel dans la caméra de référence.
  function fil(tri, a, b, rayon) {
    const axe = unitaire(soustraire(b, a));
    const i = unitaire(croix(axe, Math.abs(axe[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const j = croix(axe, i), normales = [], ra = [], rb = [];
    for (let k = 0; k < 4; k++) {
      const t = TAU * k / 4, n = ajouter(fois(i, Math.cos(t)), fois(j, Math.sin(t)));
      normales.push(n); ra.push(ajouter(a, fois(n, rayon))); rb.push(ajouter(b, fois(n, rayon)));
    }
    bande(tri, ra, rb, normales, normales);
    for (let k = 1; k < 3; k++) {
      const dos = fois(axe, -1);
      triangle(tri, ra[0], ra[k], ra[k + 1], dos, dos, dos);
      triangle(tri, rb[0], rb[k], rb[k + 1], axe, axe, axe);
    }
  }

  // Plaque biseautée, avec trou réellement traversant. La projection radiale
  // depuis le trou conserve les coins du contour et ne bouche jamais son centre.
  function branche(contour, trou, poli, creux) {
    // Petits rayons d'usinage : la jonction au moyeu ne forme pas une pointe.
    contour = contour.flatMap((p, i, points) => {
      const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const coupe = Math.min(0.0008, la * 0.2, lb * 0.2);
      const avant = p.map((v, k) => v + (a[k] - v) * coupe / la);
      const apres = p.map((v, k) => v + (b[k] - v) * coupe / lb);
      return [avant, p.map((v, k) => (avant[k] + 2 * v + apres[k]) / 4), apres];
    });
    const tri = [], angles = [];
    for (let i = 0; i < 24; i++) angles.push(i * TAU / 24);
    for (const p of contour) angles.push((Math.atan2(p[1] - trou[1], p[0] - trou[0]) + TAU) % TAU);
    angles.sort((a, b) => a - b);
    const aa = angles.filter((a, i) => !i || a - angles[i - 1] > 1e-8);
    const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
    const exterieur = aa.map(a => {
      const d = [Math.cos(a), Math.sin(a)]; let distance = Infinity;
      for (let i = 0; i < contour.length; i++) {
        const p = contour[i], q = contour[(i + 1) % contour.length];
        const e = [q[0] - p[0], q[1] - p[1]], h = [p[0] - trou[0], p[1] - trou[1]];
        const den = cross2(d, e);
        if (Math.abs(den) < 1e-12) continue;
        const t = cross2(h, e) / den, s = cross2(h, d) / den;
        if (t > 0 && s >= -1e-8 && s <= 1 + 1e-8) distance = Math.min(distance, t);
      }
      return [trou[0] + d[0] * distance, trou[1] + d[1] * distance];
    });
    const normalesBord = exterieur.map((p, i) => {
      const a = exterieur[(i + exterieur.length - 1) % exterieur.length], b = exterieur[(i + 1) % exterieur.length];
      const avant = unitaire([p[1] - a[1], a[0] - p[0], 0]);
      const apres = unitaire([b[1] - p[1], p[0] - b[0], 0]);
      return unitaire(ajouter(avant, apres));
    });
    const fixe = z => aa.map(() => [0, 0, z]);
    const cercle = (r, w) => aa.map(a => [trou[0] + r * Math.cos(a), trou[1] + r * Math.sin(a), w]);
    const bord = (retrait, w) => exterieur.map((p, i) => {
      const q = exterieur[(i + 1) % exterieur.length];
      const normaleFace = unitaire([q[1] - p[1], p[0] - q[0], 0]);
      const decalage = retrait / produit(normalesBord[i], normaleFace);
      return [p[0] - decalage * normalesBord[i][0], p[1] - decalage * normalesBord[i][1], w];
    });
    const dedans = aa.map(a => [-Math.cos(a), -Math.sin(a), 0]);
    const pente = (ns, z) => ns.map(n => unitaire([n[0], n[1], z]));
    const face = bord(0.00055, 0), dos = bord(0.00055, -0.0035);
    const hautTrou = cercle(0.00718, 0), basTrou = cercle(0.00675, -0.0035);
    // Le rayon de raccordement prend le ciel sur le tiers supérieur du chant.
    // Les surfaces voisines partagent une arête, pas deux plaques superposées.
    const rayon = bord(0.0017, 0);
    bande(tri, hautTrou, rayon, fixe(1), fixe(1));
    bande(poli, rayon, face, fixe(1), pente(normalesBord, 1.65));
    bande(tri, basTrou, dos, fixe(-1), fixe(-1));
    const b1 = bord(0, -0.00055), b2 = bord(0, -0.00295);
    bande(tri, face, b1, pente(normalesBord, 1), pente(normalesBord, 1));
    bande(tri, b1, b2, normalesBord, normalesBord);
    bande(tri, b2, dos, pente(normalesBord, -1), pente(normalesBord, -1));
    const t1 = cercle(0.00625, -0.00085), t2 = cercle(0.00625, -0.0030);
    bande(poli, hautTrou, t1, pente(dedans, 4), pente(dedans, 0.66));
    bande(creux, t1, t2, dedans, dedans);
    bande(tri, t2, basTrou, pente(dedans, -1), pente(dedans, -1));
    return tri;
  }

  // L'empreinte reste ouverte jusqu'au fond, son six pans a des arêtes vives.
  // Une petite portée brunie ceinture la tête polie sans empiéter sur le cache.
  function vis(cx, cy, orientation, poli) {
    const tri = [], compte = 12;
    const anneau = (r, w, hex = false) => Array.from({ length: compte }, (_, i) => {
      const a = i * TAU / compte + orientation, rr = hex && i % 2 ? r * Math.cos(Math.PI / 6) : r;
      return [cx + rr * Math.cos(a), cy + rr * Math.sin(a), w];
    });
    const pente = v => Array.from({ length: compte }, (_, i) => {
      const a = i * TAU / compte + orientation;
      return unitaire([v * Math.cos(a), v * Math.sin(a), 1]);
    });
    const portee = anneau(.00246, .00195), bord = anneau(.00231, .00232);
    const tete = anneau(.00212, .00248), plat = anneau(.00182, .00324);
    const ouverture = anneau(.00132, .00324, true), interieur = anneau(.00108, .00292, true);
    const fond = anneau(.00108, .00205, true), n = [0, 0, 1];
    bande(tri, portee, bord, pente(1.7), pente(.35));
    bande(tri, bord, tete, pente(.35), pente(.35));
    bande(poli, tete, plat, pente(1.75), pente(.28));
    bande(poli, plat, ouverture, pente(.28), pente(-.15));
    bande(tri, ouverture, interieur, pente(-.15), pente(-1.5));
    for (let i = 0; i < compte; i++) {
      const j = (i + 1) % compte;
      const a = (2 * Math.floor(i / 2) + 1) * TAU / compte + orientation;
      const d = [-Math.cos(a), -Math.sin(a), 0];
      quad(tri, interieur[i], interieur[j], fond[j], fond[i], d, d, d, d);
      triangle(tri, [cx, cy, .00205], fond[i], fond[j], n, n, n);
    }
    return tri;
  }

  function creer(options = {}) {
    const usure = options.usure === undefined ? 1 : options.usure;
    if (!Number.isFinite(usure) || usure < 0 || usure > 1) throw new RangeError('volant : usure entre 0 et 1');
    const pieces = [], cuir = [0.055, 0.048, 0.042], metal = [0.30, 0.295, 0.28];
    const surface = (a, b) => {
      const prise = Math.pow(Math.abs(Math.cos(a)), 8), face = Math.max(0, Math.sin(b));
      const r = 0.0149 - 0.00024 * usure * prise * Math.pow(face, 4);
      // Épaule supérieure un peu plus pleine à gauche. Ce profil continu relève
      // le contour extérieur sans déplacer le bord intérieur ni le pivot de prise.
      const ca = Math.cos(a), sa = Math.max(0, Math.sin(a));
      const epaule = sa * sa * (0.0005381 - 0.0005150 * ca +
        0.0062392 * ca * ca - 0.0037746 * ca * ca * ca);
      const rayon = 0.126 + epaule + (r + epaule) * Math.cos(b);
      // Méplat doux aux prises ; aucune variation aléatoire ni facette ajoutée.
      const w = r * Math.sin(b) - 0.00065 * usure * prise * Math.pow(face, 8);
      return [rayon * Math.cos(a), rayon * Math.sin(a), w];
    };
    const normale = (a, b) => {
      const e = 0.00001;
      return unitaire(croix(soustraire(surface(a + e, b), surface(a - e, b)), soustraire(surface(a, b + e), surface(a, b - e))));
    };
    const jante = [[], [], []], tours = 160, cotes = 16;
    for (let i = 0; i < tours; i++) for (let j = 0; j < cotes; j++) {
      const a = i * TAU / tours, b = j * TAU / cotes, aa = (i + 1) * TAU / tours, bb = (j + 1) * TAU / cotes;
      const lustre = usure * Math.pow(Math.max(0, Math.sin((a + aa) / 2)), 2) *
        Math.pow(Math.max(0, Math.cos((b + bb) / 2 - 0.45)), 4);
      const teinte = lustre > 0.55 ? 2 : lustre > 0.14 ? 1 : 0;
      quad(jante[teinte], surface(a, b), surface(aa, b), surface(aa, bb), surface(a, bb), normale(a, b), normale(aa, b), normale(aa, bb), normale(a, bb));
    }
    for (let i = 0; i < jante.length; i++) if (jante[i].length) {
      piece(pieces, ['jante', 'jante-patine', 'jante-lustree'][i], jante[i], 28,
        [cuir, [0.059, 0.0515, 0.045], [0.064, 0.056, 0.049]][i]);
    }
    const couture = [];
    const pointFil = (a, b) => ajouter(surface(a, b), fois(normale(a, b), 0.00010));
    for (let i = 0; i < 96; i++) {
      const a = (i + 0.5) * TAU / 96;
      const sens = i % 2 ? -1 : 1;
      fil(couture, pointFil(a - 0.010, 2.51 - sens * 0.09),
        pointFil(a + 0.010, 2.51 + sens * 0.09), 0.00011);
    }
    piece(pieces, 'couture', couture, 18.25, [0.066, 0.057, 0.048]);

    const poli = [], creux = [], ombre = [.105, .083, .068];
    const droite = [[0.016, -0.024], [0.031, -0.019], [0.111, -0.001], [0.126, 0.002], [0.126, 0.015], [0.111, 0.0215], [0.044, 0.0195], [0.018, 0.024]];
    // Faces moins hautes, relevées vers les prises ; braquage toujours nul.
    const relever = (haut, bas) => droite.map((p, i) => [p[0], p[1] + (i < 4 ? bas : haut)]);
    piece(pieces, 'branche-droite', branche(relever(0.0028, 0.0097), [0.044, 0.006], poli, creux), 1.125, metal);
    piece(pieces, 'branche-gauche', branche(relever(0.0042, 0.0103).map(p => [-p[0], p[1]]).reverse(), [-0.044, 0.006], poli, creux), 1.125, metal);
    const bas = [[-0.022, -0.019], [-0.009, -0.111], [-0.006, -0.126], [0.006, -0.126], [0.009, -0.111], [0.022, -0.019]];
    piece(pieces, 'branche-bas', branche(bas, [0, -0.038], poli, creux), 1.125, metal);

    const flasque = profil => ovale(tourner(profil, 64), 1.034, 0.97, 0.0005);
    const corps = flasque([[0, -.007], [.0304, -.007], [.0312, -.0062], [.0312, .0008]]);
    poli.push(...flasque([[.0312, .0008], [.03069, .00160], [.02996, .002]]));
    piece(pieces, 'flasque', corps.concat(flasque([[.02996, .002], [0, .002]])), 1.125, [.25, .245, .23]);

    // Gorge sous le cache, épaulement poli, puis face tournée en un seul plan.
    // La profondeur des marques d'outil reste sous le micron. Un pas constant
    // et des crêtes alternées formaient des cercles noirs à la taille de jeu.
    const cache = profil => tourner(profil, 48, 0, -.0005, true);
    creux.push(...cache([[.02255, .00195], [.02215, .00218], [.0217, .00290]]));
    poli.push(...cache([[.0217, .00290], [.0211, .00381], [.0201, .00424]]));
    const profilBouchon = [[.0201, .00424]];
    for (let i = 1; i <= 30; i++) {
      const part = (i + .054 * Math.sin(i * 2.45) * Math.sin(Math.PI * i / 30)) / 30;
      const strie = .00000020 * Math.cos(2.17 * i) * Math.sin(Math.PI * part);
      profilBouchon.push([.0201 * (1 - part), .0047 - .00046 * (1 - part) ** 1.62 + strie]);
    }
    piece(pieces, 'bouchon', cache(profilBouchon), 1.125, [.30, .28, .25]);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + i * TAU / 6;
      piece(pieces, 'vis-' + (i + 1), vis(.0263 * Math.cos(a) * 1.034,
        .0263 * Math.sin(a) * .97 + .0005, i * .29, poli), 1.125, ombre);
    }
    piece(pieces, 'portees', creux, 1.125, ombre);
    piece(pieces, 'chanfreins', poli, 1.25, [.334, .316, .31]);
    piece(pieces, 'moyeu', tourner([[0, -0.056], [0.020, -0.056], [0.026, -0.045], [0.027, -0.007], [0, -0.007]], 32), 7.375, [0.012, 0.012, 0.012]);
    piece(pieces, 'colonne', tourner([[0, -0.153], [0.012, -0.153], [0.012, -0.052], [0, -0.052]], 24), 1.125, [0.13, 0.13, 0.13]);
    return pieces;
  }

  B.poste.volant = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
