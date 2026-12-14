/* BITUME — suspension avant du poste : mètres, x avant, y haut, z droite.
   Géométrie originale déterministe ; couleurs linéaires. Peaux en goutte calées
   sur 20 contours de 05-pause.png (1672 × 941). Ancrages et moyeux inchangés.
   11 988 triangles ; les détails cachés financent le vernis, les chapes et la durite. */
(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const TAU = 2 * Math.PI;
  const plus = (a, b) => a.map((v, k) => v + b[k]);
  const moins = (a, b) => a.map((v, k) => v - b[k]);
  const fois = (a, k) => a.map(v => v * k);
  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = a => fois(a, 1 / Math.hypot(...a));
  const entre = (a, b, t) => plus(a, fois(moins(b, a), t));
  const noir = [.010, .011, .012], fonte = [.025, .027, .030];
  const acier = [.075, .080, .086], poli = [.18, .19, .20];
  const laque = 17.125;

  // Les normales analytiques restent lisses sur les tubes ; les chants usinés
  // et les six faces des écrous gardent leur arête. Aucun triangle double face.
  function face(tri, a, b, c, na, nb, nc) {
    const n = croix(moins(b, a), moins(c, a));
    if (produit(n, n) < 1e-24) return;
    if (produit(n, plus(plus(na, nb), nc)) < 0) tri.push([a, c, b, na, nc, nb]);
    else tri.push([a, b, c, na, nb, nc]);
  }
  function plan(tri, a, b, c, n) { face(tri, a, b, c, n, n, n); }
  function repere(a, b) {
    const t = unite(moins(b, a));
    const u = unite(croix(t, Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
    return { t, u, v: croix(t, u), longueur: Math.hypot(...moins(b, a)) };
  }

  // Solide de révolution, éventuellement elliptique (profilés des triangles).
  function tour(a, b, profil, cotes = 16, aplati = 1, facettes = false) {
    const tri = [], { t, u, v, longueur } = repere(a, b);
    const anneaux = profil.map(([s, r], i) => {
      const prev = profil[Math.max(0, i - 1)], next = profil[Math.min(profil.length - 1, i + 1)];
      const pente = (next[1] - prev[1]) / ((next[0] - prev[0]) * longueur);
      const centre = entre(a, b, s);
      return Array.from({ length: cotes }, (_, j) => {
        const q = TAU * j / cotes, co = Math.cos(q), si = Math.sin(q);
        return { p: plus(centre, plus(fois(u, r * co), fois(v, r * aplati * si))),
          n: unite(plus(plus(fois(u, co), fois(v, si / aplati)), fois(t, -pente))) };
      });
    });
    for (let i = 0; i < anneaux.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes, A = anneaux[i][j], C = anneaux[i][k], D = anneaux[i + 1][k], E = anneaux[i + 1][j];
      if (facettes) {
        let n = unite(croix(moins(C.p, A.p), moins(D.p, A.p)));
        if (produit(n, plus(A.n, C.n)) < 0) n = fois(n, -1);
        plan(tri, A.p, C.p, D.p, n); plan(tri, A.p, D.p, E.p, n);
      } else {
        face(tri, A.p, C.p, D.p, A.n, C.n, D.n); face(tri, A.p, D.p, E.p, A.n, D.n, E.n);
      }
    }
    for (const [i, sens] of [[0, -1], [anneaux.length - 1, 1]]) {
      const centre = entre(a, b, profil[i][0]), n = fois(t, sens);
      for (let j = 0; j < cotes; j++) plan(tri, centre, anneaux[i][j].p, anneaux[i][(j + 1) % cotes].p, n);
    }
    return tri;
  }
  const tube = (a, b, r, cotes = 16, aplati = 1) => tour(a, b, [[0, r], [1, r]], cotes, aplati);

  function boule(c, r, cotes = 10, latitudes = 5) {
    const tri = [];
    const point = (i, j) => {
      const p = Math.PI * i / latitudes, q = TAU * j / cotes;
      const n = [Math.sin(p) * Math.cos(q), Math.cos(p), Math.sin(p) * Math.sin(q)];
      return { p: plus(c, fois(n, r)), n };
    };
    for (let i = 0; i < latitudes; i++) for (let j = 0; j < cotes; j++) {
      const a = point(i, j), b = point(i + 1, j), c1 = point(i + 1, j + 1), d = point(i, j + 1);
      face(tri, a.p, b.p, c1.p, a.n, b.n, c1.n);
      face(tri, a.p, c1.p, d.p, a.n, c1.n, d.n);
    }
    return tri;
  }

  // Couronne fermée ou secteur de couronne : rotor ventilé, chapes, étrier.
  function bague(c, axe, r0, r1, epaisseur, cotes = 48, debut = 0, arc = TAU) {
    const tri = [], { t, u, v } = repere(c, plus(c, axe));
    const radial = q => plus(fois(u, Math.cos(q)), fois(v, Math.sin(q)));
    const point = (q, r, h) => plus(c, plus(fois(radial(q), r), fois(t, h)));
    const h = epaisseur / 2;
    for (let j = 0; j < cotes; j++) {
      const q = debut + arc * j / cotes, w = debut + arc * (j + 1) / cotes;
      for (const z of [-h, h]) {
        const n = fois(t, Math.sign(z)), a = point(q, r0, z), b = point(w, r0, z), d = point(w, r1, z), e = point(q, r1, z);
        plan(tri, a, b, d, n); plan(tri, a, d, e, n);
      }
      for (const r of [r0, r1]) {
        const sens = r === r0 ? -1 : 1, n = fois(radial(q), sens), m = fois(radial(w), sens);
        const a = point(q, r, -h), b = point(w, r, -h), d = point(w, r, h), e = point(q, r, h);
        face(tri, a, b, d, n, m, m); face(tri, a, d, e, n, m, n);
      }
    }
    if (arc < TAU - 1e-8) for (const [q, sens] of [[debut, -1], [debut + arc, 1]]) {
      const n = fois(plus(fois(u, -Math.sin(q)), fois(v, Math.cos(q))), sens);
      const a = point(q, r0, -h), b = point(q, r1, -h), d = point(q, r1, h), e = point(q, r0, h);
      plan(tri, a, b, d, n); plan(tri, a, d, e, n);
    }
    return tri;
  }

  function ressort(a, b, de, fin) {
    const tri = [], { t, u, v, longueur } = repere(a, b);
    const spires = 8, pas = 56, cotes = 5, rayon = .023, fil = .0025;
    const anneaux = [];
    for (let i = 0; i <= pas; i++) {
      const s = i / pas, q = TAU * spires * s;
      const radial = plus(fois(u, Math.cos(q)), fois(v, Math.sin(q)));
      const tangente = unite(plus(fois(t, longueur * (fin - de)),
        fois(plus(fois(u, -Math.sin(q)), fois(v, Math.cos(q))), rayon * TAU * spires)));
      const traverse = croix(tangente, radial);
      const centre = plus(entre(a, b, de + (fin - de) * s), fois(radial, rayon));
      anneaux.push({ centre, tangente, points: Array.from({ length: cotes }, (_, j) => {
        const p = TAU * j / cotes, n = unite(plus(fois(radial, Math.cos(p)), fois(traverse, Math.sin(p))));
        return { p: plus(centre, fois(n, fil)), n };
      }) });
    }
    for (let i = 0; i < pas; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes, a1 = anneaux[i].points[j], b1 = anneaux[i].points[k], c1 = anneaux[i + 1].points[k], d = anneaux[i + 1].points[j];
      face(tri, a1.p, b1.p, c1.p, a1.n, b1.n, c1.n); face(tri, a1.p, c1.p, d.p, a1.n, c1.n, d.n);
    }
    for (const [i, sens] of [[0, -1], [pas, 1]]) {
      const r = anneaux[i], n = fois(r.tangente, sens);
      for (let j = 0; j < cotes; j++) plan(tri, r.centre, r.points[j].p, r.points[(j + 1) % cotes].p, n);
    }
    return tri;
  }

  // Bord roulé du collier : une section ovale continue remplace le chant plat
  // d'une rondelle et porte le reflet fin visible autour de la rotule.
  function collier(c, axe) {
    const tri = [], { t, u, v } = repere(c, plus(c, axe));
    const point = (i, j) => {
      const q = TAU * i / 16, p = TAU * j / 6;
      const radial = plus(fois(u, Math.cos(q)), fois(v, Math.sin(q)));
      return { p: plus(c, plus(fois(radial, .015 + .006 * Math.cos(p)), fois(t, .010 * Math.sin(p)))),
        n: unite(plus(fois(radial, Math.cos(p) / .006), fois(t, Math.sin(p) / .010))) };
    };
    for (let i = 0; i < 16; i++) for (let j = 0; j < 6; j++) {
      const a = point(i, j), b = point(i + 1, j), c1 = point(i + 1, j + 1), d = point(i, j + 1);
      face(tri, a.p, b.p, c1.p, a.n, b.n, c1.n); face(tri, a.p, c1.p, d.p, a.n, c1.n, d.n);
    }
    return tri;
  }

  
  // Profil fermé en goutte : nez arrondi, bord de fuite aminci. La peau se
  // développe sous la ligne des articulations ; les centres mécaniques ne bougent pas.
  function profile(a, b, largeur, hauteur, dessous, sections) {
    const tri = [], {t, u, v, longueur} = repere(a, b), cotes = 16;
    const anneaux = sections.map(([s, e, f], i) => {
      const prev = sections[Math.max(0, i - 1)], next = sections[Math.min(sections.length - 1, i + 1)];
      const de = (next[1] - prev[1]) / (next[0] - prev[0]);
      const df = (next[2] - prev[2]) / (next[0] - prev[0]);
      const centre = plus(entre(a, b, s), fois(v, dessous * f));
      const points = Array.from({length: cotes}, (_, j) => {
        const q = TAU * j / cotes, co = Math.cos(q), si = Math.sin(q);
        const x = largeur * (co + .20 * (co * co - 1));
        const y = hauteur * si * (.70 + .30 * co) / .754247233266;
        const dx = -largeur * si * (1 + .40 * co);
        const dy = hauteur * (co * (.70 + .30 * co) - .30 * si * si) / .754247233266;
        const radial = plus(fois(u, x), fois(v, y));
        const dq = plus(fois(u, dx * e), fois(v, dy * e));
        const ds = plus(fois(t, longueur), plus(fois(radial, de), fois(v, dessous * df)));
        let n = unite(croix(dq, ds));
        if (produit(n, radial) < 0) n = fois(n, -1);
        return {p: plus(centre, fois(radial, e)), n};
      });
      return {centre, points};
    });
    for (let i = 0; i < anneaux.length - 1; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes, a1 = anneaux[i].points[j], b1 = anneaux[i].points[k];
      const c1 = anneaux[i + 1].points[k], d = anneaux[i + 1].points[j];
      face(tri, a1.p, b1.p, c1.p, a1.n, b1.n, c1.n);
      face(tri, a1.p, c1.p, d.p, a1.n, c1.n, d.n);
    }
    for (const [i, sens] of [[0, -1], [anneaux.length - 1, 1]]) {
      const r = anneaux[i], n = fois(t, sens);
      for (let j = 0; j < cotes; j++) plan(tri, r.centre, r.points[j].p, r.points[(j + 1) % cotes].p, n);
    }
    return tri;
  }

  function platine(c, s) {
    const p = Array.from({length: 8}, (_, i) => c.map((v, k) => v + ((i >> k & 1) ? 1 : -1) * s[k] / 2));
    const tri = [];
    for (const [ids, n] of [
      [[0, 2, 6, 4], [-1, 0, 0]], [[1, 5, 7, 3], [1, 0, 0]],
      [[0, 4, 5, 1], [0, -1, 0]], [[2, 3, 7, 6], [0, 1, 0]],
      [[0, 1, 3, 2], [0, 0, -1]], [[4, 6, 7, 5], [0, 0, 1]]
    ]) { plan(tri, p[ids[0]], p[ids[1]], p[ids[2]], n); plan(tri, p[ids[0]], p[ids[2]], p[ids[3]], n); }
    return tri;
  }

  // Durite souple continue, tangente aux raccords. Le rayon est métrique,
  // les normales suivent la courbe au lieu de reprendre celles de petits cylindres.
  function durite(points) {
    const tri = [], pas = 20, cotes = 6, rayon = .0028, anneaux = [];
    for (let i = 0; i <= pas; i++) {
      const s = i / pas, r = 1 - s;
      const centre = points[0].map((_, k) => r*r*r*points[0][k] + 3*r*r*s*points[1][k] +
        3*r*s*s*points[2][k] + s*s*s*points[3][k]);
      const derivee = points[0].map((_, k) => 3*r*r*(points[1][k]-points[0][k]) +
        6*r*s*(points[2][k]-points[1][k]) + 3*s*s*(points[3][k]-points[2][k]));
      const {t, u, v} = repere(centre, plus(centre, derivee));
      anneaux.push({centre, t, points: Array.from({length: cotes}, (_, j) => {
        const q = TAU*j/cotes, n = plus(fois(u, Math.cos(q)), fois(v, Math.sin(q)));
        return {p: plus(centre, fois(n, rayon)), n};
      })});
    }
    for (let i = 0; i < pas; i++) for (let j = 0; j < cotes; j++) {
      const k = (j + 1) % cotes, a = anneaux[i].points[j], b = anneaux[i].points[k];
      const c = anneaux[i+1].points[k], d = anneaux[i+1].points[j];
      face(tri, a.p, b.p, c.p, a.n, b.n, c.n); face(tri, a.p, c.p, d.p, a.n, c.n, d.n);
    }
    for (const [i, sens] of [[0, -1], [pas, 1]]) {
      const r = anneaux[i], n = fois(r.t, sens);
      for (let j = 0; j < cotes; j++) plan(tri, r.centre, r.points[j].p, r.points[(j+1)%cotes].p, n);
    }
    return tri;
  }

  function creer(options = {}) {
    // Pose statique d'assemblage ; les roues et la simulation restent à l'appelant.
    void options;
    const pieces = [], profilsGauches = {};
    const ajouter = (nom, tri, mat = laque, couleur = noir) => {
      pieces.push({ nom: 'suspension-droite-' + nom, tri, mat, couleur: couleur.slice(), groupe: 'caisse' });
    };
    const ecrou = (nom, p, axe, r = .010, ep = .006) => {
      const n = unite(axe);
      const profil = r > .0085 ? [[0, r * .87], [.18, r], [.82, r], [1, r * .87]] : [[0, r], [1, r]];
      ajouter(nom, tour(plus(p, fois(n, -ep / 2)), plus(p, fois(n, ep / 2)),
        profil, 6, 1, true), 1.125, acier);
    };
    const chape = (nom, p, axe = [1, 0, 0], rayon = .013) => {
      const n = unite(axe), tri = platine(plus(p, [0, -.011, -.009]), [.034, .022, .010]);
      for (const s of [-1, 1]) tri.push(...bague(plus(p, fois(n, s * .009)), n, .0045, rayon, .004, 6));
      ajouter(nom, tri, 1.125, fonte);
      ajouter(nom + '-axe', tube(plus(p, fois(n, -.016)), plus(p, fois(n, .016)), .004, 8), 1.25, poli);
      ecrou(nom + '-ecrou', plus(p, fois(n, .018)), n, .007, .004);
    };

    // Axes hérités intacts, jusqu'aux ancrages de coque à z = 0,15 m.
    // Les largeurs/hauteurs règlent la peau noire autour de ces axes.
    const bras = [
      ['bras-haut', [1.35, .400481246969, .653305927761], [1.55, .397703652613, .392857774648], .018, .013, .0146, .008],
      ['bras-bas', [1.29, .402040632204, .657697146262], [1.05, .418383433026, .385849593467], .019, .0125, .0045],
      ['troisieme-bras', [1.29, .357659935658, .599814490798], [1.04, .391981194683, .415843601389], .013, .0063, .0012]
    ];
    for (const [nom, a, b, largeur, hauteur, dessous, dessousGauche = dessous] of bras) {
      const dedans = entre(a, b, (.15 - a[2]) / (b[2] - a[2]));
      const dehors = [[0, .35, 0], [.07, .40, 0], [.19, 1, 1], [1, 1, 1]];
      const interieur = [[0, 1, 1], [1, .55, 0]];
      ajouter(nom, profile(a, b, largeur, hauteur, dessous, dehors));
      ajouter(nom + '-prolongement', profile(b, dedans, largeur, hauteur, dessous, interieur));
      if (dessousGauche !== dessous) {
        // La peau supérieure droite est 6,6 mm plus basse dans l'image 05.
        // Seule la section libre diffère : les deux yeux et les axes restent en miroir.
        profilsGauches['suspension-droite-' + nom] = profile(a, b, largeur, hauteur, dessousGauche, dehors);
        profilsGauches['suspension-droite-' + nom + '-prolongement'] =
          profile(b, dedans, largeur, hauteur, dessousGauche, interieur);
      }
      const direction = unite(moins(b, a));
      ajouter(nom + '-rotule', boule(a, .0105), 1.25, acier);
      ecrou(nom + '-contre-ecrou', plus(a, fois(direction, .027)), direction, .0088, .006);
      chape(nom + '-ancrage', dedans, [1, 0, 0]);
    }

    const sommet = [1.29, .409203191121, .657753066486];
    const bas = [1.35, .205, .685], moyeu = [1.35, .29, .685];
    // Porte-moyeu incliné : raccord supérieur soudé, jambes inférieures et
    // fusée traversante. Chaque barre aboutit à un volume porteur.
    ajouter('porte-moyeu', [
      ...tour(bas, sommet, [[0, .013], [.20, .018], [.44, .020], [.80, .014], [1, .012]], 12, .78),
      ...tube(sommet, bras[0][1], .011, 12),
      ...tube([1.316, .355, .675], bras[2][1], .011, 10)
    ], 1.125, fonte);
    ajouter('collier-porte-moyeu', collier(sommet, moins(bras[1][2], bras[1][1])), 1.125, fonte);
    ajouter('fusee', tour(moyeu, [1.35, .29, .85], [[0, .026], [.18, .026], [.25, .020], [.75, .020], [.80, .014], [1, .014]], 12), 1.125, acier);
    for (const [nom, p] of [['avant', [1.63, .245, .15]], ['arriere', [.91, .235, .15]]]) {
      ajouter('triangle-inferieur-' + nom, tube(bas, p, .0065, 10, .9));
      chape('triangle-inferieur-' + nom + '-ancrage', p);
    }
    ajouter('rotule-inferieure', boule(bas, .012), 1.25, acier);

    // Frein dans la jante existante : deux pistes séparées par une lame d'air,
    // seize aubes et bol solidaire de la fusée (aucune nouvelle roue).
    const roue = [1.35, .29, .755], z = [0, 0, 1], disque = [];
    for (const dz of [-.0055, .0055]) disque.push(...bague(plus(roue, [0, 0, dz]), z, .068, .162, .0035, 24));
    for (let j = 0; j < 16; j++) disque.push(...bague(roue, z, .081, .158, .0075, 1, j * TAU / 16, .034));
    ajouter('disque', disque, 1.125, [.27, .285, .30]);
    ajouter('bol-disque', bague([1.35, .29, .738], z, .019, .070, .025, 16), 1.125, fonte);
    ajouter('roulement', bague([1.35, .29, .784], z, .014, .039, .035, 12), 1.125, acier);
    for (let j = 0; j < 6; j++) {
      const q = TAU * j / 6;
      ecrou('vis-bol-' + j, [1.35 + .055 * Math.cos(q), .29 + .055 * Math.sin(q), .724], z, .006, .004);
    }
    // Secteur arrière ; deux mâchoires reliées au-dessus du bord du disque.
    const etrier = [];
    for (const dz of [-.024, .024]) etrier.push(...bague(plus(roue, [0, 0, dz]), z, .124, .179, .018, 6, -.39, .78));
    etrier.push(...bague(roue, z, .165, .183, .052, 6, -.39, .78));
    ajouter('etrier', etrier, 1.125, [.093, .099, .107]);
    // Avec l'axe z, l'angle zéro de bague pointe vers -x, donc vers la caméra.
    ajouter('support-etrier', [
      ...tube([1.22, .246, .719], [1.35, .25, .684], .010, 8),
      ...tube([1.22, .334, .719], [1.325, .335, .680], .010, 8)
    ], 1.125, fonte);
    for (const dy of [-.041, .041]) {
      ajouter('piston-etrier-' + (dy < 0 ? 'bas' : 'haut'), tour([1.207, .29 + dy, .714], [1.207, .29 + dy, .729], [[0, .014], [.2, .016], [1, .016]], 12), 1.125, fonte);
    }

    const pied = [1.34, .265, .630], tete = [1.58, .480, .175];
    const axe = unite(moins(tete, pied));
    ajouter('amortisseur-support-bas', tube(pied, [1.35, .265, .685], .0105, 12), 1.125, fonte);
    ajouter('amortisseur-support-haut', tube(tete, [1.58, .480, .15], .0105, 12), 1.125, fonte);
    chape('amortisseur-oeil-bas', pied, [1, 0, 0], .014);
    chape('amortisseur-oeil-haut', tete, [1, 0, 0], .014);
    // Corps vers la coque et tige vers le triangle : le chrome épais reste
    // derrière la carrosserie, le mécanisme conserve ses deux articulations.
    ajouter('amortisseur-corps', tour(entre(pied, tete, .34), entre(pied, tete, .975),
      [[0, .011], [.035, .013], [.94, .013], [1, .009]], 12), 1.125, [.39, .415, .44]);
    ajouter('amortisseur-tige', tube(entre(pied, tete, .025), entre(pied, tete, .38), .005, 16), 1.25, poli);
    ajouter('amortisseur-joint', bague(entre(pied, tete, .338), axe, .0048, .011, .005, 8), 7.25, [.012, .012, .013]);
    // Les extrémités du fil prennent appui dans les deux coupelles pleines.
    for (const [nom, s] of [['basse', .38], ['haute', .86]]) {
      ajouter('coupelle-' + nom, bague(entre(pied, tete, s), axe, .005, .027, .005, 8), 1.125, fonte);
    }
    ajouter('ressort', ressort(pied, tete, .38, .86), laque, noir);
    for (let j = 0; j < 4; j++) ajouter('reglage-amortisseur-' + j,
      bague(entre(pied, tete, .367 + j * .009), axe, .0128, .0145, .0015, 6), 1.125, acier);

    const cremaillere = [1.02, .315, .15], direction = [1.205, .315, .663];
    ajouter('direction', tube(cremaillere, direction, .0055, 12), laque, noir);
    ajouter('levier-direction', tube(direction, [1.335, .315, .681], .010, 12), 1.125, fonte);
    ajouter('direction-rotule', boule(direction, .011), 1.25, acier);
    chape('direction-raccord', cremaillere, [0, 1, 0], .011);
    ecrou('direction-reglage', entre(cremaillere, direction, .88), moins(direction, cremaillere), .008, .008);

    // Raccords réels : la durite part du support de coque et entre dans l'étrier.
    const frein = [[1.58, .480, .15], [1.36, .445, .30], [1.10, .344, .59], [1.207, .331, .714]];
    ajouter('conduite-frein', durite(frein), 7.25, [.007, .008, .009]);
    ecrou('raccord-frein-coque', frein[0], moins(frein[1], frein[0]), .0055, .007);
    ecrou('raccord-frein-etrier', frein[3], moins(frein[3], frein[2]), .0055, .007);

    // Fixations en miroir exact ; peau supérieure suivant les deux contours relevés.
    const miroir = p => [p[0], p[1], -p[2]];
    const droite = pieces.slice();
    for (const p of droite) pieces.push({ nom: p.nom.replace('-droite-', '-gauche-'),
      tri: (profilsGauches[p.nom] || p.tri).map(t => [miroir(t[0]), miroir(t[2]), miroir(t[1]), miroir(t[3]), miroir(t[5]), miroir(t[4])]),
      mat: p.mat, couleur: p.couleur.slice(), groupe: 'caisse' });
    return pieces;
  }

  B.poste.suspension = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
