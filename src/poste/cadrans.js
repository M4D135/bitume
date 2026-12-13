/* BITUME — planche et instruments originaux, en mètres et couleurs linéaires.
   Référence : docs/design/ferroview-20261213/references/05-pause.png (1672 × 941).
   Repère : x avant, y haut, z droite. Chaque aiguille est livrée vers le haut.
   Animation : rotation autour de pivots[groupe].axe, en coordonnées du véhicule ;
   tours : angleMin + (angleMax - angleMin) * trMin / 13000 (valeur à borner).
   Les cadrans regardent l'œil (-.61,.779,0) ; aucune texture ni police chargée.
   options est réservé : la recette et son budget ne dépendent pas du rendu. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const PI = Math.PI, TAU = 2 * PI;
  const add = (a, b) => a.map((v, k) => v + b[k]);
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const mul = (a, s) => a.map(v => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const OEIL = [-.61, .779, 0];
  const NOIR = [.009, .008, .0065], IVOIRE = [.66, .55, .38];
  const CHROME = [.54, .52, .47], ROUGE = [.46, .018, .008];

  function repere(centre) {
    const face = unit(sub(OEIL, centre));
    const droite = unit(cross([0, 1, 0], face));
    const haut = unit(cross(face, droite));
    return {
      centre, face, droite, haut,
      p: (h, v, t) => add(centre, add(mul(droite, h), add(mul(haut, v), mul(face, t)))),
      n: (h, v, t) => unit(add(mul(droite, h), add(mul(haut, v), mul(face, t))))
    };
  }

  const CADRANS = [
    { id: 'tours', centre: [.596, .516, .004], r: .0539, pas: 112, min: 0, max: 13, divisions: 65 },
    { id: 'eau', centre: [.596, .514285, -.0804], r: .0247, pas: 72, min: 40, max: 120, divisions: 16 },
    { id: 'huile', centre: [.596, .515193, .084], r: .0228, pas: 72, min: 0, max: 8, divisions: 16 }
  ].map(c => ({ ...c, f: repere(c.centre) }));

  const pivots = {};
  for (const c of CADRANS) pivots['aiguille-' + c.id] = {
    centre: c.centre.slice(), axe: mul(c.f.face, -1), angleMin: -2.36, angleMax: 2.36
  };

  // Traits de caractères dessinés ici, avec courbes polygonales et chiffres complets.
  // Coordonnées du caractère : largeur 1, hauteur 1 ; aucune grille de segments LCD.
  const GLYPHES = {
    '0': [[[.5, 0], [.18, .04], [0, .23], [0, .77], [.18, .96], [.5, 1], [.82, .96], [1, .77], [1, .23], [.82, .04], [.5, 0]]],
    '1': [[[.15, .76], [.52, 1], [.52, 0]], [[.14, 0], [.9, 0]]],
    '2': [[[0, .78], [.12, .95], [.4, 1], [.75, .97], [.98, .8], [.96, .64], [.72, .43], [.08, .03], [1, .03]]],
    '3': [[[0, .92], [.32, 1], [.72, .97], [.96, .81], [.93, .66], [.67, .52], [.35, .51]], [[.67, .52], [.94, .36], [1, .19], [.78, .03], [.36, 0], [0, .1]]],
    '4': [[[.77, 0], [.77, 1], [0, .31], [1, .31]]],
    '5': [[[1, .98], [.08, .98], [.04, .54], [.65, .56], [.93, .4], [.99, .2], [.79, .04], [.39, 0], [0, .1]]],
    '6': [[[.92, .91], [.68, 1], [.34, .94], [.09, .7], [0, .3], [.1, .08], [.39, 0], [.76, .04], [.98, .24], [.92, .45], [.66, .57], [.3, .54], [.02, .38]]],
    '7': [[[0, 1], [1, 1], [.42, 0]]],
    '8': [[[.48, .51], [.09, .7], [.02, .86], [.25, .99], [.7, .99], [.97, .86], [.91, .69], [.48, .51], [.06, .32], [0, .14], [.25, .01], [.73, .01], [1, .16], [.92, .34], [.48, .51]]],
    '9': [[[.96, .62], [.65, .48], [.28, .48], [.04, .62], [0, .81], [.22, .97], [.64, 1], [.9, .88], [1, .58], [.93, .28], [.68, .06], [.38, 0], [.12, .06]]],
    'A': [[[0, 0], [.5, 1], [1, 0]], [[.2, .4], [.8, .4]]],
    'B': [[[0, 0], [0, 1], [.65, 1], [1, .85], [.95, .65], [.65, .53], [0, .53]], [[.65, .53], [1, .36], [.98, .17], [.7, 0], [0, 0]]],
    'C': [[[1, .88], [.7, 1], [.25, .94], [0, .73], [0, .25], [.25, .04], [.7, 0], [1, .13]]],
    'E': [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .52], [.82, .52]]],
    'H': [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]],
    'I': [[[.15, 1], [.85, 1]], [[.5, 1], [.5, 0]], [[.15, 0], [.85, 0]]],
    'L': [[[0, 1], [0, 0], [1, 0]]],
    'M': [[[0, 0], [0, 1], [.5, .47], [1, 1], [1, 0]]],
    'N': [[[0, 0], [0, 1], [1, 0], [1, 1]]],
    'R': [[[0, 0], [0, 1], [.65, 1], [1, .85], [.95, .65], [.65, .53], [0, .53]], [[.55, .53], [1, 0]]],
    'T': [[[0, 1], [1, 1]], [[.5, 1], [.5, 0]]],
    'U': [[[0, 1], [0, .21], [.23, 0], [.75, 0], [1, .21], [1, 1]]],
    'X': [[[0, 0], [1, 1]], [[0, 1], [1, 0]]],
    '/': [[[0, 0], [1, 1]]],
    '°': [[[.5, .68], [.1, .74], [0, .87], [.2, 1], [.7, 1], [1, .87], [.88, .74], [.5, .68]]]
  };

  function triangle(piece, a, b, c, na, nb = na, nc = na) {
    const normal = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...normal) <= 1e-14) return;
    if (!na) na = nb = nc = unit(normal);
    if (dot(normal, add(add(na, nb), nc)) < 0) {
      [b, c] = [c, b]; [nb, nc] = [nc, nb];
    }
    piece.tri.push([a, b, c, na, nb, nc]);
  }

  // Révolution d'un profil fermé. Normales analytiques lissées sur les deux axes,
  // couture périodique exacte ; l'orientation est vérifiée à l'émission des faces.
  function tourner(piece, f, profil, pas) {
    const n = profil.length;
    let aire = 0;
    for (let i = 0; i < n; i++) {
      const a = profil[i], b = profil[(i + 1) % n]; aire += a[0] * b[1] - b[0] * a[1];
    }
    const signe = aire > 0 ? 1 : -1;
    const normales = profil.map((a, i) => {
      const avant = profil[(i + n - 1) % n], apres = profil[(i + 1) % n];
      const n1 = unit([a[1] - avant[1], avant[0] - a[0], 0]);
      const n2 = unit([apres[1] - a[1], a[0] - apres[0], 0]);
      const u = unit(add(n1, n2));
      // Aux pôles, une normale axiale évite le faux creux d'un disque annulaire.
      return a[0] === 0 ? [0, Math.sign(u[1] * signe)] : [u[0] * signe, u[1] * signe];
    });
    const anneaux = profil.map(([r, t], j) => Array.from({ length: pas }, (_, i) => {
      const a = TAU * i / pas, h = Math.sin(a), v = Math.cos(a), [nr, nt] = normales[j];
      return { p: f.p(r * h, r * v, t), n: f.n(nr * h, nr * v, nt) };
    }));
    for (let j = 0; j < n; j++) for (let i = 0; i < pas; i++) {
      const a = anneaux[j][i], b = anneaux[j][(i + 1) % pas];
      const c = anneaux[(j + 1) % n][(i + 1) % pas], d = anneaux[(j + 1) % n][i];
      triangle(piece, a.p, b.p, c.p, a.n, b.n, c.n);
      triangle(piece, a.p, c.p, d.p, a.n, c.n, d.n);
    }
  }

  function disque(piece, f, r, t, pas) {
    const centre = f.p(0, 0, t);
    for (let i = 0; i < pas; i++) {
      const a = TAU * i / pas, b = TAU * (i + 1) / pas;
      triangle(piece, centre, f.p(r * Math.sin(a), r * Math.cos(a), t), f.p(r * Math.sin(b), r * Math.cos(b), t), f.face);
    }
  }

  // Encre en véritables triangles, légèrement décollée du fond pour éviter le z-fighting.
  function trait(piece, f, a, b, largeur, t) {
    const dh = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(dh, dv);
    if (l === 0) return;
    const h = -dv / l * largeur / 2, v = dh / l * largeur / 2;
    const A = f.p(a[0] + h, a[1] + v, t), C = f.p(b[0] - h, b[1] - v, t);
    triangle(piece, A, f.p(a[0] - h, a[1] - v, t), C, f.face);
    triangle(piece, A, C, f.p(b[0] + h, b[1] + v, t), f.face);
  }

  function texte(piece, f, mot, h, v, taille, t, epaisseur = taille * .072) {
    const largeur = taille * .55, avance = taille * .79;
    const origine = h - ((mot.length - 1) * avance + largeur) / 2;
    for (let i = 0; i < mot.length; i++) {
      const glyphe = GLYPHES[mot[i]];
      if (!glyphe) continue;
      for (const chemin of glyphe) for (let j = 1; j < chemin.length; j++) {
        const p = chemin[j - 1], q = chemin[j];
        trait(piece, f, [origine + i * avance + p[0] * largeur, v + (p[1] - .5) * taille],
          [origine + i * avance + q[0] * largeur, v + (q[1] - .5) * taille], epaisseur, t);
      }
    }
  }

  // Petit volume convexe fermé : la crête et les flancs des aiguilles sont modelés.
  function volume(piece, f, contour, arriere, avant) {
    const h = contour.reduce((s, p) => s + p[0], 0) / contour.length;
    const v = contour.reduce((s, p) => s + p[1], 0) / contour.length;
    const milieu = f.p(h, v, (arriere + avant) / 2);
    const devant = f.p(h, v, avant + (avant - arriere) * .28), dos = f.p(h, v, arriere);
    for (let i = 0; i < contour.length; i++) {
      const p = contour[i], q = contour[(i + 1) % contour.length];
      const a = f.p(p[0], p[1], avant), b = f.p(q[0], q[1], avant);
      const c = f.p(q[0], q[1], arriere), d = f.p(p[0], p[1], arriere);
      const nf = unit(cross(sub(a, devant), sub(b, devant)));
      triangle(piece, devant, a, b, dot(nf, f.face) < 0 ? mul(nf, -1) : nf);
      triangle(piece, dos, d, c, mul(f.face, -1));
      let n = unit(cross(sub(b, a), sub(c, a)));
      if (dot(n, sub(mul(add(a, b), .5), milieu)) < 0) n = mul(n, -1);
      triangle(piece, a, b, c, n); triangle(piece, a, c, d, n);
    }
  }

  function creer(options = {}) {
    void options;
    const pieces = [];
    const piece = (nom, mat, couleur, groupe = 'planche') => {
      const p = { nom, tri: [], mat, couleur: couleur.slice(), groupe }; pieces.push(p); return p;
    };

    // Plaque cintrée, arête chanfreinée et épaisseur réelle. Les cadrans recouvrent
    // la plaque de 9 mm ; leur fond creux reste entièrement devant elle.
    const plan = repere([.608, .516, 0]), contour = [];
    for (let i = 0; i <= 48; i++) {
      const a = PI * i / 48;
      contour.push([.16 * Math.cos(a), (.439 + .161 * Math.sin(a) - .516) / plan.haut[1]]);
    }
    contour.push([-.153, (.43 - .516) / plan.haut[1]], [.153, (.43 - .516) / plan.haut[1]]);
    const normalesContour = contour.map((p, i) => {
      const a = contour[(i + contour.length - 1) % contour.length], b = contour[(i + 1) % contour.length];
      const avant = unit([p[1] - a[1], a[0] - p[0], 0]);
      const apres = unit([b[1] - p[1], p[0] - b[0], 0]);
      const n = unit(add(avant, apres)); return plan.n(n[0], n[1], 0);
    });
    const plaque = piece('planche-grain', 7.375, [.0085, .0067, .0048]);
    const centrePlan = plan.p(0, -.018, 0), centreDos = plan.p(0, -.018, -.007);
    for (let i = 0; i < contour.length; i++) {
      const p = contour[i], q = contour[(i + 1) % contour.length];
      const a = plan.p(p[0] * .992, p[1] * .992, 0), b = plan.p(q[0] * .992, q[1] * .992, 0);
      const c = plan.p(p[0], p[1], -.0015), d = plan.p(q[0], q[1], -.0015);
      const e = plan.p(p[0], p[1], -.007), g = plan.p(q[0], q[1], -.007);
      triangle(plaque, centrePlan, a, b, plan.face);
      triangle(plaque, centreDos, g, e, mul(plan.face, -1));
      const n = normalesContour[i], nq = normalesContour[(i + 1) % contour.length];
      const bis = unit(add(n, plan.face)), bisq = unit(add(nq, plan.face));
      triangle(plaque, a, c, d, bis, bis, bisq); triangle(plaque, a, d, b, bis, bisq, bisq);
      triangle(plaque, c, e, g, n, n, nq); triangle(plaque, c, g, d, n, nq, nq);
    }

    // Quatre vis fendues, fraisées dans des cuvettes noires ; pas de décor plaqué.
    const attaches = [[-.058, .5458], [.064, .5458], [-.075, .474], [.076, .474]];
    attaches.forEach(([z, y], i) => {
      const f = { ...plan, centre: plan.p(z, (y - .516) / plan.haut[1], .0003) };
      f.p = (h, v, t) => add(f.centre, add(mul(f.droite, h), add(mul(f.haut, v), mul(f.face, t))));
      const bague = piece('vis-' + (i + 1) + '-cuvette', 7.375, NOIR);
      tourner(bague, f, [[.003, -.0006], [.0062, -.0006], [.0065, .0001], [.0059, .0007], [.0034, .0004]], 32);
      const tete = piece('vis-' + (i + 1) + '-tete', 1.125, [.055, .048, .035]);
      tourner(tete, f, [[0, -.0003], [.0028, -.0003], [.0031, .00025], [.0028, .00065], [0, .00065]], 24);
      const fente = piece('vis-' + (i + 1) + '-fente', 7, [.002, .002, .0015]);
      const a = .45 + i * .83;
      trait(fente, f, [-.0023 * Math.cos(a), -.0023 * Math.sin(a)], [.0023 * Math.cos(a), .0023 * Math.sin(a)], .00065, .0007);
    });

    for (const c of CADRANS) {
      const { id, f, r, pas } = c, grand = id === 'tours';
      const bord = grand ? .00205 : .00135, fond = -.0032;
      const boitier = piece(id + '-boitier', 7, NOIR);
      tourner(boitier, f, [[r - .001, -.012], [r, -.010], [r, -.0008], [r - bord, -.0004], [r - bord - .0003, fond], [r - .003, -.011]], pas);

      const lunette = piece(id + '-lunette', 1.25, CHROME);
      tourner(lunette, f, [[r - .0004, -.0010], [r, -.0003], [r, .0003], [r - .00028, .0011],
        [r - bord * .5, .0015], [r - bord + .0002, .0011], [r - bord, .00035], [r - bord, -.0010]], pas);
      const face = piece(id + '-fond', 7, [.008, .0075, .006]);
      disque(face, f, r - bord + .00005, fond, pas);
      const rehaut = piece(id + '-rehaut', 7, [.012, .010, .0075]);
      tourner(rehaut, f, [[r - bord, -.0011], [r - bord, fond], [r - bord - .0012, fond], [r - bord - .0008, -.0015]], pas);

      const graduations = piece(id + '-graduations', 7, IVOIRE);
      const chiffres = piece(id + '-chiffres', 7, IVOIRE);
      let rouge;
      if (grand) rouge = piece('tours-zone-rouge', 7, ROUGE);
      const rExt = r - bord - (grand ? .003 : .0015);
      for (let i = 0; i <= c.divisions; i++) {
        const a = -2.36 + 4.72 * i / c.divisions;
        const long = grand ? i % 5 === 0 : i % 4 === 0;
        const rInt = rExt - (grand ? (long ? .0059 : .0028) : (long ? .0038 : .00175));
        const encre = grand && i >= 60 ? rouge : graduations;
        trait(encre, f, [rInt * Math.sin(a), rInt * Math.cos(a)], [rExt * Math.sin(a), rExt * Math.cos(a)],
          grand ? (long ? .00065 : .00036) : (long ? .00042 : .00028), fond + .00012);
      }
      if (grand) {
        // Bande rouge étroite de 12000 à 13000, sans déplacer l'échelle.
        for (let i = 0; i < 10; i++) {
          const a = -2.36 + 4.72 * 12 / 13 + 4.72 / 13 * i / 10;
          const b = -2.36 + 4.72 * 12 / 13 + 4.72 / 13 * (i + 1) / 10;
          trait(rouge, f, [(rExt + .0013) * Math.sin(a), (rExt + .0013) * Math.cos(a)],
            [(rExt + .0013) * Math.sin(b), (rExt + .0013) * Math.cos(b)], .0007, fond + .00014);
        }
        for (let i = 0; i <= 13; i++) {
          const a = -2.36 + 4.72 * i / 13, rayon = .0332;
          texte(i >= 12 ? rouge : chiffres, f, String(i), rayon * Math.sin(a), rayon * Math.cos(a), .0050, fond + .00015);
        }
        texte(chiffres, f, 'X1000', 0, -.027, .0030, fond + .00015);
        texte(chiffres, f, 'TR/MIN', 0, -.032, .0026, fond + .00015);
      } else {
        const valeurs = id === 'eau' ? [40, 80, 120] : [0, 2, 4, 6, 8];
        for (const valeur of valeurs) {
          const a = -2.36 + 4.72 * (valeur - c.min) / (c.max - c.min), rayon = r * .55;
          texte(chiffres, f, String(valeur), rayon * Math.sin(a), rayon * Math.cos(a), .0034, fond + .00015, .00028);
        }
        texte(chiffres, f, id === 'eau' ? 'EAU' : 'HUILE', 0, -.0065, .0024, fond + .00015);
        texte(chiffres, f, id === 'eau' ? '°C' : 'BAR', 0, -.0105, .0025, fond + .00015);
      }

      const groupe = 'aiguille-' + id;
      const aiguille = piece(id + '-aiguille', 16, grand ? [1, .105, .004] : [.83, .72, .52], groupe);
      const longueur = grand ? .0435 : r * .77, largeur = grand ? .00135 : .00075;
      volume(aiguille, f, [[-largeur, -(grand ? .017 : .0054)], [largeur, -(grand ? .017 : .0054)],
        [largeur * .72, .006 * (grand ? 1 : .5)], [0, longueur], [-largeur * .72, .006 * (grand ? 1 : .5)]], -.00015, .0011);
      const moyeu = piece(id + '-moyeu', 7, [.005, .005, .0045], groupe);
      const rm = grand ? .0055 : .0025;
      // Le bras orange passe devant le moyeu, comme sur l'instrument de référence.
      tourner(moyeu, f, [[0, -.0017], [rm * .9, -.0017], [rm, -.0011], [rm * .93, -.0003],
        [rm * .70, 0], [0, 0]], grand ? 40 : 28);
    }
    return pieces;
  }

  B.poste.cadrans = { creer, pivots };
})(globalThis.BITUME = globalThis.BITUME || {});
