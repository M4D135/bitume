/* BITUME — suspension avant du poste : mètres, x avant, y haut, z droite.
   Géométrie originale déterministe ; couleurs linéaires. Les trois axes visibles
   sont calés sur 05-pause.png (1672 × 941), sans déplacer les roues. */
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
  const noir = [.045, .048, .052], fonte = [.047, .050, .055];
  const acier = [.32, .34, .36], poli = [.49, .51, .53];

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

  function boule(c, r, cotes = 10, latitudes = 6) {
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
    const spires = 8, pas = 128, cotes = 6, rayon = .023, fil = .0025;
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
      const q = TAU * i / 20, p = TAU * j / 8;
      const radial = plus(fois(u, Math.cos(q)), fois(v, Math.sin(q)));
      return { p: plus(c, plus(fois(radial, .015 + .006 * Math.cos(p)), fois(t, .010 * Math.sin(p)))),
        n: unite(plus(fois(radial, Math.cos(p) / .006), fois(t, Math.sin(p) / .010))) };
    };
    for (let i = 0; i < 20; i++) for (let j = 0; j < 8; j++) {
      const a = point(i, j), b = point(i + 1, j), c1 = point(i + 1, j + 1), d = point(i, j + 1);
      face(tri, a.p, b.p, c1.p, a.n, b.n, c1.n); face(tri, a.p, c1.p, d.p, a.n, c1.n, d.n);
    }
    return tri;
  }

  function creer(options = {}) {
    // Pose statique d'assemblage ; les roues et la simulation restent à l'appelant.
    void options;
    const pieces = [];
    const ajouter = (nom, tri, mat = 1.125, couleur = noir) => {
      pieces.push({ nom: 'suspension-droite-' + nom, tri, mat, couleur: couleur.slice(), groupe: 'caisse' });
    };
    const ecrou = (nom, p, axe, r = .010, ep = .006) => {
      const n = unite(axe);
      const profil = r > .0085 ? [[0, r * .87], [.18, r], [.82, r], [1, r * .87]] : [[0, r], [1, r]];
      ajouter(nom, tour(plus(p, fois(n, -ep / 2)), plus(p, fois(n, ep / 2)),
        profil, 6, 1, true), 1.125, acier);
    };
    const chape = (nom, p, axe = [1, 0, 0], rayon = .013) => {
      const n = unite(axe), tri = [];
      for (const s of [-1, 1]) tri.push(...bague(plus(p, fois(n, s * .009)), n, .0045, rayon, .004, 8));
      ajouter(nom, tri, 1.125, fonte);
      ajouter(nom + '-axe', tube(plus(p, fois(n, -.016)), plus(p, fois(n, .016)), .004, 8), 1.25, poli);
      ecrou(nom + '-ecrou', plus(p, fois(n, .018)), n, .007, .004);
    };

    // Relevés métriques affinés de 1,8 à 6,7 mm : les centres des sections
    // correspondent aux six repères. Les tubes continuent jusqu'à z = 0,15 m.
    const bras = [
      ['bras-haut', [1.35, .400481246969, .653305927761], [1.55, .397703652613, .392857774648], .0075],
      ['bras-bas', [1.29, .402040632204, .657697146262], [1.05, .418383433026, .385849593467], .0075],
      ['troisieme-bras', [1.29, .357659935658, .599814490798], [1.04, .391981194683, .415843601389], .0065]
    ];
    for (const [nom, a, b, r] of bras) {
      const dedans = entre(a, b, (.15 - a[2]) / (b[2] - a[2]));
      ajouter(nom, tube(a, b, r, 16, .86));
      ajouter(nom + '-prolongement', tube(b, dedans, r, 16, .86));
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
      ...tour(bas, sommet, [[0, .013], [.20, .018], [.44, .020], [.80, .014], [1, .012]], 16, .78),
      ...tube(sommet, bras[0][1], .011, 14),
      ...tube([1.316, .355, .675], bras[2][1], .011, 12)
    ], 1.125, fonte);
    ajouter('collier-porte-moyeu', collier(sommet, moins(bras[1][2], bras[1][1])), 1.125, fonte);
    ajouter('fusee', tour(moyeu, [1.35, .29, .85], [[0, .026], [.18, .026], [.25, .020], [.75, .020], [.80, .014], [1, .014]], 20), 1.125, acier);
    for (const [nom, p] of [['avant', [1.63, .245, .15]], ['arriere', [.91, .235, .15]]]) {
      ajouter('triangle-inferieur-' + nom, tube(bas, p, .0065, 10, .9));
      chape('triangle-inferieur-' + nom + '-ancrage', p);
    }
    ajouter('rotule-inferieure', boule(bas, .012), 1.25, acier);

    // Frein dans la jante existante : deux pistes séparées par une lame d'air,
    // seize aubes et bol solidaire de la fusée (aucune nouvelle roue).
    const roue = [1.35, .29, .755], z = [0, 0, 1], disque = [];
    for (const dz of [-.0055, .0055]) disque.push(...bague(plus(roue, [0, 0, dz]), z, .068, .162, .0035, 40));
    for (let j = 0; j < 16; j++) disque.push(...bague(roue, z, .081, .158, .0075, 1, j * TAU / 16, .034));
    ajouter('disque', disque, 1.125, [.27, .285, .30]);
    ajouter('bol-disque', bague([1.35, .29, .738], z, .019, .070, .025, 24), 1.125, fonte);
    ajouter('roulement', bague([1.35, .29, .784], z, .014, .039, .035, 20), 1.125, acier);
    for (let j = 0; j < 6; j++) {
      const q = TAU * j / 6;
      ecrou('vis-bol-' + j, [1.35 + .055 * Math.cos(q), .29 + .055 * Math.sin(q), .724], z, .006, .004);
    }
    // Secteur arrière ; deux mâchoires reliées au-dessus du bord du disque.
    const etrier = [];
    for (const dz of [-.024, .024]) etrier.push(...bague(plus(roue, [0, 0, dz]), z, .124, .179, .018, 8, -.39, .78));
    etrier.push(...bague(roue, z, .165, .183, .052, 8, -.39, .78));
    ajouter('etrier', etrier, 1.125, [.093, .099, .107]);
    // Avec l'axe z, l'angle zéro de bague pointe vers -x, donc vers la caméra.
    ajouter('support-etrier', [
      ...tube([1.22, .246, .719], [1.35, .25, .684], .010, 10),
      ...tube([1.22, .334, .719], [1.325, .335, .680], .010, 10)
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
      [[0, .011], [.035, .013], [.94, .013], [1, .009]], 20), 1.125, [.39, .415, .44]);
    ajouter('amortisseur-tige', tube(entre(pied, tete, .025), entre(pied, tete, .38), .005, 16), 1.25, poli);
    ajouter('amortisseur-joint', bague(entre(pied, tete, .338), axe, .0048, .011, .005, 16), 7.25, [.012, .012, .013]);
    // Les extrémités du fil prennent appui dans les deux coupelles pleines.
    for (const [nom, s] of [['basse', .38], ['haute', .86]]) {
      ajouter('coupelle-' + nom, bague(entre(pied, tete, s), axe, .005, .027, .005, 16), 1.125, fonte);
    }
    ajouter('ressort', ressort(pied, tete, .38, .86), 1.125, noir);
    for (let j = 0; j < 4; j++) ajouter('reglage-amortisseur-' + j,
      bague(entre(pied, tete, .367 + j * .009), axe, .0128, .0145, .0015, 12), 1.125, acier);

    const cremaillere = [1.02, .315, .15], direction = [1.205, .315, .663];
    ajouter('direction', tube(cremaillere, direction, .0055, 12), 1.125, noir);
    ajouter('levier-direction', tube(direction, [1.335, .315, .681], .010, 12), 1.125, fonte);
    ajouter('direction-rotule', boule(direction, .011), 1.25, acier);
    chape('direction-raccord', cremaillere, [0, 1, 0], .011);
    ecrou('direction-reglage', entre(cremaillere, direction, .88), moins(direction, cremaillere), .008, .008);

    // Réflexion exacte ; changement du winding indispensable pour les faces.
    const miroir = p => [p[0], p[1], -p[2]];
    const droite = pieces.slice();
    for (const p of droite) pieces.push({ nom: p.nom.replace('-droite-', '-gauche-'),
      tri: p.tri.map(t => [miroir(t[0]), miroir(t[2]), miroir(t[1]), miroir(t[3]), miroir(t[5]), miroir(t[4])]),
      mat: p.mat, couleur: p.couleur.slice(), groupe: 'caisse' });
    return pieces;
  }

  B.poste.suspension = { creer };
})(globalThis.BITUME = globalThis.BITUME || {});
