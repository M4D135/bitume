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
  const NOIR = [.014, .012, .010], IVOIRE = [.60, .51, .37];
  const PEINTURE = [.022, .020, .018], ALU = [.195, .171, .148];
  const ORANGE = [.95, .171, .013], ROUGE = [.363, .033, .010];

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
    { id: 'tours', centre: [.596, .51599075, .00364001], r: .05344985, pas: 96, min: 0, max: 13, divisions: 65 },
    { id: 'eau', centre: [.596, .51422708, -.07995784], r: .02419615, pas: 64, min: 40, max: 120, divisions: 16 },
    { id: 'huile', centre: [.596, .51568363, .08292891], r: .022924, pas: 64, min: 0, max: 8, divisions: 16 }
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
    // L'assemblage peut transformer les normales reçues : aucun alias vers
    // les repères persistants des cadrans ne doit altérer la création suivante.
    piece.tri.push([a, b, c, na.slice(), nb.slice(), nc.slice()]);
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

  function texte(piece, f, mot, h, v, taille, t, epaisseur = taille * .102) {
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

    // Tôle peinte : le tablier continue derrière le moyeu. Le bord est roulé
    // sur 3,2 mm, sans la coupe horizontale de l'ancienne planche à y = .43.
    const plan = repere([.608, .516, 0]), contour = [];
    for (let i = 0; i <= 48; i++) {
      const a = PI * i / 48;
      contour.push([.16 * Math.cos(a), (.439 + .136 * Math.sin(a) - .516) / plan.haut[1]]);
    }
    for (const [h, y] of [[-.157, .414], [-.145, .386], [-.122, .368], [-.078, .361],
      [0, .36075], [.078, .361], [.122, .368], [.145, .386], [.157, .414]]) {
      contour.push([h, (y - .516) / plan.haut[1]]);
    }
    const normalesContour = contour.map((p, i) => {
      const a = contour[(i + contour.length - 1) % contour.length], b = contour[(i + 1) % contour.length];
      const avant = unit([p[1] - a[1], a[0] - p[0], 0]);
      const apres = unit([b[1] - p[1], p[0] - b[0], 0]);
      const n = unit(add(avant, apres)); return plan.n(n[0], n[1], 0);
    });
    const plaque = piece('planche-grain', 7.375, PEINTURE);
    const centrePlan = plan.p(0, -.018, 0), centreDos = plan.p(0, -.018, -.0064);
    const profilBord = Array.from({ length: 7 }, (_, j) => {
      const a = PI * j / 6;
      return [.0032 * (1 - Math.sin(a)), -.0032 * (1 - Math.cos(a))];
    });
    const bord = (p, n, j) => add(plan.p(p[0], p[1], profilBord[j][1]), mul(n, -profilBord[j][0]));
    for (let i = 0; i < contour.length; i++) {
      const p = contour[i], q = contour[(i + 1) % contour.length];
      const n = normalesContour[i], nq = normalesContour[(i + 1) % contour.length];
      triangle(plaque, centrePlan, bord(p, n, 0), bord(q, nq, 0), plan.face);
      triangle(plaque, centreDos, bord(q, nq, 6), bord(p, n, 6), mul(plan.face, -1));
      for (let j = 0; j < 6; j++) {
        const normale = (c, k) => unit(add(mul(c, Math.sin(PI * k / 6)), mul(plan.face, Math.cos(PI * k / 6))));
        const a = bord(p, n, j), b = bord(q, nq, j), c = bord(q, nq, j + 1), d = bord(p, n, j + 1);
        triangle(plaque, a, d, c, normale(n, j), normale(n, j + 1), normale(nq, j + 1));
        triangle(plaque, a, c, b, normale(n, j), normale(nq, j + 1), normale(nq, j));
      }
    }

    // Grain géométrique très bas, dans la peinture : positions et relief stables.
    // Le grain reste lisible même dans un rendu simple sans les matières FERRO.
    const grain = piece('planche-grain-relief', 7.375, PEINTURE.map(v => v * 1.45));
    const hash = i => {
      let n = Math.imul(i ^ 0x135c0de, 1597334677);
      n = Math.imul(n ^ (n >>> 16), 2246822519);
      return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
    };
    const dedans = (h, v) => contour.every((p, i) => {
      const q = contour[(i + 1) % contour.length];
      return (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (h - p[0]) > .00008;
    });
    let grains = 0;
    for (let i = 0; i < 2400 && grains < 480; i++) {
      const h = (hash(i * 5) * 2 - 1) * .155, v = (hash(i * 5 + 1) * .23 - .155) / plan.haut[1];
      if (!dedans(h, v)) continue;
      const p = plan.p(h, v, .000025);
      if (CADRANS.some(c => Math.hypot(p[1] - c.centre[1], p[2] - c.centre[2]) < c.r + .003)) continue;
      const r = .0004 + hash(i * 5 + 2) * .0005, a = TAU * hash(i * 5 + 3);
      const sommet = plan.p(h, v, .00012 + hash(i * 5 + 4) * .00008), base = [];
      for (let j = 0; j < 3; j++) base.push(plan.p(h + r * Math.cos(a + j * TAU / 3), v + r * Math.sin(a + j * TAU / 3), .000025));
      for (let j = 0; j < 3; j++) triangle(grain, sommet, base[j], base[(j + 1) % 3]);
      triangle(grain, base[2], base[1], base[0], mul(plan.face, -1));
      grains++;
    }

    // Cinq vis creuses, dont la fixation latérale gauche visible sur la référence.
    const attaches = [[-.0598115, .5453176, .94], [.0644368, .5444311, .75],
      [-.0745162, .4736384, 1.12], [.073151, .4740694, 1.12], [-.1206719, .5114111, .70]];
    attaches.forEach(([z, y, taille], i) => {
      const f = { ...plan, centre: plan.p(z, (y - .516) / plan.haut[1], .0003) };
      f.p = (h, v, t) => add(f.centre, mul(add(mul(f.droite, h), add(mul(f.haut, v), mul(f.face, t))), taille));
      const bague = piece('vis-' + (i + 1) + '-cuvette', 7.375, NOIR);
      tourner(bague, f, [[.003, 0], [.0059, 0], [.0062, .0004], [.0056, .0011], [.0032, .0008]], 24);
      const tete = piece('vis-' + (i + 1) + '-tete', 1.125, [.085, .072, .057]);
      tourner(tete, f, [[.00125, .00015], [.0028, .00015], [.0031, .0007], [.0028, .00125], [.00125, .00125], [.00125, .00035]], 24);
      const creux = piece('vis-' + (i + 1) + '-fente', 7, [.004, .0035, .003]);
      disque(creux, f, .00125, .0002, 24);
    });

    for (const c of CADRANS) {
      const { id, f, r, pas } = c, grand = id === 'tours';
      const bord = grand ? .00275 : .00172, fond = -.0032;
      const boitier = piece(id + '-boitier', 7, NOIR);
      tourner(boitier, f, [[r - .001, -.012], [r, -.010], [r, -.0008], [r - bord, -.0004], [r - bord - .0003, fond], [r - .003, -.011]], pas);

      const lunette = piece(id + '-lunette', 1.25, ALU);
      tourner(lunette, f, [[r - .0004, -.0010], [r, -.0003], [r, .0003], [r - bord * .24, .0011],
        [r - bord * .5, .0015], [r - bord * .76, .0011], [r - bord, .00035], [r - bord, -.0010]], pas);
      const face = piece(id + '-fond', 7, [.016, .014, .011]);
      disque(face, f, r - bord + .00005, fond, pas);
      const rehaut = piece(id + '-rehaut', 7, [.012, .010, .0075]);
      tourner(rehaut, f, [[r - bord, -.0011], [r - bord, fond], [r - bord - .0012, fond], [r - bord - .0008, -.0015]], pas);

      const graduations = piece(id + '-graduations', 7, IVOIRE);
      const chiffres = piece(id + '-chiffres', 7, IVOIRE);
      let rouge;
      if (grand) rouge = piece('tours-zone-rouge', 7, ROUGE);
      const rExt = r - bord - (grand ? .0023 : .00135);
      for (let i = 0; i <= c.divisions; i++) {
        const a = -2.36 + 4.72 * i / c.divisions;
        const long = grand ? i % 5 === 0 : i % 4 === 0;
        const rInt = rExt - (grand ? (long ? .0059 : .0028) : (long ? .0038 : .00175));
        const encre = grand && i >= 60 ? rouge : graduations;
        trait(encre, f, [rInt * Math.sin(a), rInt * Math.cos(a)], [rExt * Math.sin(a), rExt * Math.cos(a)],
          grand ? (long ? .00084 : .00044) : (long ? .00060 : .00038), fond + .00012);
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
          texte(chiffres, f, String(valeur), rayon * Math.sin(a), rayon * Math.cos(a), .0034, fond + .00015, .00036);
        }
        texte(chiffres, f, id === 'eau' ? 'EAU' : 'HUILE', 0, -.0065, .0024, fond + .00015);
        texte(chiffres, f, id === 'eau' ? '°C' : 'BAR', 0, -.0105, .0025, fond + .00015);
      }

      const groupe = 'aiguille-' + id;
      const aiguille = piece(id + '-aiguille', 16, ORANGE, groupe);
      const longueur = grand ? .0435 : r * .77, largeur = grand ? .00152 : .00087;
      volume(aiguille, f, [[-largeur, -(grand ? .017 : .0054)], [largeur, -(grand ? .017 : .0054)],
        [largeur * .72, .006 * (grand ? 1 : .5)], [largeur * .33, longueur * .88], [0, longueur],
        [-largeur * .33, longueur * .88], [-largeur * .72, .006 * (grand ? 1 : .5)]], -.00015, .0011);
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
